import { z } from 'zod';
import {
  GIT_COMMAND,
  GIT_COMMAND_RULE,
  GIT_COMMANDS_MAX,
  REPORT_NAME_MAX_CHARS,
  REPORT_SERVERS_MAX,
  REPORT_TEXT_MAX_CHARS,
  USAGE_WINDOWS_MAX,
} from './harnesses.constants';

export const harnessAuthModeSchema = z.enum(['account', 'api_key']);

// An MCP server the harness authorizes itself (a claude.ai connector, claude mcp add), as the Runner
// found it on its machine: connected, waiting for a login, or failing to connect.
export const harnessServerStatusSchema = z.enum(['connected', 'needs_login', 'failed']);

export const harnessServerSchema = z.object({
  name: z.string().min(1).max(REPORT_NAME_MAX_CHARS),
  status: harnessServerStatusSchema,
});

// The servers of a member's report, as harnesses_configurations.servers keeps them (JSON).
export const harnessServersSchema = z.array(harnessServerSchema).max(REPORT_SERVERS_MAX);

// A limit of the plan of the account logged in the harness, as the Runner read it.
export const harnessUsageWindowSchema = z.object({
  label: z.string().max(REPORT_NAME_MAX_CHARS),
  percent: z.number(),
  resets: z.string().max(REPORT_NAME_MAX_CHARS).nullable(),
});

// The plan usage of the account logged in, read without a model call: its limits, and what else the
// harness says of it (where it comes from).
export const harnessUsageReadingSchema = z.object({
  windows: z.array(harnessUsageWindowSchema).max(USAGE_WINDOWS_MAX),
  details: z.string().max(REPORT_TEXT_MAX_CHARS).nullable(),
});

// The ask of the API a Runner's answer follows: when it was asked, by the API's clock, as
// the check or usage event carried it; null when the Runner was asked nothing since it started.
export const runnerAskedAtSchema = z.iso
  .datetime()
  .transform((value) => new Date(value))
  .nullable();

// What a member's Runner found of a harness on its machine: where its CLI is (null:
// not found), its version, whether it starts and is logged in — with an API key, the API judges the
// key itself — and the servers it authorizes (null: they could not be listed, and the ones
// reported before stand). When it checked, by the Runner's clock.
export const harnessReportSchema = z.object({
  key: z.string().min(1).max(REPORT_NAME_MAX_CHARS),
  binaryPath: z.string().max(REPORT_TEXT_MAX_CHARS).nullable(),
  version: z.string().max(REPORT_NAME_MAX_CHARS).nullable(),
  ok: z.boolean(),
  message: z.string().max(REPORT_TEXT_MAX_CHARS),
  servers: harnessServersSchema.nullable(),
  checkedAt: z.iso.datetime(),
});

// What a member's Runner read of the plan usage of a harness's account: its limits, or why it
// could not; and the ask it answers.
export const harnessUsageReportSchema = z.object({
  key: z.string().min(1).max(REPORT_NAME_MAX_CHARS),
  askedAt: runnerAskedAtSchema,
  reading: z.discriminatedUnion('outcome', [
    harnessUsageReadingSchema.extend({ outcome: z.literal('ok') }),
    z.object({ outcome: z.literal('error'), message: z.string().max(REPORT_TEXT_MAX_CHARS) }),
  ]),
});

// What an agent may do, in no harness's words: each harness adapter writes it in its own, and a
// session whose harness cannot guarantee it does not start. The job carries it to the Runner.
// The files: every agent reads them; a resolver edits its worktrees, never the clone it works from.
export const fileAccessSchema = z.enum(['read', 'edit_worktrees']);

// The shell: none, or any command confined to the sandbox (HarnessSandbox), its network through the
// Runner's proxy of the session (D133): a harness that cannot send it there does not guarantee it.
export const shellAccessSchema = z.enum(['none', 'confined']);

// Git: none; its history, by the read commands the API names (D137: log, show, grep, ls-files
// today); or the work of a ticket on the branches of the session's tickets, which the Runner alone
// pushes (D86, D136) — no push anywhere else, no deletion, no forced push.
export const gitAccessSchema = z.discriminatedUnion('access', [
  z.object({ access: z.literal('none') }),
  z.object({
    access: z.literal('history'),
    commands: z.array(z.string().regex(GIT_COMMAND, GIT_COMMAND_RULE)).max(GIT_COMMANDS_MAX),
  }),
  z.object({ access: z.literal('own_branches') }),
]);

// The tools of an MCP server the agent may call: by the connector's key, the name the harness knows
// the server by when it authorizes it (null: the server is in the session's MCP configuration under
// its key), and the tools (null: all of them).
export const mcpGrantSchema = z.object({
  server: z.string().min(1),
  harnessName: z.string().nullable(),
  tools: z.array(z.string().min(1)).nullable(),
});

export const agentPolicySchema = z.object({
  files: fileAccessSchema,
  shell: shellAccessSchema,
  git: gitAccessSchema,
  mcp: z.array(mcpGrantSchema),
});

// An MCP server reached over HTTP, its credentials in the headers.
export const mcpHttpServerSchema = z.object({
  type: z.literal('http'),
  url: z.string(),
  headers: z.record(z.string(), z.string()),
});

// An MCP server a session started with, and its status in its harness's words ("connected",
// "pending", "needs-auth", "failed" for Claude Code).
export const loadedServerSchema = z.object({ name: z.string(), status: z.string() });

// The start of a harness's session, as a Runner reports it.
export const harnessInitEventSchema = z.object({
  type: z.literal('init'),
  model: z.string().optional(),
  sessionId: z.string().optional(),
  mcpServers: z.array(loadedServerSchema),
});

// The outcome a harness printed, as a Runner reports it.
export const harnessResultEventSchema = z.object({
  type: z.literal('result'),
  isError: z.boolean(),
  subtype: z.string().optional(),
  durationMs: z.number().optional(),
  numTurns: z.number().optional(),
  costUsd: z.number().optional(),
  summary: z.string().optional(),
  permissionDenials: z.array(z.string()),
});
