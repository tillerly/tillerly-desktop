import { Inject, Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../common/assert';
import { OptionalUtils } from '../common/utils/optional.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { ConnectorsService } from '../connectors/connectors.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { NewPolicyRule } from './policies.interface';
import type { AddPolicyRuleBody } from './policies.types';
import { PolicyMapper } from './policy.mapper';
import { PolicyRepository } from './policy.repository';
import { PolicyLimitsUtils } from './utils/policy-limits.utils';

// A rule of a member's Policy before it is written, wherever it comes from — Settings › Policies, or a
// Permission request answered Always (D154): refused when a fixed limit of the code names it,
// and, for a Permission request, written in the transaction its answer opened, the Policy's room
// counted again there. What other modules ask
// of a rule; the reads of a session are PolicyQueriesService's.
@Injectable()
export class PolicyRulesService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly policies: PolicyRepository,
    private readonly connectors: ConnectorsService,
    private readonly mapper: PolicyMapper,
    private readonly limits: PolicyLimitsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // The rule to write, once the fixed limits let it: a tool's on a connector of the member's
  // (ConnectorsService.get refuses another's), every tool only of one the code integrates in no role,
  // a kind not past what a session carries. Throws the limit's refusal.
  async checked(owner: OwnerRef, body: AddPolicyRuleBody): Promise<NewPolicyRule> {
    const rule = this.mapper.toNewRule(body);
    const connectors = await Promise.all(
      this.optional.listOf(rule.connectorId).map((id) => this.connectors.get(owner, id)),
    );
    const integrated = connectors.some((connector) => !this.limits.allToolsAllowed(connector));
    const held = await this.policies.ruleCount(owner, body.kind);
    assertNoRefusal(
      this.limits.refusalOf(this.limits.factsOfRule(body, integrated, this.config.port, held)),
    );
    return rule;
  }

  // Whether the code's fixed limits let the rule be written, what the Policy already holds aside: what
  // a Permission request's Always is offered on (D154).
  allowed(body: AddPolicyRuleBody): boolean {
    return (
      this.limits.refusalOf(this.limits.factsOfRule(body, false, this.config.port, 0)) === null
    );
  }

  // A rule checked, written for its agents in the transaction open in the call: added to the member's
  // rule of the same target when there is one, never refused as one that exists. The Policy's room is
  // counted again in that transaction (POLICY_FULL): two rules written at once past it are a write
  // skew Serializable refuses, and the one run again is refused full.
  async grant(owner: OwnerRef, rule: NewPolicyRule): Promise<void> {
    const held = await this.policies.ruleCount(owner, rule.kind);
    assertNoRefusal(
      this.limits.refusalOf(this.limits.factsOfRoom(rule.kind, this.config.port, held)),
    );
    await this.policies.grantRule(owner, rule);
  }
}
