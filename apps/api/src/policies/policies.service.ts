import { Inject, Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../common/assert';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { ACTOR_ORDER } from '../actors/actor-definitions.constants';
import { ConnectorsService } from '../connectors/connectors.service';
import { ConnectorToolsService } from '../connectors/probes/connector-tools.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import {
  CommandSecretExists,
  CommandSecretNotFound,
  PolicyRuleExists,
  PolicyRuleNotFound,
} from './policies.errors';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  PolicyRuleView,
  CommandSecretView,
  ConnectorToolsView,
  PolicyView,
} from './policies.types';
import { PolicyMapper } from './policy.mapper';
import { PolicyRepository } from './policy.repository';
import { PolicyRulesService } from './policy-rules.service';
import { CodeGrantsUtils } from './utils/code-grants.utils';
import { PolicyLimitsUtils } from './utils/policy-limits.utils';
import { HarnessDescriptors } from '../harnesses/descriptors/harness-descriptors';

// A member's Policy (D153): what their sessions may do beyond the code's permissions, theirs alone to
// read and change. A rule or a command secret is refused when a fixed limit of the code names it,
// and when the member already has it — by the database, not by a read before.
@Injectable()
export class PoliciesService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly policies: PolicyRepository,
    private readonly connectors: ConnectorsService,
    private readonly liveTools: ConnectorToolsService,
    private readonly mapper: PolicyMapper,
    private readonly limits: PolicyLimitsUtils,
    private readonly codeGrants: CodeGrantsUtils,
    private readonly rules: PolicyRulesService,
    private readonly harnesses: HarnessDescriptors,
  ) {}

  // The prefixes of the variables any harness reads its own settings from: a secret sets none of them,
  // whichever harness its member runs, now or later (D225).
  private harnessPrefixes(): string[] {
    return this.harnesses.all().flatMap((harness) => Array.from(harness.reservedEnvPrefixes));
  }

  // The member's Policy, and what the code gives each agent on the servers of their connectors.
  async view(owner: OwnerRef): Promise<PolicyView> {
    const [rules, commandSecrets, connectors] = await Promise.all([
      this.policies.rules(owner),
      this.policies.commandSecrets(owner),
      this.connectors.list(owner),
    ]);
    return this.mapper.toView(
      rules,
      commandSecrets,
      ACTOR_ORDER.map((agent) => this.codeGrants.agentOf(agent, connectors)),
    );
  }

  // The tools of one of the member's connectors, read now from its server (D155): nothing is
  // stored, nothing written. Another's connector is not found before any server is asked.
  async connectorTools(owner: OwnerRef, id: string): Promise<ConnectorToolsView> {
    const connector = await this.connectors.get(owner, id);
    const tools = await this.liveTools.toolsOf(owner, id);
    return this.mapper.toConnectorToolsView(
      connector,
      tools,
      this.limits.allToolsAllowed(connector),
    );
  }

  // A rule the fixed limits let be written (PolicyRulesService.checked), refused when the member
  // already has it — by the database, not by a read before.
  async addRule(owner: OwnerRef, body: AddPolicyRuleBody): Promise<PolicyRuleView> {
    const rule = await this.rules.checked(owner, body);
    return assertFound(await this.policies.addRule(owner, rule), () => new PolicyRuleExists());
  }

  async removeRule(owner: OwnerRef, id: string): Promise<void> {
    assertAffected(await this.policies.removeRule(owner, id), () => new PolicyRuleNotFound(id));
  }

  async addCommandSecret(owner: OwnerRef, body: AddCommandSecretBody): Promise<CommandSecretView> {
    const held = await this.policies.commandSecretCount(owner);
    assertNoRefusal(
      this.limits.refusalOf(
        this.limits.factsOfCommandSecret(body, this.config.port, held, this.harnessPrefixes()),
      ),
    );
    return assertFound(
      await this.policies.addCommandSecret(owner, this.mapper.toNewCommandSecret(body)),
      () => new CommandSecretExists(body.variable),
    );
  }

  async removeCommandSecret(owner: OwnerRef, id: string): Promise<void> {
    assertAffected(
      await this.policies.removeCommandSecret(owner, id),
      () => new CommandSecretNotFound(id),
    );
  }
}
