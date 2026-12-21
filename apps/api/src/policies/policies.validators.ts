import { z } from 'zod';
import {
  policyCommandSchema,
  policyDestinationSchema,
  commandSecretSchema,
  programKindSchema,
} from '@tillerly/runner/protocol/policies/policies.validators';
import { actorTypeSchema } from '../actors/actors.validators';
import { idParamSchema } from '../common/common.validators';
import { ALL_TOOLS, POLICY_TOOL_NAME } from './policies.constants';
import {
  connectorToolsSourceSchema,
  connectorToolsMissSchema,
} from '../connectors/probes/probes.validators';
import {
  connectorRoleSchema,
  toolAccessSchema,
} from '../connectors/integrations/integrations.validators';

export const policyRuleKindSchema = z.enum(['command', 'tool', 'destination']);

// The agents a rule or a command secret is for: at least one, each once.
export const policyAgentsSchema = z
  .array(actorTypeSchema)
  .min(1)
  .refine((agents) => new Set(agents).size === agents.length, 'Each agent once');

// A tool of a connector's MCP server, by its name; `*` for every tool of a custom server.
export const policyToolSchema = z.union([
  z.literal(ALL_TOOLS),
  z.string().regex(POLICY_TOOL_NAME, "a tool's name: up to 128 letters, digits, _, . and -"),
]);

// POST /api/policies/rules (D153): a command run outside the sandbox, a tool of one of the member's
// connectors, or a destination, for the agents it names.
export const addPolicyRuleBodySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('command'),
    command: policyCommandSchema,
    agents: policyAgentsSchema,
  }),
  z.object({
    kind: z.literal('tool'),
    connectorId: idParamSchema,
    tool: policyToolSchema,
    agents: policyAgentsSchema,
  }),
  policyDestinationSchema.extend({
    kind: z.literal('destination'),
    agents: policyAgentsSchema,
  }),
]);

// POST /api/policies/command-secrets (D153): a variable and the command that fills it.
export const addCommandSecretBodySchema = commandSecretSchema.extend({
  agents: policyAgentsSchema,
});

export const policyRuleIdParamSchema = idParamSchema;

// GET /api/policies/connectors/:id/tools (D155): one of the member's connectors.
export const policyConnectorIdParamSchema = idParamSchema;

// GET /api/policies/refusals?agent= (D155): what one agent's recent sessions were refused.
export const policyRefusalsQuerySchema = z.object({ agent: actorTypeSchema });

// Where a server of the code's grants comes from: the workflow server, the Runner's, or a connector
// that fills a role.
export const codeServerOriginSchema = z.enum(['workflow', 'runner', 'connector']);

// What a refusal a rule can allow becomes: a tool's rule, or a destination's.
export const policyRefusalKindSchema = z.enum(['tool', 'destination']);

export const commandSecretIdParamSchema = idParamSchema;

// What a rule of any kind holds besides its target.
const policyRuleBaseSchema = z.object({
  id: z.string(),
  agents: z.array(actorTypeSchema),
  createdAt: z.string(),
});

export const commandRuleViewSchema = policyRuleBaseSchema.extend({
  kind: z.literal('command'),
  command: z.string(),
});

// The connector a tool's rule is on.
export const policyConnectorViewSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
});

export const toolRuleViewSchema = policyRuleBaseSchema.extend({
  kind: z.literal('tool'),
  connector: policyConnectorViewSchema,
  // A tool's name, or `*` for every tool of a custom MCP server (ALL_TOOLS).
  tool: z.string(),
});

export const destinationRuleViewSchema = policyRuleBaseSchema.extend({
  kind: z.literal('destination'),
  host: z.string(),
  port: z.number(),
});

// A rule as the dashboard shows it, by its kind.
export const policyRuleViewSchema = z.discriminatedUnion('kind', [
  commandRuleViewSchema,
  toolRuleViewSchema,
  destinationRuleViewSchema,
]);

export const commandSecretViewSchema = z.object({
  id: z.string(),
  variable: z.string(),
  command: z.string(),
  agents: z.array(actorTypeSchema),
  createdAt: z.string(),
});

// The programs of one kind that never run outside the sandbox.
export const refusedProgramsViewSchema = z.object({
  kind: programKindSchema,
  programs: z.array(z.string()),
});

