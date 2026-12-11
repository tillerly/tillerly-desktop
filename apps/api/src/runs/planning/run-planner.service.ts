import { Inject, Injectable } from '@nestjs/common';
import { ACTOR_PROFILES } from '../../actors/actor-definitions.constants';
import { APP_CONFIG } from '../../config/app-config';
import type { AppConfig } from '../../config/config.interface';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { MINUTE_MS } from '../../common/common.constants';
import { PolicyPromptUtils } from '../../policies/utils/policy-prompt.utils';
import { TenantsService } from '../../tenants/tenants.service';
import type { PlannableRun } from '../runs.interface';
import type { Blocked, PreparationFacts, RunPlan, RunPlanInput } from './planning.interface';
import type { RunPreparation } from './planning.types';
import { SessionReadinessService } from './session-readiness.service';

// Decides whether a queued run can start, and with what: the harness, the model, the prompt, what it
// works on, the MCP servers and the permissions. When something is missing, it says what the human
// must fix (the rows of SessionReadinessRulesUtils, read by SessionReadinessService). Where it works
// is not its to say: the job names the projects, and the Runner's checkout finds them.
@Injectable()
export class RunPlannerService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly codeHosts: CodeHostsService,
    private readonly readiness: SessionReadinessService,
    private readonly policyPrompt: PolicyPromptUtils,
    private readonly tenants: TenantsService,
  ) {}

  // Why a queued run cannot start now, or null when nothing holds it: the rules alone, nothing
  // prepared — for a run behind a busy slot, whose wait is read again after its member's Runner
  // changed (D150).
  blockerOf(run: PlannableRun): Promise<Blocked | null> {
    return this.readiness.blockerOf(this.readiness.factsOf(run));
  }

  async prepare(run: PlannableRun): Promise<RunPreparation> {
    const facts = this.readiness.factsOf(run);
    return (await this.readiness.blockerOf(facts)) ?? this.readyPlanOf(run, facts);
  }

  private async readyPlanOf(run: PlannableRun, facts: PreparationFacts): Promise<RunPreparation> {
    const ready = await this.readiness.readyOf(facts);
    return {
      ok: true,
      plan: this.planOf({
        run,
        target: ready.target,
        common: ready.common,
        policy: ready.policy,
        memberGrants: ready.memberGrants,
        tenant: await this.tenants.workTenantOf(run.owner),
      }),
    };
  }

  // The plan of a ready run: what the dispatch records, and the job the Runner receives — plain data,
  // the harness named by its key.
  private planOf({ run, target, common, policy, memberGrants, tenant }: RunPlanInput): RunPlan {
    const { harness, model, connectors } = common;
    const profile = ACTOR_PROFILES[run.actor.type];
    return {
      resolverCount: run.actor.configuration.instances,
      planMessageIds: target.planMessageIds ?? [],
      targetNote: target.targetNote ?? null,
      harnessVersion: harness.version,
      prompt: target.promptRecord,
      planConversation: target.planConversation ?? null,
      job: {
        runId: run.id,
        harnessKey: harness.harnessKey,
        model,
        timeoutMs: profile.timeoutMinutes * MINUTE_MS,
        // Its prompt, then what its member's Policy gives it (D153): its variables, never their values.
        prompt: target.prompt.text.concat(this.policyPrompt.noteOf(memberGrants)),
        policy,
        resumeSessionId: target.resumeSessionId ?? null,
        workspace: target.workspace,
        unreachableHosts: this.codeHosts.unreachableHosts().concat(this.config.publicHosts),
        memberPolicy: memberGrants,
        secrets: { harnessApiKey: harness.apiKey, mcpServers: connectors.mcpServers },
        tenant,
      },
    };
  }
}
