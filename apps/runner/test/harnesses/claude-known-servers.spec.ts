import { ClaudeGuidanceUtils } from '../../src/harnesses/claude/utils/claude-guidance.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ClaudeVersionUtils } from '../../src/harnesses/claude/utils/claude-version.utils';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ClaudeExternalImportsUtils } from '../../src/harnesses/claude/utils/claude-external-imports.utils';
import { ClaudeHarnessAdapter } from '../../src/harnesses/claude/claude-harness.adapter';
import type { ClaudeBinaryUtils } from '../../src/harnesses/claude/utils/claude-binary.utils';
import type { ClaudeEventParserUtils } from '../../src/harnesses/claude/utils/claude-event-parser.utils';
import type { ClaudeProjectServersUtils } from '../../src/harnesses/claude/utils/claude-project-servers.utils';
import type { ClaudeServerListService } from '../../src/harnesses/claude/claude-server-list.service';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import type { ClaudeSettingsUtils } from '../../src/harnesses/claude/utils/claude-settings.utils';
import type { ClaudeUsageUtils } from '../../src/harnesses/claude/utils/claude-usage.utils';
import type { ProcessUtils } from '../../src/common/utils/process.utils';
import type { HarnessRunSpec } from '../../src/harnesses/harnesses.interface';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';

// The adapter for what it decides without a CLI: which servers a session reported that it may not load.
const adapter = new ClaudeHarnessAdapter(
  {} as ProcessUtils,
  {} as ClaudeBinaryUtils,
  {} as ClaudeEventParserUtils,
  {} as ClaudeUsageUtils,
  new ClaudeServerNameUtils(),
  {} as ClaudeSettingsUtils,
  {} as ClaudeServerListService,
  {} as ClaudeProjectServersUtils,
  new EnvironmentUtils(),
  new TextUtils(),
  new JsonUtils(),
  new ClaudeVersionUtils(),
  new ClaudeGuidanceUtils(),
  new OptionalUtils(),
  new ClaudeExternalImportsUtils(new OptionalUtils()),
);

describe('ClaudeHarnessAdapter.serversNotKnown: the servers a session loaded unasked', () => {
  test('Given servers known by the names a grant stores, when Claude Code reports them by its own, then they are known: names are compared as its permissions name them', () => {
    expect(
      adapter.serversNotKnown(
        ['workflow', 'claude_ai_Datadog_2', 'Atlassian'],
        ['workflow', 'claude.ai Datadog (2)', 'Atlassian', 'claude.ai Gmail', 'live-socket'],
      ),
    ).toStrictEqual(['claude.ai Gmail', 'live-socket']);
  });
});

describe('ClaudeHarnessAdapter.serversMissing: the servers a session is given that its init does not bring (D182)', () => {
  // A workflow's and a Runner's server, a connector's with its credential, a claude.ai connector by
  // the name a grant stores, and a server of `claude mcp add` the session starts without.
  const given = ['workflow', 'runner', 'atlassian', 'claude_ai_Datadog', 'Atlassian'];

  test('Given a server connected and one still pending at the init, when the given servers are read, then neither is missing: a claude.ai connector is pending while it connects', () => {
    expect(
      adapter.serversMissing(
        ['workflow', 'claude_ai_Datadog'],
        [
          { name: 'workflow', status: 'connected' },
          { name: 'claude.ai Datadog', status: 'pending' },
        ],
      ),
    ).toStrictEqual([]);
  });

  test('Given a server absent from the init, one needing a login and one failed, when the given servers are read, then each is missing with its status, by the name its init gives it or the session was given it by', () => {
    expect(
      adapter.serversMissing(given, [
        { name: 'workflow', status: 'connected' },
        { name: 'runner', status: 'connected' },
        { name: 'atlassian', status: 'failed' },
        { name: 'claude.ai Datadog', status: 'needs-auth' },
        { name: 'claude.ai Gmail', status: 'connected' },
      ]),
    ).toStrictEqual([
      'atlassian (failed)',
      'claude.ai Datadog (needs-auth)',
      'Atlassian (not loaded)',
    ]);
  });

  test('Given a status Claude Code may add, when a given server has it, then it is missing: only connected and pending are there', () => {
    expect(
      adapter.serversMissing(['workflow'], [{ name: 'workflow', status: 'disabled' }]),
    ).toStrictEqual(['workflow (disabled)']);
  });
});

