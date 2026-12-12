import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import type { ProcessUtils } from '../../src/common/utils/process.utils';
import {
  CLAUDE_SERVER_LIST_RETRY_MS,
  CLAUDE_SERVER_LIST_TTL_MS,
} from '../../src/harnesses/claude/claude.constants';
import { ClaudeServerListService } from '../../src/harnesses/claude/claude-server-list.service';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { TtlCacheUtils } from '../../src/common/utils/ttl-cache.utils';

// ClaudeServerListService over a faked `claude mcp list`: each server named as Claude Code knows
// it, and its status for the Runner's report; the list read once a day per binary and account, a
// failure hiding nothing and not run again before CLAUDE_SERVER_LIST_RETRY_MS, the servers a
// session met unlisted kept across a restart, and the list read with neither the API key nor the
// Claude Code session the service was started with.

// The output of `claude mcp list` on 2.1.280: a header, then one server a line.
const LISTED = [
  'Checking MCP server health…',
  '',
  'claude.ai Datadog: https://mcp.datadoghq.eu/v1/mcp - ✔ Connected',
  'claude.ai Gmail: https://gmailmcp.googleapis.com/mcp/v1 - ! Needs authentication',
  'Atlassian: https://mcp.atlassian.com/v2/mcp (HTTP) - ✔ Connected',
  'local-tools: node /opt/tools/server.js --stdio - ✗ Failed to connect',
  '',
].join('\n');

let base: string;
let config: RunnerConfig;

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'atw-server-list-'));
  config = { unlistedServersPath: join(base, 'runner', 'unlisted-servers.json') } as RunnerConfig;
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

// A Claude Code that answers `mcp list` with what it is given, and counts how often it was asked;
// `auth status` says who is logged in (`login.email`, which a test changes).
const claudeAnswering = (...results: ExecResult[]) => {
  const asked: ExecOptions[] = [];
  const login = { email: 'dev@example.com' };
  const processes = {
    execFile: (options: ExecOptions) => {
      if (options.args[0] === 'auth') {
        return Promise.resolve(
          listed(
            JSON.stringify({
              loggedIn: true,
              authMethod: 'claude.ai',
              email: login.email,
              orgId: 'org-1',
              configDirectory: '/home/dev/.claude',
            }),
          ),
        );
      }
      asked.push(options);
      return Promise.resolve(results[Math.min(asked.length, results.length) - 1]);
    },
  } as unknown as ProcessUtils;
  const servers = () =>
    new ClaudeServerListService(
      processes,
      new JsonFileService(),
      config,
      new EnvironmentUtils(),
      new JsonUtils(),
      new TtlCacheUtils(),
    );
  return { asked, login, servers: servers(), restarted: servers };
};

function listed(stdout: string): ExecResult {
  return { code: 0, stdout, stderr: '' };
}

