import type { z } from 'zod';
import type {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
  policyAgentsSchema,
  codeServerOriginSchema,
  policyRefusalKindSchema,
  policyRefusalsQuerySchema,
  policyRuleKindSchema,
  policyViewSchema,
  policyRuleViewSchema,
  commandSecretViewSchema,
  connectorToolsViewSchema,
  policyRefusalsViewSchema,
  refusedProgramsViewSchema,
  agentGrantsViewSchema,
  commandRuleViewSchema,
  toolRuleViewSchema,
  destinationRuleViewSchema,
  policyConnectorViewSchema,
  policyRefusalViewSchema,
  codeServerViewSchema,
  agentRoleViewSchema,
  toolRefusalViewSchema,
  hostRefusalViewSchema,
  codeRoleViewSchema,
} from './policies.validators';

export type PolicyRuleKind = z.infer<typeof policyRuleKindSchema>;

export type PolicyAgents = z.infer<typeof policyAgentsSchema>;

export type AddPolicyRuleBody = z.infer<typeof addPolicyRuleBodySchema>;

export type AddCommandRuleBody = Extract<AddPolicyRuleBody, { kind: 'command' }>;

export type AddToolRuleBody = Extract<AddPolicyRuleBody, { kind: 'tool' }>;

export type AddDestinationRuleBody = Extract<AddPolicyRuleBody, { kind: 'destination' }>;

export type AddCommandSecretBody = z.infer<typeof addCommandSecretBodySchema>;

export type PolicyRefusalsQuery = z.infer<typeof policyRefusalsQuerySchema>;

export type CodeServerOrigin = z.infer<typeof codeServerOriginSchema>;

export type PolicyRefusalKind = z.infer<typeof policyRefusalKindSchema>;

export type PolicyView = z.infer<typeof policyViewSchema>;

export type PolicyRuleView = z.infer<typeof policyRuleViewSchema>;

export type CommandSecretView = z.infer<typeof commandSecretViewSchema>;

export type ConnectorToolsView = z.infer<typeof connectorToolsViewSchema>;

export type PolicyRefusalsView = z.infer<typeof policyRefusalsViewSchema>;

export type RefusedProgramsView = z.infer<typeof refusedProgramsViewSchema>;

export type AgentGrantsView = z.infer<typeof agentGrantsViewSchema>;

export type CommandRuleView = z.infer<typeof commandRuleViewSchema>;

export type ToolRuleView = z.infer<typeof toolRuleViewSchema>;

export type DestinationRuleView = z.infer<typeof destinationRuleViewSchema>;

export type PolicyConnectorView = z.infer<typeof policyConnectorViewSchema>;

export type PolicyRefusalView = z.infer<typeof policyRefusalViewSchema>;

export type CodeServerView = z.infer<typeof codeServerViewSchema>;

export type AgentRoleView = z.infer<typeof agentRoleViewSchema>;

export type ToolRefusalView = z.infer<typeof toolRefusalViewSchema>;

export type HostRefusalView = z.infer<typeof hostRefusalViewSchema>;

export type CodeRoleView = z.infer<typeof codeRoleViewSchema>;
