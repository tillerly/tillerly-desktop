import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { existsSync, writeFileSync } from 'node:fs';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { request } from 'node:http';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ToolResultUtils } from '../../src/common/utils/tool-result.utils';
import { CloneTurnsService } from '../../src/projects/clone-turns.service';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';
import { TicketToolsServer } from '../../src/ticket-tools/ticket-tools.server';
import { TicketToolsService } from '../../src/ticket-tools/ticket-tools.service';
import { ToolsAccessUtils } from '../../src/ticket-tools/utils/tools-access.utils';
import {
  ClonesOnDisk,
  type CodeHostOnDisk,
  codeHostOnDisk,
  git,
  TicketRepositoriesOnDisk,
} from '../projects/code-host-on-disk';
import { gitUtils } from '../common/runner-utils';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import type { RelayAnswer, RelayedCall } from '../../src/control-plane/control-plane.interface';
import { RELAY_PATH } from '../../src/ticket-tools/ticket-tools.constants';
import { machineConfirmationsOver } from '../sessions/local-runner-fixtures';
import { permissionsOver } from '../permissions/permission-fixtures';

// TicketToolsServer on a real port with the real tools, a code host on this disk and a real MCP
// client (D24, D86): the four tools on a ticket's worktree, the refusals before anything is read,
// and its relay of the workflow MCP server (D94) over a stand-in control plane.
//
// `open_worktree` fetches and makes the worktree from the base branch as fetched now;
// `push_branch` puts the branch on the code host at its head; a branch the code host moved
// meanwhile is refused, in words that say to sync first, and keeps its commits; `sync_worktree`
// answers both tips; `remove_worktree` deletes both folders; a ticket the session was not started
// with is refused, naming those it was; a branch with no commit is refused; a token of no session,
// a browser's request, another Host (sent with `node:http`), a GET, another path, a body not JSON are
// refused before anything is read; a session that ended is unknown. The relay sends a call on with
// its run token, its body as it came and its transport's headers, never its `Authorization`, and
// answers as the control plane answered, a refusal too; a control plane that cannot be reached is
// `502`; a token of no session is `401` and nothing is sent; a session that stops aborts what was
// sent; a path under the relay's is not found.

const TOKEN = 'run-token-1';

let base: string;
let host: CodeHostOnDisk;
let sessions: RunningSessionsService;
let server: TicketToolsServer;
let stopping: AbortController;
// The calls the relay sent the control plane, and what the control plane answers them (D94).
let relayedCalls: RelayedCall[];
let controlPlaneAnswer: () => Promise<RelayAnswer>;
const LISTED = '{"jsonrpc":"2.0","id":1,"result":{"tools":[]}}';

// What a tool answered: its JSON, or its refusal's words.
interface ToolAnswer {
  isError: boolean;
  value: unknown;
}

