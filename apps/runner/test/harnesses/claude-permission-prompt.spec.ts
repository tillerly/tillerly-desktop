import { ClaudeGuidanceUtils } from '../../src/harnesses/claude/utils/claude-guidance.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ClaudeVersionUtils } from '../../src/harnesses/claude/utils/claude-version.utils';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { ProcessUtils } from '../../src/common/utils/process.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import { ClaudeExternalImportsUtils } from '../../src/harnesses/claude/utils/claude-external-imports.utils';
import { ClaudeHarnessAdapter } from '../../src/harnesses/claude/claude-harness.adapter';
import { CLAUDE_MCP_TOOL } from '../../src/harnesses/claude/claude.constants';
import type { ClaudeServerListService } from '../../src/harnesses/claude/claude-server-list.service';
import type { ClaudeBinaryUtils } from '../../src/harnesses/claude/utils/claude-binary.utils';
import type { ClaudeEventParserUtils } from '../../src/harnesses/claude/utils/claude-event-parser.utils';
import type { ClaudeProjectServersUtils } from '../../src/harnesses/claude/utils/claude-project-servers.utils';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import type { ClaudeSettingsUtils } from '../../src/harnesses/claude/utils/claude-settings.utils';
import type { ClaudeUsageUtils } from '../../src/harnesses/claude/utils/claude-usage.utils';
import type { HarnessRunSpec } from '../../src/harnesses/harnesses.interface';

// The Claude adapter and the Permission requests (D154): the Runner's ask_permission named as
// Claude Code's permission prompt tool for a session that asks, the Runner's server given the
// session's timeout in the MCP configuration, and Claude Code's idle timeout of an MCP call raised to
// it — so that a call waiting for a member is not cut at 5 minutes. And the names a prompt reads as an
// MCP server's tool (CLAUDE_MCP_TOOL).
const adapter = new ClaudeHarnessAdapter(
  {} as ProcessUtils,
  {} as ClaudeBinaryUtils,
  {} as ClaudeEventParserUtils,
  {} as ClaudeUsageUtils,
  new ClaudeServerNameUtils(),
  { of: () => ({ permissions: {}, disabledMcpjsonServers: [] }) } as unknown as ClaudeSettingsUtils,
  { loadedBy: () => Promise.resolve([]) } as unknown as ClaudeServerListService,
  { namesAround: () => Promise.resolve([]) } as unknown as ClaudeProjectServersUtils,
  new EnvironmentUtils(),
  new TextUtils(),
  new JsonUtils(),
  new ClaudeVersionUtils(),
  new ClaudeGuidanceUtils(),
  new OptionalUtils(),
  new ClaudeExternalImportsUtils(new OptionalUtils()),
);

const SERVER = { type: 'http' as const, headers: { Authorization: 'Bearer run-token' } };

let filesDir: string;

beforeEach(async () => {
  filesDir = await mkdtemp(join(tmpdir(), 'tl-claude-prompt-'));
});

afterEach(async () => {
  await rm(filesDir, { recursive: true, force: true });
});

const specOf = (asksPermissions: boolean): HarnessRunSpec => ({
  binaryPath: '/bin/claude',
  prompt: 'Fix the cart',
  model: 'sonnet',
  cwd: filesDir,
  addDirs: [],
  policy: { files: 'edit_worktrees', shell: 'confined', git: { access: 'own_branches' }, mcp: [] },
  denials: [],
  clones: [],
  sandbox: null,
  mcpServers: {
    workflow: { type: SERVER.type, url: 'http://127.0.0.1:4199/workflow', headers: SERVER.headers },
    runner: { type: SERVER.type, url: 'http://127.0.0.1:4199/mcp', headers: SERVER.headers },
  },
  filesDir,
  timeoutMs: 3_600_000,
  asksPermissions,
});

