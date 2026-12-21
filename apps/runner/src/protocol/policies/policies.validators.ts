import { z } from 'zod';
import { idSchema } from '../common/common.validators';
import {
  JOB_COMMAND_SECRETS_MAX,
  JOB_COMMANDS_MAX,
  JOB_DESTINATIONS_MAX,
  POLICY_COMMAND,
  POLICY_COMMAND_MAX_CHARS,
  POLICY_COMMAND_RULE,
  POLICY_HOST,
  POLICY_HOST_MAX,
  POLICY_HOST_RULE,
  PERMISSION_DETAIL_MAX,
  PERMISSION_TARGET_MAX,
  PORT_MAX,
  PORT_MIN,
  SECRET_VARIABLE,
  SECRET_VARIABLE_RULE,
} from './policies.constants';

// The kinds of the programs that never run outside the sandbox, in the order a page names them (D155).
export const programKindSchema = z.enum([
  'git_and_shells',
  'interpreters',
  'program_runners',
  'packages',
  'editors',
  'network',
  'credentials',
]);

// A command a member allows outside the sandbox, or the one a command secret runs: words, run exactly
// as written, never a line a shell would read more of.
export const policyCommandSchema = z
  .string()
  .max(POLICY_COMMAND_MAX_CHARS)
  .regex(POLICY_COMMAND, POLICY_COMMAND_RULE);

// A destination a member lets a confined session reach: a host as the session asks for it, and
// a port.
export const policyDestinationSchema = z.object({
  host: z.string().max(POLICY_HOST_MAX).regex(POLICY_HOST, POLICY_HOST_RULE),
  port: z.number().int().min(PORT_MIN).max(PORT_MAX),
});

// A command secret: the variable of the session's environment its command's output fills.
export const commandSecretSchema = z.object({
  variable: z.string().regex(SECRET_VARIABLE, SECRET_VARIABLE_RULE),
  command: policyCommandSchema,
});

// What a job carries of its member's Policy for its agent (D153), beside the MCP tools, which are
// grants of its policy: the commands run outside the sandbox, the destinations its proxy lets through,
// the command secrets its Runner runs before the harness. A job of an API before D153 carries none.
export const memberGrantsSchema = z.object({
  commands: z.array(policyCommandSchema).max(JOB_COMMANDS_MAX),
  destinations: z.array(policyDestinationSchema).max(JOB_DESTINATIONS_MAX),
  secrets: z.array(commandSecretSchema).max(JOB_COMMAND_SECRETS_MAX),
});

// What a session asks its member for (D154): a command outside the sandbox, a tool of an MCP server
// its agent is not granted, a destination the Runner's proxy refuses.
export const permissionKindSchema = z.enum(['command', 'tool', 'destination']);

// The member's answer: this once, for the session, always — a rule of their Policy —, or denied
// for the session.
export const permissionAnswerSchema = z.enum(['once', 'session', 'always', 'deny']);

// A Permission request as the Runner posts it (RUN_REPORTS.permissions, through its outbox): its id,
// the Runner's, so that a post sent twice is stored once; its kind; its target — the command, the
// harness's name of the tool, the destination as host:port —; and its detail — a tool's arguments —,
// each redacted of the session's command secrets before it leaves the Runner.
export const permissionAskedSchema = z.object({
  id: z.uuid(),
  kind: permissionKindSchema,
  target: z.string().min(1).max(PERMISSION_TARGET_MAX),
  detail: z.string().max(PERMISSION_DETAIL_MAX).nullable(),
});

// An answer, as the API pushes it on the Runner's stream (RUNNER_EVENTS.permissionAnswered): sent when
// the member answers, and again at the Runner's hello for the runs it holds; the Runner ignores
// one it applied, by the request's id.
export const permissionAnsweredSchema = z.object({
  runId: idSchema,
  requestId: z.uuid(),
  answer: permissionAnswerSchema,
});
