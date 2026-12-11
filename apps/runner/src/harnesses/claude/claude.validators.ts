import { z } from 'zod';

// What Claude Code prints: every field may be missing or of another type, and a line that does not
// parse is never an exception. Each field falls back to undefined instead of failing its event.
const optionalString = z.string().optional().catch(undefined);
const optionalNumber = z.number().optional().catch(undefined);
const optionalBoolean = z.boolean().optional().catch(undefined);

// A list where an item of another shape is dropped, and the list itself may be missing.
const listOf = <T extends z.ZodType>(item: T) =>
  z
    .array(z.unknown())
    .catch([])
    .optional()
    .transform((values) =>
      (values ?? []).flatMap((value) => {
        const parsed = item.safeParse(value);
        return parsed.success ? [parsed.data] : [];
      }),
    );

const mcpServerSchema = z.object({ name: optionalString, status: optionalString });

const textPartSchema = z.object({ text: optionalString });

const todoSchema = z.object({ status: optionalString, content: optionalString });

export const contentPartSchema = z.object({
  type: optionalString,
  text: optionalString,
  name: optionalString,
  input: z.record(z.string(), z.unknown()).optional().catch(undefined),
  is_error: optionalBoolean,
  content: z
    .union([z.string(), listOf(textPartSchema)])
    .optional()
    .catch(undefined),
});

// One line of `--output-format stream-json`.
export const streamEventSchema = z.object({
  type: optionalString,
  subtype: optionalString,
  parent_tool_use_id: z.unknown().optional(),
  model: optionalString,
  session_id: optionalString,
  mcp_servers: listOf(mcpServerSchema),
  error_status: optionalNumber,
  error: optionalString,
  attempt: optionalNumber,
  max_retries: optionalNumber,
  message: z
    .object({ content: listOf(contentPartSchema) })
    .optional()
    .catch(undefined),
  is_error: optionalBoolean,
  duration_ms: optionalNumber,
  num_turns: optionalNumber,
  total_cost_usd: optionalNumber,
  result: optionalString,
  permission_denials: listOf(z.object({ tool_name: optionalString })),
});

export const todosSchema = listOf(todoSchema);

// Who `claude auth status --json` says is logged in, and where its configuration is: what the
// servers Claude Code loads by itself depend on. Every field may be missing.
export const accountSchema = z.object({
  configDirectory: z.string().optional(),
  authMethod: z.string().optional(),
  email: z.string().optional(),
  orgId: z.string().optional(),
});

export const authStatusSchema = z.object({
  loggedIn: z.boolean(),
  email: z.string().optional(),
  subscriptionType: z.string().optional(),
});

// What `claude -p /usage --output-format json` answers: /usage runs as a local command, with no
// model call and no token, and its text is the one of the interactive /usage.
export const usageResultSchema = z.object({
  type: z.literal('result'),
  is_error: z.boolean().optional(),
  local_command: z.string().optional(),
  result: z.string().optional(),
});

// A repository's .mcp.json, read only for the names of its servers: a file of another shape names none.
export const projectMcpConfigSchema = z
  .object({ mcpServers: z.record(z.string(), z.unknown()).catch({}) })
  .catch({ mcpServers: {} });

// The servers sessions met that no list names, by binary (<dataDir>/runner/unlisted-servers.json).
export const unlistedServersSchema = z.record(z.string(), z.array(z.string()));

// A call of Claude Code's permission prompt tool (--permission-prompt-tool, D154): the tool it would
// run and that tool's input. The names of its fields are not documented — its hooks name them
// tool_name, and input or tool_input —, so each is read leniently and a call of another shape reads as
// one that asks for nothing. Nothing of the input's values is logged.
const promptInput = z.record(z.string(), z.json()).optional().catch(undefined);
export const claudePermissionCallSchema = z.object({
  tool_name: z.string().catch(''),
  input: promptInput,
  tool_input: promptInput,
});

// Bash retried outside its sandbox (dangerouslyDisableSandbox), which no rule allowed: the command it
// asks to run there.
export const claudeUnsandboxedBashSchema = z.object({
  command: z.string(),
  dangerouslyDisableSandbox: z.literal(true),
});

// What a session's start reads of Claude Code's per-folder state: each folder's approval of a
// CLAUDE.md's imports outside it (`hasClaudeMdExternalIncludesApproved`, set by an interactive
// session's prompt), every other key let be. A file that is no JSON object of this shape is refused.
export const claudeGlobalConfigSchema = z.object({
  projects: z
    .record(z.string(), z.object({ hasClaudeMdExternalIncludesApproved: z.boolean().optional() }))
    .optional(),
});

// The file's text read as JSON, then by its schema: a text that is no JSON fails the parse.
export const claudeGlobalConfigTextSchema = z
  .string()
  .transform((text, context) => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      context.addIssue({ code: 'custom', message: 'not JSON' });
      return z.NEVER;
    }
  })
  .pipe(claudeGlobalConfigSchema);
