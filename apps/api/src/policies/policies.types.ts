import type { z } from 'zod';
import type {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
  policyRefusalKindSchema,
  policyRefusalsQuerySchema,
  policyRuleKindSchema,
  noLongerAllowedViewSchema,
  policyViewSchema,
  policyRuleViewSchema,
  commandSecretViewSchema,
  connectorToolsViewSchema,
  policyRefusalsViewSchema,
  agentGrantsViewSchema,
  toolRuleViewSchema,
  policyConnectorViewSchema,
  policyRefusalViewSchema,
  codeServerViewSchema,
  agentRoleViewSchema,
  toolRefusalViewSchema,
  hostRefusalViewSchema,
  codeRoleViewSchema,
} from './policies.validators';

export type PolicyRuleKind = z.infer<typeof policyRuleKindSchema>;

export type AddPolicyRuleBody = z.infer<typeof addPolicyRuleBodySchema>;

export type AddCommandSecretBody = z.infer<typeof addCommandSecretBodySchema>;

export type PolicyRefusalsQuery = z.infer<typeof policyRefusalsQuerySchema>;

export type PolicyRefusalKind = z.infer<typeof policyRefusalKindSchema>;

export type PolicyView = z.infer<typeof policyViewSchema>;

export type NoLongerAllowedView = z.infer<typeof noLongerAllowedViewSchema>;

export type PolicyRuleView = z.infer<typeof policyRuleViewSchema>;

export type CommandSecretView = z.infer<typeof commandSecretViewSchema>;

export type ConnectorToolsView = z.infer<typeof connectorToolsViewSchema>;

export type PolicyRefusalsView = z.infer<typeof policyRefusalsViewSchema>;

export type AgentGrantsView = z.infer<typeof agentGrantsViewSchema>;

export type ToolRuleView = z.infer<typeof toolRuleViewSchema>;

export type PolicyConnectorView = z.infer<typeof policyConnectorViewSchema>;

export type PolicyRefusalView = z.infer<typeof policyRefusalViewSchema>;

export type CodeServerView = z.infer<typeof codeServerViewSchema>;

export type AgentRoleView = z.infer<typeof agentRoleViewSchema>;

export type ToolRefusalView = z.infer<typeof toolRefusalViewSchema>;

export type HostRefusalView = z.infer<typeof hostRefusalViewSchema>;

export type CodeRoleView = z.infer<typeof codeRoleViewSchema>;
