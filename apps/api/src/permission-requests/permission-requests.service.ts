import { Injectable } from '@nestjs/common';
import { PERMISSION_REQUESTS_CAPABILITY } from '@tillerly/runner/protocol/policies/policies.constants';
import type {
  PermissionAnswer,
  PermissionAsked,
} from '@tillerly/runner/protocol/policies/policies.types';
import { assertAffectedOr, assertFound, assertNoRefusal } from '../common/assert';
import type { DomainError } from '../common/domain-error';
import { OptionalUtils } from '../common/utils/optional.utils';
import { ConnectorsService } from '../connectors/connectors.service';
import type { AddPolicyRuleBody } from '../policies/policies.types';
import { PolicyRulesService } from '../policies/policy-rules.service';
import { Transactions } from '../prisma/transactions';
import { RunnerChannelService } from '../runs/remote-runner/runner-channel.service';
import type { PairedRunnerRef } from '../runners/runners.interface';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { PermissionRequestMapper } from './permission-request.mapper';
import { PermissionRequestRepository } from './permission-request.repository';
import { ANSWER_WRITES_RULE } from './permission-requests.constants';
import {
  PermissionRequestAnswered,
  PermissionRequestNotFound,
  PermissionRequestPending,
  PermissionRequestSessionEnded,
} from './permission-requests.errors';
import type { PermissionRequestRecord } from './permission-requests.interface';
import type {
  PermissionAskOutcome,
  PermissionRequestsQuery,
  PermissionRequestView,
} from './permission-requests.types';
import { AlwaysRuleUtils } from './utils/always-rule.utils';
import { PermissionAnswerRulesUtils } from './utils/permission-answer-rules.utils';
import type { ConnectorView } from '../connectors/connectors.types';

// The Permission requests (D154): what a running session asks its member beyond their Policy,
// posted by their Runner, answered on the dashboard — once, for the session, always (a rule of their
// Policy, written with the answer) or deny —, the answer pushed to their Runner when it said it asks
// (PERMISSION_REQUESTS_CAPABILITY) and sent again at its hello; closed with its run.
@Injectable()
export class PermissionRequestsService {
  // What a Runner's post came to, as a refusal: none when it is stored, now or before (a post sent
  // again, through its outbox).
  private readonly askRefusals: Readonly<
    Record<PermissionAskOutcome, (runId: string, requestId: string) => DomainError | null>
  > = {
    added: () => null,
    known: () => null,
    pending_already: (runId) => new PermissionRequestPending(runId),
    run_ended: (_runId, requestId) => new PermissionRequestSessionEnded(requestId),
  };

  constructor(
    private readonly requests: PermissionRequestRepository,
    private readonly channel: RunnerChannelService,
    private readonly rules: PolicyRulesService,
    private readonly connectors: ConnectorsService,
    private readonly mapper: PermissionRequestMapper,
    private readonly always: AlwaysRuleUtils,
    private readonly answerRules: PermissionAnswerRulesUtils,
    private readonly transactions: Transactions,
    private readonly optional: OptionalUtils,
  ) {}

  // POST /api/runner/runs/:id/permission-requests: of a run its member's Runner holds, stored
  // once by its id; another pending for the same target is refused, so is a run that ended.
  async ask(runner: PairedRunnerRef, runId: string, asked: PermissionAsked): Promise<void> {
    this.channel.assertHeldBy(runner, runId);
    const outcome = await this.requests.add({ runId, asked });
    assertNoRefusal(this.askRefusals[outcome](runId, asked.id));
  }

  // The member's requests of a status, of a run or both, oldest first, each saying whether Always is
  // offered.
  async list(viewer: OwnerRef, query: PermissionRequestsQuery): Promise<PermissionRequestView[]> {
    const [records, connectors] = await Promise.all([
      this.requests.list(viewer, query),
      this.connectors.list(viewer),
    ]);
    return records.map((record) =>
      this.mapper.toView(record, this.alwaysRuleOf(record, connectors) !== null),
    );
  }

  // The member's answer: refused as the rules say, then written in one conditional write —
  // pending, its run running, theirs —, Always's rule with it, in one transaction: the fixed limits
  // checked before it, the Policy's room (POLICY_FULL) counted again inside it, where Serializable
  // refuses two rules written at once past it. Once committed, the answer is pushed to their Runner.
  async answer(
    viewer: OwnerRef,
    id: string,
    answer: PermissionAnswer,
  ): Promise<PermissionRequestView> {
    const [request, connectors] = await Promise.all([
      this.requests.find(viewer, id),
      this.connectors.list(viewer),
    ]);
    const always = this.optional
      .listOf(request)
      .flatMap((asked) => this.optional.listOf(this.alwaysRuleOf(asked, connectors)))[0];
    assertNoRefusal(
      this.answerRules.refusalOf({ id, viewer, request, answer, always: always ?? null }),
    );
    const rules = await Promise.all(
      this.optional
        .itemsWhen(ANSWER_WRITES_RULE[answer], this.optional.listOf(always))
        .map((body) => this.rules.checked(viewer, body)),
    );
    const answered = await this.transactions.run(async () => {
      await assertAffectedOr(
        await this.requests.answer(viewer, id, answer, new Date()),
        async () =>
          this.answerRules.refusalOf({
            id,
            viewer,
            request: await this.requests.find(viewer, id),
            answer,
            always: always ?? null,
          }) ?? new PermissionRequestAnswered(id),
      );
      for (const rule of rules) {
        await this.rules.grant(viewer, rule);
      }
      return assertFound(
        await this.requests.find(viewer, id),
        () => new PermissionRequestNotFound(id),
      );
    });
    await this.channel.pushWith(viewer, PERMISSION_REQUESTS_CAPABILITY, [
      this.mapper.toAnsweredEvent({ runId: answered.runId, requestId: answered.id, answer }),
    ]);
    return this.mapper.toView(answered, always !== undefined);
  }

  // Its run ended (RunFinished): what it left pending is closed, unanswered. Delivered again,
  // it closes nothing more.
  async closeOfRun(tenant: TenantRef, runId: string): Promise<void> {
    await this.requests.closeOfRun(tenant, runId);
  }

  // The member's person's Runner said hello with the capability: the answers to the member's requests
  // of the runs it holds, given while it was away or not, sent again — it ignores, by its id, one it
  // applied.
  async sendAgain(owner: OwnerRef): Promise<void> {
    const answered = await this.requests.answeredOfRuns(owner, await this.channel.heldOf(owner));
    await this.channel.pushWith(
      owner,
      PERMISSION_REQUESTS_CAPABILITY,
      answered.map((one) => this.mapper.toAnsweredEvent(one)),
    );
  }

  // The rule Always would write, when the target names one the code's fixed limits let be written.
  private alwaysRuleOf(
    request: PermissionRequestRecord,
    connectors: readonly ConnectorView[],
  ): AddPolicyRuleBody | null {
    return (
      this.optional
        .listOf(this.always.ruleOf({ request, connectors }))
        .filter((body) => this.rules.allowed(body))[0] ?? null
    );
  }
}