export const codeRoleViewSchema = z.object({
  role: connectorRoleSchema,
  access: toolAccessSchema,
  // The member's connectors that can fill the role through this server: a project picks which one.
  fillers: z.array(policyConnectorViewSchema),
});

// One MCP server the code gives an agent tools on: the workflow server, the Runner's, or the server of
// a connector that fills a role of its projects.
export const codeServerViewSchema = z.object({
  origin: codeServerOriginSchema,
  // The server's key: the workflow's, the Runner's, or the connector's whose server its tools are on.
  server: z.string(),
  // The member's connector of that key; null for the workflow's and the Runner's, or when the member
  // has none of it.
  connector: policyConnectorViewSchema.nullable(),
  // Each once, in the code's order.
  tools: z.array(z.string()),
  // The roles it serves: none for the workflow's and the Runner's.
  roles: z.array(codeRoleViewSchema),
});

export const agentRoleViewSchema = z.object({
  role: connectorRoleSchema,
  access: toolAccessSchema,
});

// What the code gives an agent before any rule: whether it runs commands — only such an
// agent takes a command, a destination or a command secret —, the MCP servers it gives it tools on, by
// server (D155), and its access to each role of its projects' connectors, filled or not.
export const agentGrantsViewSchema = z.object({
  agent: actorTypeSchema,
  runsCommands: z.boolean(),
  servers: z.array(codeServerViewSchema),
  roles: z.array(agentRoleViewSchema),
});

// A rule or a command secret stored before a fixed limit refused it, and the refusal it meets now: it
// is never sent to a session, and the page says so beside it (D224, D225, D226).
export const noLongerAllowedViewSchema = z.object({
  id: z.string(),
  message: z.string(),
});

// GET /api/policies (D153): the member's Policy — their rules and command secrets —, what the
// code never lets out of the sandbox, and what the code gives each agent before any rule.
export const policyViewSchema = z.object({
  rules: z.array(policyRuleViewSchema),
  commandSecrets: z.array(commandSecretViewSchema),
  // The programs no rule runs outside the sandbox, by kind (NEVER_OUTSIDE_THE_SANDBOX_BY_KIND, D155).
  neverOutsideTheSandbox: z.array(refusedProgramsViewSchema),
  agents: z.array(agentGrantsViewSchema),
  noLongerAllowed: z.array(noLongerAllowedViewSchema),
});

// GET /api/policies/connectors/:id/tools (D155): a connector's tools, read now from its server,
// or the code's list of it when the server could not be read — and why.
export const connectorToolsViewSchema = z.object({
  connector: policyConnectorViewSchema,
  tools: z.array(z.string()),
  source: connectorToolsSourceSchema.nullable(),
  miss: connectorToolsMissSchema.nullable(),
  // The server's words when it did not answer; null otherwise.
  message: z.string().nullable(),
  // Whether a rule may give every tool of it (`*`): a custom server's only.
  allToolsAllowed: z.boolean(),
});

// What a refusal holds besides what it refused: how many sessions, the last time, and the last one.
const policyRefusalBaseSchema = z.object({
  runs: z.number(),
  lastAt: z.string(),
  lastRunId: z.string(),
});

// A tool of one of the member's connectors the harness denied.
export const toolRefusalViewSchema = policyRefusalBaseSchema.extend({
  kind: z.literal('tool'),
  connector: policyConnectorViewSchema,
  tool: z.string(),
});

// A host the Runner's proxy refused that a destination rule lifts: on the loopback, or by the
// network's closure (D202).
export const hostRefusalViewSchema = policyRefusalBaseSchema.extend({
  kind: z.literal('destination'),
  host: z.string(),
  port: z.number(),
});

// A refusal a rule can allow, by what its rule would be.
export const policyRefusalViewSchema = z.discriminatedUnion('kind', [
  toolRefusalViewSchema,
  hostRefusalViewSchema,
]);

// GET /api/policies/refusals (D155): what an agent's sessions of the member were refused since
// `since` that a rule can allow, the newest first.
export const policyRefusalsViewSchema = z.object({
  agent: actorTypeSchema,
  since: z.string(),
  refusals: z.array(policyRefusalViewSchema),
});
