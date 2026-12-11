import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { ToolAccess } from '@tillerly/contracts/connectors/integrations/integrations.types';
import type {
  CommandSecretView,
  PolicyRuleView,
} from '@tillerly/contracts/policies/policies.types';
import type { ConnectorLookup } from '../connectors/connectors.types';

// The example person's Policy in a tenant, in the fake's memory (D153): their rules and command
// secrets.
export interface PoliciesState {
  rules: PolicyRuleView[];
  commandSecrets: CommandSecretView[];
}

// What the code gives an agent of the example before any rule.
export interface ExampleAgent {
  agent: ActorType;
  runsCommands: boolean;
  workflowTools: readonly string[];
  tickets: ToolAccess;
}

// What a rule added is given beside its body: its id, and how a tool rule finds its connector.
export interface NewRuleContext {
  id: string;
  connectorOf: ConnectorLookup;
}