// A session's MCP client, as Claude Code reaches the Runner's server: its run token in the headers.
const call = async (tool: string, ticket: string, token = TOKEN): Promise<ToolAnswer> => {
  const client = new Client({ name: 'session', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(server.toolsUrl()), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  try {
    const result = await client.callTool({ name: tool, arguments: { ticket } });
    const [content] = result.content as { type: string; text: string }[];
    const text = content?.text ?? '';
    return { isError: result.isError === true, value: result.isError ? text : JSON.parse(text) };
  } finally {
    await client.close();
  }
};

// A request as another caller sends it — a browser's, one to another host, a GET —, its status: with
// node:http, which sends the Host it is given (fetch sends its own).
const raw = ({
  method = 'POST',
  path,
  headers = {},
}: { method?: string; path?: string; headers?: Record<string, string> } = {}): Promise<number> => {
  const url = new URL(server.toolsUrl());
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: url.hostname,
        port: url.port,
        method,
        path: path ?? url.pathname,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${TOKEN}`,
          ...headers,
        },
      },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
  });
};

// A session's call to the workflow MCP server through the relay, as its MCP client sends it: what
// the Runner answers it, status and body.
const relayed = (headers: Record<string, string> = {}): Promise<RelayAnswer> => {
  const url = new URL(server.relayUrl());
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: url.hostname,
        port: url.port,
        method: 'POST',
        path: url.pathname,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'Mcp-Protocol-Version': '2025-06-18',
          Authorization: `Bearer ${TOKEN}`,
          ...headers,
        },
      },
      (response) => {
        let body = '';
        response.on('data', (chunk: Buffer) => (body += chunk.toString()));
        response.on('end', () =>
          resolve({
            status: response.statusCode ?? 0,
            contentType: response.headers['content-type'] ?? null,
            body,
          }),
        );
      },
    );
    req.on('error', reject);
    req.end('{"jsonrpc":"2.0","id":1,"method":"tools/list"}');
  });
};

beforeEach(async () => {
  relayedCalls = [];
  controlPlaneAnswer = () =>
    Promise.resolve({ status: 200, contentType: 'application/json', body: LISTED });
  base = await realpath(await mkdtemp(join(tmpdir(), 'atw-ticket-tools-')));
  host = codeHostOnDisk(base);
  sessions = new RunningSessionsService();
  stopping = new AbortController();
  sessions.hold(TOKEN, {
    runId: 'run-1',
    tenant: null,
    tickets: [host.placeOf('PAY-1', 'fix/PAY-1')],
    slotDir: null,
    stopping: stopping.signal,
  });
  server = new TicketToolsServer(
    sessions,
    new TicketToolsService(
      new TicketRepositoriesOnDisk(),
      new ClonesOnDisk(),
      new CloneTurnsService(),
      gitUtils(),
    ),
    new ToolsAccessUtils(),
    new ToolResultUtils(new ErrorUtils()),
    new ErrorUtils(),
    new BearerUtils(),
    {
      relay: (relayedCall: RelayedCall) => {
        relayedCalls.push(relayedCall);
        return controlPlaneAnswer();
      },
    } as unknown as ControlPlane,
    permissionsOver(machineConfirmationsOver(join(base, 'data'))).prompts,
  );
  await server.onApplicationBootstrap();
});

afterEach(async () => {
  await server.beforeApplicationShutdown();
  await rm(base, { recursive: true, force: true });
});

describe("The Runner's MCP server: a resolver's tickets' repositories through its tools (D24, D86)", () => {
  test('Given a session, when it opens the worktree of its ticket, then the Runner fetches the code host and makes it on its branch from the base branch as fetched now', async () => {
    host.push('develop', 'two');

    const opened = await call('open_worktree', 'PAY-1');

    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    expect(opened).toEqual({
      isError: false,
      value: {
        worktree: place.worktree,
        branch: 'fix/PAY-1',
        madeFrom: 'refs/remotes/origin/develop',
        fetchFailed: null,
      },
    });
    expect(git(['-C', place.worktree, 'log', '-1', '--format=%s']).trim()).toBe('two');
  });

  test('Given its worktree with a commit, when the session pushes its ticket, then the code host has its branch at that commit', async () => {
    await call('open_worktree', 'PAY-1');
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    writeFileSync(join(place.worktree, 'cart.txt'), 'fixed');
    git(['add', 'cart.txt'], place.worktree);
    git(['commit', '-q', '-m', 'PAY-1: Fix the cart'], place.worktree);
    const head = git(['-C', place.worktree, 'rev-parse', 'HEAD']).trim();

    const pushed = await call('push_branch', 'PAY-1');

    expect(pushed).toEqual({ isError: false, value: { branch: 'fix/PAY-1', commit: head } });
    expect(host.tipOf('fix/PAY-1')).toBe(head);
  });

  test('Given a branch the code host moved meanwhile, when the session pushes, then it is refused in words that say to sync first, and the code host keeps its commits', async () => {
    await call('open_worktree', 'PAY-1');
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    writeFileSync(join(place.worktree, 'cart.txt'), 'fixed');
    git(['commit', '-q', '-am', 'PAY-1: Fix the cart'], place.worktree);
    host.push('fix/PAY-1', 'a teammate');

    const pushed = await call('push_branch', 'PAY-1');

    expect(pushed.isError).toBe(true);
    expect(pushed.value).toMatch(/^fix\/PAY-1 was not pushed: .*call sync_worktree/);
    expect(git(['--git-dir', host.remote, 'log', '-1', '--format=%s', 'fix/PAY-1']).trim()).toBe(
      'a teammate',
    );
  });

  test('Given a branch the code host moved, when the session syncs its ticket, then it is told where the base branch and its branch are now', async () => {
    await call('open_worktree', 'PAY-1');
    host.push('fix/PAY-1', 'a teammate');

    const synced = await call('sync_worktree', 'PAY-1');

    expect(synced).toEqual({
      isError: false,
      value: {
        baseBranch: { name: 'develop', commit: host.tipOf('develop') },
        branch: { name: 'fix/PAY-1', commit: host.tipOf('fix/PAY-1') },
        fetchFailed: null,
      },
    });
  });

  test('Given its worktree, when the session removes it, then the worktree and its git data are gone', async () => {
    await call('open_worktree', 'PAY-1');
    const place = host.placeOf('PAY-1', 'fix/PAY-1');

    const removed = await call('remove_worktree', 'PAY-1');

    expect(removed).toEqual({ isError: false, value: { removed: place.worktree } });
    expect([existsSync(place.worktree), existsSync(place.gitData)]).toEqual([false, false]);
  });

  test('Given a ticket the session was not started with, when it asks for its worktree, then it is refused, naming those it was, and nothing is made', async () => {
    const opened = await call('open_worktree', 'PAY-2');

    expect(opened).toEqual({
      isError: true,
      value:
        'PAY-2 is not a ticket of this session (PAY-1): its repository opens in its next session',
    });
    expect(existsSync(join(host.slotDir, 'PAY-2'))).toBe(false);
  });

  test('Given a branch with no commit, when the session pushes it, then it is told to open, commit, then push', async () => {
    const pushed = await call('push_branch', 'PAY-1');

    expect(pushed).toEqual({
      isError: true,
      value: 'fix/PAY-1 has no commit in the repository of PAY-1: open it, commit, then push',
    });
  });

  test.each([
    [
      'a token of no session running here',
      () => raw({ headers: { Authorization: 'Bearer nope' } }),
      401,
    ],
    ['a request a browser sends', () => raw({ headers: { 'Sec-Fetch-Site': 'cross-site' } }), 403],
    [
      'another host, as DNS rebinding sends it',
      () => raw({ headers: { Host: 'evil.example:80' } }),
      403,
    ],
    ['a GET', () => raw({ method: 'GET' }), 404],
    ['another path', () => raw({ path: '/api/runs' }), 404],
    ['a body that is not JSON', () => raw({ headers: { 'Content-Type': 'text/plain' } }), 415],
  ])(
    'Given %s, when it reaches the server, then it is refused before anything is read',
    async (_, send, status) => {
      expect(await send()).toBe(status);
    },
  );

  test('Given a session that ended, when its token is used, then it is unknown', async () => {
    sessions.release(TOKEN);

    await expect(call('open_worktree', 'PAY-1')).rejects.toThrow();
  });
});

describe("The Runner's relay of the workflow MCP server (D94)", () => {
  test("Given a session's call, when it reaches the relay, then the control plane is sent its run token, its body as it came and its transport's headers — never its Authorization —, and the session gets the answer as it came", async () => {
    const answer = await relayed();

    expect(
      relayedCalls.map(({ runToken, body, headers }) => ({ runToken, body, headers })),
    ).toEqual([
      {
        runToken: TOKEN,
        body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}',
        headers: {
          accept: 'application/json, text/event-stream',
          'mcp-protocol-version': '2025-06-18',
        },
      },
    ]);
    expect(answer).toEqual({ status: 200, contentType: 'application/json', body: LISTED });
  });

  test('Given a refusal of the control plane, when the relay gets it, then the session gets it as it came', async () => {
    const refused =
      '{"jsonrpc":"2.0","error":{"code":-32000,"message":"Unknown or expired run token"},"id":null}';
    controlPlaneAnswer = () =>
      Promise.resolve({ status: 401, contentType: 'application/json', body: refused });

    expect(await relayed()).toMatchObject({ status: 401, body: refused });
  });

  test('Given a control plane that cannot be reached, when a session calls, then it is refused 502 in words that say to try again', async () => {
    controlPlaneAnswer = () => Promise.reject(new TypeError('fetch failed'));

    const answer = await relayed();

    expect(answer.status).toBe(502);
    expect(JSON.parse(answer.body)).toEqual({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'The control plane could not be reached: try again.' },
      id: null,
    });
  });

  test('Given a token of no session running here, when it reaches the relay, then it is refused 401 and nothing is sent to the control plane: the relay opens nothing a run token alone would not', async () => {
    const answer = await relayed({ Authorization: 'Bearer nope' });

    expect(answer.status).toBe(401);
    expect(relayedCalls).toEqual([]);
  });

  test('Given a session that stops while its call is relayed, when the call is aborted, then what the control plane is sent is aborted with it', async () => {
    let signal: AbortSignal | null = null;
    controlPlaneAnswer = () =>
      new Promise((_resolve, reject) => {
        signal = relayedCalls[0]?.signal ?? null;
        signal?.addEventListener('abort', () => reject(new Error('aborted')));
        stopping.abort();
      });

    const answer = await relayed();

    expect(signal).not.toBeNull();
    expect((signal as AbortSignal | null)?.aborted).toBe(true);
    expect(answer.status).toBe(502);
  });

  test('Given a path the server does not serve under the relay, when it is reached, then it is not found', async () => {
    expect(await raw({ path: `${RELAY_PATH}/other` })).toBe(404);
  });
});