describe('ClaudeServerListService: the servers Claude Code loads by itself', () => {
  test('Given the output of claude mcp list, when it is read, then each server is named as Claude Code knows it, and the header names none', () => {
    const { servers } = claudeAnswering();

    expect(servers.namesOf(LISTED)).toStrictEqual([
      'claude.ai Datadog',
      'claude.ai Gmail',
      'Atlassian',
      'local-tools',
    ]);
  });

  test("Given the output of claude mcp list, when the Runner reads it for its report, then each server says whether it is connected, needs a login or failed (any other status), and it is read now, not from the day's list", async () => {
    // A status of words this version does not know is no connection.
    const later = `${LISTED}starting: node /opt/next.js - … Pending\nold: node /opt/old.js - ✗ Disconnected\nlate: node /opt/late.js - ✗ Not connected\n`;
    const { asked, servers } = claudeAnswering(listed(LISTED), listed(later));

    await servers.loadedBy('/bin/claude', 0);
    const listedNow = await servers.listed('/bin/claude');

    expect(listedNow).toStrictEqual([
      { name: 'claude.ai Datadog', status: 'connected' },
      { name: 'claude.ai Gmail', status: 'needs_login' },
      { name: 'Atlassian', status: 'connected' },
      { name: 'local-tools', status: 'failed' },
      { name: 'starting', status: 'failed' },
      { name: 'old', status: 'failed' },
      { name: 'late', status: 'failed' },
    ]);
    expect(asked).toHaveLength(2);
  });

  test('Given claude mcp list failing, when the Runner reads it for its report, then it throws, for the report to say the servers were not listed', async () => {
    const { servers } = claudeAnswering({ code: 1, stdout: '', stderr: 'boom' });

    await expect(servers.listed('/bin/claude')).rejects.toThrow('claude mcp list exited 1');
  });

  test('Given sessions starting within a day, when they ask, then claude mcp list runs once, with this binary, and the later ones read the same list', async () => {
    const { asked, servers } = claudeAnswering(listed(LISTED));

    const first = await Promise.all([
      servers.loadedBy('/bin/claude', 0),
      servers.loadedBy('/bin/claude', 1_000),
    ]);
    const later = await servers.loadedBy('/bin/claude', CLAUDE_SERVER_LIST_TTL_MS - 1);

    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ file: '/bin/claude', args: ['mcp', 'list'] });
    expect(first[1]).toEqual(first[0]);
    expect(later).toHaveLength(4);
  });

  test('Given a day gone by, when a session asks, then the list is read again', async () => {
    const { asked, servers } = claudeAnswering(
      listed(LISTED),
      listed('Atlassian: x - ✔ Connected'),
    );

    await servers.loadedBy('/bin/claude', 0);
    const again = await servers.loadedBy('/bin/claude', CLAUDE_SERVER_LIST_TTL_MS);

    expect(asked).toHaveLength(2);
    expect(again).toStrictEqual(['Atlassian']);
  });

  test('Given claude mcp list failing, when sessions ask, then it hides nothing, the sessions of the next minutes do not run it again, and one after CLAUDE_SERVER_LIST_RETRY_MS does', async () => {
    const { asked, servers } = claudeAnswering(
      { code: 1, stdout: '', stderr: 'boom' },
      listed(LISTED),
    );

    expect(await servers.loadedBy('/bin/claude', 0)).toStrictEqual([]);
    expect(await servers.loadedBy('/bin/claude', CLAUDE_SERVER_LIST_RETRY_MS - 1)).toStrictEqual(
      [],
    );
    expect(asked).toHaveLength(1);
    expect(await servers.loadedBy('/bin/claude', CLAUDE_SERVER_LIST_RETRY_MS)).toHaveLength(4);
    expect(asked).toHaveLength(2);
  });

  test('Given another account logged in to the same CLI, when a session asks, then the list is read for it, and the first account is served its own again', async () => {
    const { asked, login, servers } = claudeAnswering(
      listed(LISTED),
      listed('claude.ai Slack: https://slack.example/mcp - ✔ Connected'),
    );

    await servers.loadedBy('/bin/claude', 0);
    login.email = 'other@example.com';
    const other = await servers.loadedBy('/bin/claude', 1_000);
    login.email = 'dev@example.com';
    const back = await servers.loadedBy('/bin/claude', 2_000);

    expect(other).toStrictEqual(['claude.ai Slack']);
    expect(back).toHaveLength(4);
    expect(asked).toHaveLength(2);
  });

  test('Given servers a session of a CLI loaded unasked, when the next session of that CLI asks, then they are listed with the others; another CLI is not told', async () => {
    const { servers } = claudeAnswering(listed(LISTED));

    await servers.remember('/bin/claude', ['live-socket']);

    expect(await servers.loadedBy('/bin/claude', 0)).toContain('live-socket');
    expect(await servers.loadedBy('/opt/claude', 0)).not.toContain('live-socket');
  });

  test('Given servers a session met unlisted, when the Runner restarts, then the next session of that CLI hides them still', async () => {
    const { servers, restarted } = claudeAnswering(listed(LISTED));

    await servers.remember('/bin/claude', ['live-socket']);

    expect(await restarted().loadedBy('/bin/claude', 0)).toContain('live-socket');
  });

  test('Given the service started with an API key and from a Claude Code session, when the list is read, then claude mcp list runs with neither, as a session with the account login', async () => {
    const saved = { key: process.env.ANTHROPIC_API_KEY, session: process.env.CLAUDECODE };
    process.env.ANTHROPIC_API_KEY = 'sk-ant-secret';
    process.env.CLAUDECODE = '1';
    const { asked, servers } = claudeAnswering(listed(LISTED));

    try {
      await servers.loadedBy('/bin/claude', 0);
    } finally {
      process.env.ANTHROPIC_API_KEY = saved.key;
      process.env.CLAUDECODE = saved.session;
      for (const [name, value] of Object.entries({
        ANTHROPIC_API_KEY: saved.key,
        CLAUDECODE: saved.session,
      })) {
        if (value === undefined) delete process.env[name];
      }
    }

    expect(asked[0]?.env?.ANTHROPIC_API_KEY).toBeUndefined();
    expect(asked[0]?.env?.CLAUDECODE).toBeUndefined();
  });
});