describe('ClaudeHarnessAdapter.prepare: the servers a session is given (D182)', () => {
  test('Given a session with servers in its MCP configuration and grants Claude Code authorizes, when it is prepared, then it is given both — the configuration by its keys, the grants by the names Claude Code knows them by —, never the servers it hides', async () => {
    const filesDir = await mkdtemp(join(tmpdir(), 'atw-claude-given-'));
    const hiding = new ClaudeHarnessAdapter(
      {} as ProcessUtils,
      {} as ClaudeBinaryUtils,
      {} as ClaudeEventParserUtils,
      {} as ClaudeUsageUtils,
      new ClaudeServerNameUtils(),
      {
        of: () => ({ permissions: {}, disabledMcpjsonServers: [] }),
      } as unknown as ClaudeSettingsUtils,
      {
        loadedBy: () => Promise.resolve(['claude.ai Gmail']),
      } as unknown as ClaudeServerListService,
      {
        namesAround: () => Promise.resolve(['repo-tools']),
      } as unknown as ClaudeProjectServersUtils,
      new EnvironmentUtils(),
      new TextUtils(),
      new JsonUtils(),
      new ClaudeVersionUtils(),
      new ClaudeGuidanceUtils(),
      new OptionalUtils(),
      new ClaudeExternalImportsUtils(new OptionalUtils()),
    );
    const server = { type: 'http' as const, url: 'https://mcp.example', headers: {} };
    const spec: HarnessRunSpec = {
      binaryPath: '/bin/claude',
      prompt: 'Publish the plan',
      model: 'sonnet',
      cwd: filesDir,
      addDirs: [],
      policy: {
        files: 'read',
        shell: 'none',
        git: { access: 'none' },
        mcp: [
          { server: 'workflow', harnessName: null, tools: null },
          { server: 'atlassian', harnessName: null, tools: ['createJiraIssue'] },
          { server: 'datadog', harnessName: 'claude_ai_Datadog', tools: null },
        ],
      },
      denials: [],
      clones: [],
      sandbox: null,
      mcpServers: { workflow: server, atlassian: server },
      filesDir,
      timeoutMs: 1_800_000,
      asksPermissions: false,
    };

    try {
      const invocation = await hiding.prepare(spec);

      expect(invocation.givenServers).toStrictEqual(['workflow', 'atlassian', 'claude_ai_Datadog']);
      expect(invocation.knownServers).toEqual(
        expect.arrayContaining(['claude.ai Gmail', 'repo-tools']),
      );
    } finally {
      await rm(filesDir, { recursive: true, force: true });
    }
  });
});

describe('ClaudeHarnessAdapter.prepare: a resumed conversation', () => {
  // The adapter with what prepare asks of its collaborators: no server listed, no settings worth
  // reading — the arguments are what is under test.
  const preparing = new ClaudeHarnessAdapter(
    {} as ProcessUtils,
    {} as ClaudeBinaryUtils,
    {} as ClaudeEventParserUtils,
    {} as ClaudeUsageUtils,
    new ClaudeServerNameUtils(),
    {
      of: () => ({ permissions: {}, disabledMcpjsonServers: [] }),
    } as unknown as ClaudeSettingsUtils,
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

  test("Given a session whose clone holds CLAUDE.md and a skill, when it is prepared, then no source of settings is read but the Runner's, the clones' CLAUDE.md is, and the skill comes from the run's copy given as a plugin", async () => {
    const filesDir = await mkdtemp(join(tmpdir(), 'atw-claude-guidance-'));
    const clone = join(filesDir, 'acme-shop');
    await mkdir(join(clone, '.claude', 'skills', 'deploy'), { recursive: true });
    await writeFile(join(clone, '.claude', 'skills', 'deploy', 'SKILL.md'), 'deploy');
    const spec: HarnessRunSpec = {
      binaryPath: '/bin/claude',
      prompt: 'Triage PAY-1',
      model: 'sonnet',
      cwd: clone,
      addDirs: [clone],
      policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
      denials: [],
      clones: [clone],
      sandbox: null,
      mcpServers: {},
      filesDir,
      timeoutMs: 1_800_000,
      asksPermissions: false,
    };

    try {
      const invocation = await preparing.prepare(spec);
      const at = (flag: string) => invocation.args.indexOf(flag);

      expect(
        invocation.args.slice(at('--setting-sources'), at('--setting-sources') + 2),
      ).toStrictEqual(['--setting-sources', '']);
      expect(invocation.args[at('--plugin-dir') + 1]).toBe(join(filesDir, 'guidance'));
      expect(invocation.args.slice(at('--add-dir'))).toStrictEqual(['--add-dir', clone]);
      expect(invocation.env.CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD).toBe('1');
    } finally {
      await rm(filesDir, { recursive: true, force: true });
    }
  });

  test('Given a session whose clones hold no skill, when it is prepared, then no plugin folder is given', async () => {
    const filesDir = await mkdtemp(join(tmpdir(), 'atw-claude-guidance-'));
    const spec: HarnessRunSpec = {
      binaryPath: '/bin/claude',
      prompt: 'Triage PAY-1',
      model: 'sonnet',
      cwd: filesDir,
      addDirs: [],
      policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
      denials: [],
      clones: [join(filesDir, 'acme-empty')],
      sandbox: null,
      mcpServers: {},
      filesDir,
      timeoutMs: 1_800_000,
      asksPermissions: false,
    };

    try {
      expect((await preparing.prepare(spec)).args).not.toContain('--plugin-dir');
    } finally {
      await rm(filesDir, { recursive: true, force: true });
    }
  });

  test('Given a planner turn that resumes a conversation, when it is prepared, then it forks it — a start stopped at its init leaves the conversation as it was, and the next sends its prompt once; a new conversation is not resumed', async () => {
    const filesDir = await mkdtemp(join(tmpdir(), 'atw-claude-prepare-'));
    const spec: HarnessRunSpec = {
      binaryPath: '/bin/claude',
      prompt: 'Answer the human',
      model: 'sonnet',
      cwd: filesDir,
      addDirs: [],
      policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
      denials: [],
      clones: [],
      sandbox: null,
      mcpServers: {},
      filesDir,
      timeoutMs: 1_800_000,
      asksPermissions: false,
    };

    try {
      const resumed = await preparing.prepare({ ...spec, resumeSessionId: 'session-1' });
      const fresh = await preparing.prepare(spec);

      expect(resumed.args.join(' ')).toContain('--resume session-1 --fork-session');
      expect(fresh.args).not.toContain('--resume');
      expect(fresh.args).not.toContain('--fork-session');
    } finally {
      await rm(filesDir, { recursive: true, force: true });
    }
  });
});
