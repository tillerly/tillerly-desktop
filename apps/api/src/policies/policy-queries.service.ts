import { Inject, Injectable } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { HarnessDescriptors } from '../harnesses/descriptors/harness-descriptors';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { SessionPolicyGrants } from './policies.interface';
import { PolicyRepository } from './policy.repository';
import { PolicyLimitsUtils } from './utils/policy-limits.utils';

// What other modules read of a member's Policy: the run planner, what an agent's session gets of it —
// the grants the fixed limits still let out, a rule or a secret stored before a limit refused it left
// out, so that it never stops every session of its agent at the Runner (D224, D225, D226).
@Injectable()
export class PolicyQueriesService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly policies: PolicyRepository,
    private readonly limits: PolicyLimitsUtils,
    private readonly harnesses: HarnessDescriptors,
  ) {}

  async forSession(owner: OwnerRef, agent: ActorType): Promise<SessionPolicyGrants> {
    const stored = await this.policies.forAgent(owner, agent);
    return {
      tools: stored.tools,
      grants: this.limits.standingGrantsOf(stored.grants, {
        apiPort: this.config.port,
        harnessPrefixes: this.harnesses.reservedEnvPrefixes(),
      }),
    };
  }
}