describe('ClaudeHarnessAdapter.prepare: the permission prompt tool (D154)', () => {
  test('Given a session that asks, when it is prepared, then Claude Code is told to ask the Runner’s ask_permission, the Runner’s server may take the session’s timeout to answer, and so may any MCP call before Claude Code gives up', async () => {
    const invocation = await adapter.prepare(specOf(true));

    const flag = invocation.args.indexOf('--permission-prompt-tool');
    expect(invocation.args.slice(flag, flag + 2)).toEqual([
      '--permission-prompt-tool',
      'mcp__runner__ask_permission',
    ]);
    expect(invocation.env).toEqual({
      CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT: '3600000',
      CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: '1',
    });
    expect(JSON.parse(await readFile(join(filesDir, 'mcp.json'), 'utf8'))).toEqual({
      mcpServers: {
        workflow: {
          type: 'http',
          url: 'http://127.0.0.1:4199/workflow',
          headers: SERVER.headers,
        },
        runner: {
          type: 'http',
          url: 'http://127.0.0.1:4199/mcp',
          headers: SERVER.headers,
          timeout: 3_600_000,
        },
      },
    });
  });

  test('Given a session of a control plane before D154, which asks nothing, when it is prepared, then Claude Code is named no permission prompt tool, and denies what it would ask', async () => {
    const invocation = await adapter.prepare(specOf(false));

    expect(invocation.args).not.toContain('--permission-prompt-tool');
  });
});

describe('ClaudeHarnessAdapter: a call of its permission prompt tool', () => {
  test('Given a command retried outside the sandbox, when it is read, then it asks to run that command, with no detail', () => {
    expect(
      adapter.permissionReadingOf({
        tool_name: 'Bash',
        input: { command: 'gcloud auth print-access-token', dangerouslyDisableSandbox: true },
      }),
    ).toEqual({
      outcome: 'ask',
      kind: 'command',
      target: 'gcloud auth print-access-token',
      detail: null,
      exact: 'gcloud auth print-access-token',
    });
  });

  test('Given a tool whose arguments are longer than a request carries, when it is read, then its detail and the call it is known by are its arguments whole: the Runner redacts them before it cuts them (the standards review of PO-b1)', () => {
    const reading = adapter.permissionReadingOf({
      tool_name: 'mcp__Atlassian__createJiraIssue',
      tool_input: { description: 'x'.repeat(5_000) },
    });

    expect(reading).toMatchObject({
      outcome: 'ask',
      kind: 'tool',
      detail: JSON.stringify({ description: 'x'.repeat(5_000) }),
      exact: JSON.stringify({ description: 'x'.repeat(5_000) }),
    });
  });

  test('Given a verdict, when it is answered, then it is Claude Code’s JSON: allowed with the input as it came, or denied with why', () => {
    const call = { tool_name: 'mcp__Atlassian__getJiraIssue', input: { issueIdOrKey: 'ACME-1' } };

    expect([
      adapter.permissionAnswerOf({ allowed: true, message: '' }, call),
      adapter.permissionAnswerOf({ allowed: false, message: 'Denied by your member' }, call),
    ]).toEqual([
      { behavior: 'allow', updatedInput: { issueIdOrKey: 'ACME-1' } },
      { behavior: 'deny', message: 'Denied by your member' },
    ]);
  });
});

describe('CLAUDE_MCP_TOOL: the name of an MCP server’s tool a permission prompt is about', () => {
  test.each([
    'mcp__runner__ask_permission',
    'mcp__Atlassian__createJiraIssue',
    'mcp__a__b',
    'mcp___x__y',
    'mcp__a___',
    'mcp__a____b',
    'mcp__a__b__c',
    'mcp__claude_ai_Slack__send',
  ])('Given %s, then it is an MCP tool', (tool) => {
    expect(CLAUDE_MCP_TOOL.test(tool)).toBe(true);
  });

  test.each([
    ['Bash', 'Bash'],
    ['no server', 'mcp__'],
    ['no tool', 'mcp__runner__'],
    ['no server before the tool', 'mcp____ask'],
    ['an underscore for a server and no tool', 'mcp_____'],
    ['one underscore after mcp', 'mcp_runner__ask'],
    ['a capital', 'MCP__runner__ask'],
    ['a server and no second `__`', 'mcp__runner_ask'],
    ['a line in the server', 'mcp__run\nner__ask'],
    ['a line in the tool', 'mcp__runner__ask\nx'],
    ['a line at the end', 'mcp__runner__ask\n'],
    ['something before', 'x mcp__runner__ask'],
  ])('Given %s (%j), then it is not', (_what, tool) => {
    expect(CLAUDE_MCP_TOOL.test(tool)).toBe(false);
  });
});
