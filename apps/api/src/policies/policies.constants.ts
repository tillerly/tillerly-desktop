import type { ShellAccess } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { DestinationRefusal } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import { RUNNER_TOOLS } from '@tillerly/runner/protocol/runs/runs.constants';
import {
  JOB_COMMAND_SECRETS_MAX,
  JOB_COMMANDS_MAX,
  JOB_DESTINATIONS_MAX,
} from '@tillerly/runner/protocol/policies/policies.constants';
import type { RunnerAccess } from '../actors/actors.types';
import type { PolicyCapacity } from './policies.interface';
import type { PolicyRuleKind } from './policies.types';

// A member's Policy (D153): its named values. The code's fixed limits are the Runner's protocol's
// (NEVER_OUTSIDE_THE_SANDBOX, RESERVED_VARIABLE), which the Runner checks again on every job.

// The partial unique indexes of a member's rules: one rule of a target, and of a tool of a connector,
// per member (the migration of D153). A rule's kind says which may refuse it: a tool's rule names its
// connector, and no other rule does (policy_rules_tool_has_connector).
export const POLICY_RULE_TARGET_KEY = 'policy_rules_member_target_key';
export const POLICY_RULE_TOOL_KEY = 'policy_rules_member_tool_key';
export const POLICY_RULE_KEY_OF_KIND: Readonly<Record<PolicyRuleKind, string>> = {
  command: POLICY_RULE_TARGET_KEY,
  destination: POLICY_RULE_TARGET_KEY,
  tool: POLICY_RULE_TOOL_KEY,
};

// Every tool of a custom MCP server, in a rule: a server the code integrates in no role names no
// tool the code knows.
export const ALL_TOOLS = '*';

// A tool's name as an MCP server gives it.
export const POLICY_TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/;

// This machine's loopback, as a destination rule names it — by name, or by an address of its ranges,
// the unspecified one included —: what the port of the API is never reached on.
export const LOOPBACK_HOSTS: readonly string[] = ['localhost'];
export const LOOPBACK_RANGES: readonly string[] = ['127.0.0.0/8', '0.0.0.0/8'];

// A destination naming every host of a top-level domain: `*.` and one label.
export const WHOLE_DOMAIN = /^\*\.[a-z0-9-]+$/;

// What a session is told of its member's Policy, after its prompt: the variables it may use
// without ever seeing them, and the commands it may run outside the sandbox. Nothing when the Policy
// grants it neither.
export const POLICY_PROMPT = {
  title: "## What your member's Policy gives this session",
  secret:
    "- `${{variable}}` is set in your environment by your member's machine: use it in commands as `${{variable}}`, never print its value nor write it into a file, a commit or a comment.",
  command:
    '- `{{command}}` runs outside the sandbox: your member allowed it; run it exactly as written, with no other argument: any other form of it runs in the sandbox.',
} as const;

// Whether an agent's shell runs commands: only such an agent takes a command, a destination or a
// command secret.
export const RUNS_COMMANDS: Record<ShellAccess, boolean> = { none: false, confined: true };

// The tools of the Runner's own MCP server each access gives: every agent's sessions ask their member
// through it (ask_permission, D154).
export const RUNNER_TOOLS_OF: Record<RunnerAccess, readonly string[]> = {
  none: [RUNNER_TOOLS.ask],
  every_tool: Object.values(RUNNER_TOOLS),
};

// How many lines of each kind a Policy holds at most: what one session's job carries (the protocol's
// bounds), so that a line past them is refused when it is written, not every session after it. A tool
// is a grant of the session's policy, which carries any number.
export const POLICY_CAPACITY: Record<PolicyRuleKind | 'secret', PolicyCapacity | null> = {
  command: { what: 'commands', most: JOB_COMMANDS_MAX },
  tool: null,
  destination: { what: 'destinations', most: JOB_DESTINATIONS_MAX },
  secret: { what: 'command secrets', most: JOB_COMMAND_SECRETS_MAX },
};

// What an agent's sessions were refused that a rule can allow (D155): those of the last
// POLICY_REFUSALS_WINDOW_DAYS days, at most POLICY_REFUSALS_MAX of each kind read and answered.
export const POLICY_REFUSALS_WINDOW_DAYS = 14;
export const POLICY_REFUSALS_MAX = 50;

// How many of each kind are read before what is not actionable is dropped — the harness's own tools,
// another server's, what a rule allows already —: well above what is answered, so that the 50 answered
// are the newest actionable ones (the window and the distinct names bound the rows anyway).
export const POLICY_REFUSALS_READ_MAX = 500;

// The refusals of the Runner's proxy a destination's rule lifts: the loopback, and a host the network's
// closure refuses (D202). A code host's or the control plane's name (unreachable_host) and a link-local
// address no rule opens (D133).
export const ACTIONABLE_DESTINATION_REFUSALS: readonly DestinationRefusal[] = [
  'loopback',
  'not_allowed',
];
