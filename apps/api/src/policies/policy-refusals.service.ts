import { Inject, Injectable } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { ConnectorsService } from '../connectors/connectors.service';
import { RunRefusalQueriesService } from '../runs/refusals/run-refusal-queries.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { ACTIONABLE_DESTINATION_REFUSALS, POLICY_REFUSALS_READ_MAX } from './policies.constants';
import { PolicyMapper } from './policy.mapper';
import { PolicyRepository } from './policy.repository';
import { PolicyRefusalsUtils } from './utils/policy-refusals.utils';
import type { PolicyRefusalsView } from './policies.types';

// What an agent's recent sessions of the member were refused that a rule can allow (D155): the
// tools their harness denied on a server of one of their connectors, and the hosts on the loopback
// their Runner's proxy refused — never the API's port —, less what their Policy allows already.
@Injectable()
export class PolicyRefusalsService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly refusals: RunRefusalQueriesService,
    private readonly connectors: ConnectorsService,
    private readonly policies: PolicyRepository,
    private readonly rules: PolicyRefusalsUtils,
    private readonly mapper: PolicyMapper,
  ) {}

  async of(owner: OwnerRef, agent: ActorType): Promise<PolicyRefusalsView> {
    const since = this.rules.sinceOf(new Date());
    const [refused, connectors, policy] = await Promise.all([
      this.refusals.of(owner, {
        agent,
        since,
        refusals: ACTIONABLE_DESTINATION_REFUSALS,
        exceptPort: this.config.port,
        limit: POLICY_REFUSALS_READ_MAX,
      }),
      this.connectors.list(owner),
      this.policies.forAgent(owner, agent),
    ]);
    return this.mapper.toRefusalsView(
      agent,
      since,
      this.rules.toolsOf({ denied: refused.tools, connectors, policy }),
      this.rules.hostsOf({ refused: refused.hosts, policy }),
    );
  }
}
