import { DAY_MS, HOUR_MS } from '@tillerly/contracts/common/common.constants';
import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  AgentGrantsView,
  CommandSecretView,
  ConnectorToolsView,
  PolicyConnectorView,
  PolicyRefusalView,
  PolicyRefusalsView,
  PolicyRuleView,
  PolicyView,
} from '@tillerly/contracts/policies/policies.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import { NEVER_OUTSIDE_THE_SANDBOX_BY_KIND } from '@tillerly/runner/protocol/policies/policies.constants';
import { programKindSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import { RUNNER_SERVER, WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';
import { ACME_JIRA, EXAMPLE_CONNECTOR_TOOLS } from '../connectors/connectors.constants';
import type { ConnectorLookup } from '../connectors/connectors.types';
import type { CaseTable } from '../common/utils/cases.types';
import type { CasesUtils } from '../common/utils/cases.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantSeed } from '../world/world.interface';
import {
  EXAMPLE_AGENTS,
  EXAMPLE_COMMAND_SECRET,
  EXAMPLE_REFUSAL,
  EXAMPLE_RULE,
  REFUSALS_SINCE_DAYS,
} from './policies.constants';
import type { ExampleAgent, NewRuleContext, PoliciesState } from './policies.interface';

// The views of a member's Policy (D153, D155), every field written: their rules and command
// secrets, what the code never lets out of the sandbox and gives each agent, a connector's tools,
// an agent's refusals.
export class PoliciesBuilders {
  // The example's Policy by the kind of the tenant: Acme's rule and secret; none in a person's own.
  private readonly examples: Record<TenantKind, () => PoliciesState> = {
    organization: () => ({
      rules: [
        {
          id: EXAMPLE_RULE.id,
          kind: 'command',
          command: EXAMPLE_RULE.command,
          agents: ['resolver'],
          createdAt: this.world.isoAgo(EXAMPLE_RULE.hoursAgo * HOUR_MS),
        },
      ],
      commandSecrets: [
        {
          id: EXAMPLE_COMMAND_SECRET.id,
          variable: EXAMPLE_COMMAND_SECRET.variable,
          command: EXAMPLE_COMMAND_SECRET.command,
          agents: ['resolver'],
          createdAt: this.world.isoAgo(EXAMPLE_COMMAND_SECRET.hoursAgo * HOUR_MS),
        },
      ],
    }),
    personal: () => ({ rules: [], commandSecrets: [] }),
  };

  // A rule added, by its kind (addPolicyRuleBodySchema).
  private readonly rules: CaseTable<AddPolicyRuleBody, 'kind', NewRuleContext, PolicyRuleView> = {
    command: (body, rule) => ({
      id: rule.id,
      kind: 'command',
      command: body.command,
      agents: body.agents,
      createdAt: this.world.now(),
    }),
    tool: (body, rule) => ({
      id: rule.id,
      kind: 'tool',
      connector: this.connectorOf(rule.connectorOf(body.connectorId)),
      tool: body.tool,
      agents: body.agents,
      createdAt: this.world.now(),
    }),
    destination: (body, rule) => ({
      id: rule.id,
      kind: 'destination',
      host: body.host,
      port: body.port,
      agents: body.agents,
      createdAt: this.world.now(),
    }),
  };

  // What an agent's sessions were refused lately: the resolver's one destination, none of the
  // others.
  private readonly refusals: Record<ActorType, () => PolicyRefusalView[]> = {
    resolver: () => [
      {
        kind: 'destination',
        host: EXAMPLE_REFUSAL.host,
        port: EXAMPLE_REFUSAL.port,
        runs: EXAMPLE_REFUSAL.runs,
        lastAt: this.world.isoAgo(EXAMPLE_REFUSAL.hoursAgo * HOUR_MS),
        lastRunId: EXAMPLE_REFUSAL.runId,
      },
    ],
    triage: () => [],
    planner: () => [],
    publisher: () => [],
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly cases: CasesUtils,
  ) {}

  stateOf(seed: TenantSeed): PoliciesState {
    return this.examples[seed.tenant.kind]();
  }

  // GET /api/tenants/:tenantId/policies: the member's rules and secrets, and what the code holds
  // before them.
  view(state: PoliciesState): PolicyView {
    return {
      rules: state.rules,
      commandSecrets: state.commandSecrets,
      neverOutsideTheSandbox: programKindSchema.options.map((kind) => ({
        kind,
        programs: Array.from(NEVER_OUTSIDE_THE_SANDBOX_BY_KIND[kind]),
      })),
      agents: EXAMPLE_AGENTS.map((agent) => this.grantsOf(agent)),
    };
  }

  rule(id: string, body: AddPolicyRuleBody, connectorOf: ConnectorLookup): PolicyRuleView {
    return this.cases.handle(this.rules, 'kind', body, { id, connectorOf });
  }

  commandSecret(id: string, body: AddCommandSecretBody): CommandSecretView {
    return {
      id,
      variable: body.variable,
      command: body.command,
      agents: body.agents,
      createdAt: this.world.now(),
    };
  }

  // GET /api/tenants/:tenantId/policies/connectors/:id/tools: the tools its server answers; every
  // tool may be given of a server a person added, never of a built-in one.
  connectorTools(connector: ConnectorView): ConnectorToolsView {
    return {
      connector: this.connectorOf(connector),
      tools: Array.from(EXAMPLE_CONNECTOR_TOOLS),
      source: 'server',
      miss: null,
      message: null,
      allToolsAllowed: !connector.builtIn,
    };
  }

  refusalsOf(agent: ActorType): PolicyRefusalsView {
    return {
      agent,
      since: this.world.isoAgo(REFUSALS_SINCE_DAYS * DAY_MS),
      refusals: this.refusals[agent](),
    };
  }

  private grantsOf(agent: ExampleAgent): AgentGrantsView {
    const jira: PolicyConnectorView = {
      id: ACME_JIRA.id,
      key: ACME_JIRA.key,
      name: ACME_JIRA.name,
    };
    return {
      agent: agent.agent,
      runsCommands: agent.runsCommands,
      servers: [
        {
          origin: 'workflow',
          server: WORKFLOW_SERVER,
          connector: null,
          tools: Array.from(agent.workflowTools),
          roles: [],
        },
        { origin: 'runner', server: RUNNER_SERVER, connector: null, tools: [], roles: [] },
        {
          origin: 'connector',
          server: ACME_JIRA.key,
          connector: jira,
          tools: Array.from(EXAMPLE_CONNECTOR_TOOLS),
          roles: [{ role: 'tickets', access: agent.tickets, fillers: [jira] }],
        },
      ],
      roles: [{ role: 'tickets', access: agent.tickets }],
    };
  }

  private connectorOf(connector: ConnectorView): PolicyConnectorView {
    return { id: connector.id, key: connector.key, name: connector.name };
  }
}
