import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import {
  POLICY_COMMAND_MAX_CHARS,
  POLICY_COMMAND_WORDS_MAX,
  POLICY_HOST_MAX,
  PORT_MAX,
  PORT_MIN,
} from '@tillerly/runner/protocol/policies/policies.constants';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  PolicyRuleKind,
} from '@tillerly/contracts/policies/policies.types';
import {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
} from '@tillerly/contracts/policies/policies.validators';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// The forms of Policies (D153, D155): a rule's dialog — a command or a host —, a command
// secret's and the tool picker's, what each holds while it is filled, and its values read by the
// contract's own request schemas, a refusal named on the field it is about.
//
// A command's rule or a host's: what the typed dialog writes. A tool's is the picker's.
export type TypedRuleKind = Exclude<PolicyRuleKind, 'tool'>;

// What the dialog of a rule holds while it is filled: each kind reads its own fields.
export interface RuleFormValues {
  command: string;
  connectorId: string;
  tool: string;
  host: string;
  port: string;
  agents: ActorType[];
}

export interface CommandSecretFormValues {
  variable: string;
  command: string;
  agents: ActorType[];
}

// A rule's dialog as it opens: no field filled, the agents it starts with.
export const emptyRuleOf = (agents: ActorType[]): RuleFormValues => ({
  command: '',
  connectorId: '',
  tool: '',
  host: '',
  port: '',
  agents,
});

// The values with one field changed, every other kept.
export const withField = (
  values: RuleFormValues,
  field: keyof Omit<RuleFormValues, 'agents'>,
  value: string,
): RuleFormValues => {
  const next: RuleFormValues = {
    command: values.command,
    connectorId: values.connectorId,
    tool: values.tool,
    host: values.host,
    port: values.port,
    agents: values.agents,
  };
  next[field] = value;
  return next;
};

export const withAgents = (values: RuleFormValues, agents: ActorType[]): RuleFormValues => ({
  command: values.command,
  connectorId: values.connectorId,
  tool: values.tool,
  host: values.host,
  port: values.port,
  agents,
});

// The body each kind sends, from the fields it reads; a port is a number, never its text.
const RULE_BODIES: Record<PolicyRuleKind, (values: RuleFormValues) => object> = {
  command: (values) => ({ kind: 'command', command: values.command, agents: values.agents }),
  tool: (values) => ({
    kind: 'tool',
    connectorId: values.connectorId,
    tool: values.tool,
    agents: values.agents,
  }),
  destination: (values) => ({
    kind: 'destination',
    host: values.host,
    port: values.port === '' ? Number.NaN : Number(values.port),
    agents: values.agents,
  }),
};

// A rule, accepted by the contract's own request schema first (the same words the API refuses).
export const parseRule = (
  kind: PolicyRuleKind,
  values: RuleFormValues,
): FormResult<AddPolicyRuleBody> => parseWith(addPolicyRuleBodySchema, RULE_BODIES[kind](values));

export const parseCommandSecret = (
  values: CommandSecretFormValues,
): FormResult<AddCommandSecretBody> =>
  parseWith(addCommandSecretBodySchema, {
    variable: values.variable,
    command: values.command,
    agents: values.agents,
  });

// What the tool picker holds while it is filled (D155): the connector, the tools ticked, one typed
// by its name, the agents.
export interface ToolPickValues {
  connectorId: string;
  picked: string[];
  byName: string;
  agents: ActorType[];
}

export const toolPickOf = (
  agents: ActorType[],
  connectorId: string,
  picked: string[],
): ToolPickValues => ({ connectorId, picked, byName: '', agents });

export const withToolPick = (
  values: ToolPickValues,
  change: Partial<Pick<ToolPickValues, 'connectorId' | 'picked' | 'byName' | 'agents'>>,
): ToolPickValues => ({
  connectorId: change.connectorId ?? values.connectorId,
  picked: change.picked ?? values.picked,
  byName: change.byName ?? values.byName,
  agents: change.agents ?? values.agents,
});

// The picker's tools: those ticked, then the one typed, each a rule.
export const pickedToolsOf = (values: ToolPickValues): string[] =>
  values.picked.concat([values.byName.trim()].filter((name) => name !== ''));

// Which field of the picker a refused rule names: a tool's name is the one typed.
const PICK_FIELDS: Readonly<Record<string, PolicyField>> = {
  connectorId: 'connectorId',
  tool: 'byName',
  agents: 'agents',
};

// The picker's rules, each accepted by the contract's request schema; refused when none is chosen.
export const parseToolPick = (values: ToolPickValues): FormResult<AddPolicyRuleBody[]> => {
  const results = pickedToolsOf(values).map((tool) =>
    parseWith(
      addPolicyRuleBodySchema,
      { kind: 'tool', connectorId: values.connectorId, tool, agents: values.agents },
      (path) => PICK_FIELDS[String(path[0])] ?? String(path[0]),
    ),
  );
  const refused = results
    .flatMap((result) => (result.ok ? [] : Array.from(result.invalid)))
    .concat(results.length === 0 ? ['tools'] : []);
  return refused.length === 0
    ? { ok: true, body: results.flatMap((result) => (result.ok ? [result.body] : [])) }
    : { ok: false, invalid: new Set(refused) };
};

export type PolicyField =
  'command' | 'connectorId' | 'tool' | 'tools' | 'byName' | 'host' | 'port' | 'variable' | 'agents';

export const FIELD_ISSUES: Record<PolicyField, FieldIssue> = {
  command: {
    key: 'policies:invalid.command',
    values: { words: POLICY_COMMAND_WORDS_MAX, chars: POLICY_COMMAND_MAX_CHARS },
  },
  connectorId: { key: 'policies:invalid.connectorId' },
  tool: { key: 'policies:invalid.tool' },
  tools: { key: 'policies:picker.chooseTools' },
  byName: { key: 'policies:invalid.tool' },
  host: { key: 'policies:invalid.host', values: { max: POLICY_HOST_MAX } },
  port: { key: 'policies:invalid.port', values: { min: PORT_MIN, max: PORT_MAX } },
  variable: { key: 'policies:invalid.variable' },
  agents: { key: 'policies:invalid.agents' },
};
