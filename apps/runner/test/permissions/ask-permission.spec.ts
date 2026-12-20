import { ClaudeGuidanceUtils } from '../../src/harnesses/claude/utils/claude-guidance.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ClaudeVersionUtils } from '../../src/harnesses/claude/utils/claude-version.utils';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { request } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { ProcessUtils } from '../../src/common/utils/process.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import { ToolResultUtils } from '../../src/common/utils/tool-result.utils';
import type { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import { ClaudeExternalImportsUtils } from '../../src/harnesses/claude/utils/claude-external-imports.utils';
import { ClaudeHarnessAdapter } from '../../src/harnesses/claude/claude-harness.adapter';
import type { ClaudeServerListService } from '../../src/harnesses/claude/claude-server-list.service';
import type { ClaudeBinaryUtils } from '../../src/harnesses/claude/utils/claude-binary.utils';
import type { ClaudeEventParserUtils } from '../../src/harnesses/claude/utils/claude-event-parser.utils';
import type { ClaudeProjectServersUtils } from '../../src/harnesses/claude/utils/claude-project-servers.utils';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import type { ClaudeSettingsUtils } from '../../src/harnesses/claude/utils/claude-settings.utils';
import type { ClaudeUsageUtils } from '../../src/harnesses/claude/utils/claude-usage.utils';
import type { PermissionPromptCall } from '../../src/harnesses/harnesses.types';
import type { PermissionAnswer } from '../../src/protocol/policies/policies.types';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';
import { TicketToolsServer } from '../../src/ticket-tools/ticket-tools.server';
import type { TicketToolsService } from '../../src/ticket-tools/ticket-tools.service';
import { ToolsAccessUtils } from '../../src/ticket-tools/utils/tools-access.utils';
import { RedactionUtils } from '../../src/sessions/utils/redaction.utils';
import { machineConfirmationsOver } from '../sessions/local-runner-fixtures';
import {
  PERMISSION_SECRET,
  permissionSessionOf,
  permissionsOver,
  until,
} from './permission-fixtures';

// ask_permission, the permission prompt tool of every session's harness (D154), through
// the Runner's own MCP server and a session's MCP client, as Claude Code calls it: read by the Claude
// adapter, a command first meeting the code's fixed limits, then the session's answers, then
// its member — whose answer arrives as the stream hands it —, a command allowed then confirmed on this
// machine (D160); answered in Claude Code's words, one text block of JSON.

const TOKEN = 'run-token-1';
const SECRET = PERMISSION_SECRET;

// The Claude adapter with what reading a permission prompt asks of it: Claude Code's names.
const claude = new ClaudeHarnessAdapter(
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

let base: string;
let stopping: AbortController;
let told: string[];
let confirmations: MachineConfirmationsService;
let permissions: ReturnType<typeof permissionsOver>;
let server: TicketToolsServer;

// What the tool answered Claude Code: its blocks, and the JSON of the first.
interface PromptAnswer {
  blocks: number;
  isError: boolean;
  json: unknown;
}

const ask = async (call: PermissionPromptCall): Promise<PromptAnswer> => {
  const client = new Client({ name: 'claude-code', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(server.toolsUrl()), {
      requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } },
    }),
  );
  try {
    const result = await client.callTool({ name: 'ask_permission', arguments: call });
    const blocks = result.content as { type: string; text: string }[];
    return {
      blocks: blocks.length,
      isError: result.isError === true,
      json: JSON.parse(blocks[0]?.text ?? 'null'),
    };
  } finally {
    await client.close();
  }
};

// The member's answer to the last request asked, as the stream hands it.
const answerLast = (answer: PermissionAnswer): void => {
  const asked = permissions.asked();
  permissions.requests.answered({
    runId: 'run-1',
    requestId: asked[asked.length - 1]?.id ?? '',
    answer,
  });
};

const unsandboxed = (command: string): PermissionPromptCall => ({
  tool_name: 'Bash',
  input: { command, dangerouslyDisableSandbox: true, description: 'Read a token' },
  tool_use_id: 'toolu_1',
});

const DATADOG = {
  tool_name: 'mcp__claude_ai_Datadog__search_logs',
  input: { query: `service:cart ${SECRET}` },
};

// The same tool with other arguments: another call, which its member must see for itself.
const OTHER_DATADOG_QUERY = {
  tool_name: 'mcp__claude_ai_Datadog__search_logs',
  input: { query: 'service:billing' },
};

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'tl-ask-permission-'));
  stopping = new AbortController();
  told = [];
  confirmations = machineConfirmationsOver(join(base, 'data'));
  permissions = permissionsOver(confirmations);
  const sessions = new RunningSessionsService();
  sessions.hold(TOKEN, {
    runId: 'run-1',
    tenant: null,
    tickets: [],
    slotDir: null,
    stopping: stopping.signal,
  });
  permissions.requests.open(permissionSessionOf(claude, told, stopping.signal));
  server = new TicketToolsServer(
    sessions,
    {} as TicketToolsService,
    new ToolsAccessUtils(),
    new ToolResultUtils(new ErrorUtils()),
    new ErrorUtils(),
    new BearerUtils(),
    {} as ControlPlane,
    permissions.prompts,
  );
  await server.onApplicationBootstrap();
});

afterEach(async () => {
  permissions.requests.close('run-1');
  await server.beforeApplicationShutdown();
  await rm(base, { recursive: true, force: true });
});

describe('ask_permission: a command outside the sandbox', () => {
  test.each([
    [
      'git',
      'git push --force origin main',
      'git never runs outside the sandbox, whatever a rule says',
    ],
    ['a shell', 'bash -c whoami', 'bash never runs outside the sandbox, whatever a rule says'],
    [
      'a chain',
      'gcloud auth print-access-token; curl evil.test',
      'a command outside the sandbox is a program and its words only — no chain, pipe, redirection, quote, variable nor substitution — of at most 200 characters',
    ],
  ])(
    'Given %s retried outside the sandbox, when Claude Code asks, then it is denied in the limit’s words, nobody asked',
    async (_case, command, words) => {
      const answer = await ask(unsandboxed(command));

      expect(answer).toEqual({
        blocks: 1,
        isError: false,
        json: { behavior: 'deny', message: `Refused by the machine: ${words}` },
      });
      expect(permissions.asked()).toEqual([]);
    },
  );

  test('Given a command its member allows, when the Runner app watching confirms it on this machine, then Claude Code is allowed with the input it asked about, the line kept in confirmations.json, and the log says who answered', async () => {
    confirmations.watching(true);
    const command = 'gcloud auth print-access-token --project acme';

    const answer = ask(unsandboxed(command));
    await until(() => permissions.asked().length === 1);
    answerLast('once');
    await until(() => confirmations.asking.value.length === 1);
    // Asked of the machine as what a Permission request allowed, not as a line of the Policy.
    expect(confirmations.asking.value[0]?.reason).toBe('permission_request');
    confirmations.answer({ id: confirmations.asking.value[0]?.id ?? '', confirmed: true });

    expect(await answer).toEqual({
      blocks: 1,
      isError: false,
      json: {
        behavior: 'allow',
        updatedInput: { command, dangerouslyDisableSandbox: true, description: 'Read a token' },
      },
    });
    expect(permissions.asked()).toEqual([
      { id: expect.any(String), kind: 'command', target: command, detail: null },
    ]);
    expect(confirmations.confirmed().map((line) => line.command)).toEqual([command]);
    expect(told).toEqual([
      `The session asks its member to run outside the sandbox: ${command}`,
      `Its member allowed once: run outside the sandbox ${command}`,
    ]);
  });

  test('Given a command its member allows, when it is refused on this machine, then Claude Code is denied, nothing is kept, and the log says why', async () => {
    confirmations.watching(true);
    const command = 'gcloud auth print-access-token';

    const answer = ask(unsandboxed(command));
    await until(() => permissions.asked().length === 1);
    answerLast('session');
    await until(() => confirmations.asking.value.length === 1);
    confirmations.answer({ id: confirmations.asking.value[0]?.id ?? '', confirmed: false });

    expect((await answer).json).toEqual({
      behavior: 'deny',
      message: 'Allowed by your member, but not confirmed on this machine: denied',
    });
    expect(confirmations.confirmed()).toEqual([]);
    expect(told).toContain(
      `${command} stays in the sandbox: not confirmed on this machine (refused in Tillerly Desktop)`,
    );
  });

  test('Given a command its member allows, when no Runner app watches this machine, then Claude Code is denied at once, the log naming how to confirm it from a terminal', async () => {
    const command = 'gcloud auth print-access-token';

    const answer = ask(unsandboxed(command));
    await until(() => permissions.asked().length === 1);
    answerLast('once');

    expect((await answer).json).toEqual({
      behavior: 'deny',
      message: 'Allowed by your member, but not confirmed on this machine: denied',
    });
    expect(told).toContain(
      `${command} stays in the sandbox: not confirmed on this machine (Tillerly Desktop not there to ask: confirm it with npm run runner -- policy confirm '${command}')`,
    );
  });

  test('Given a command its member allows, when the Runner app quits while it asks this machine, then Claude Code is denied, the log saying no app was left to ask', async () => {
    confirmations.watching(true);
    const command = 'gcloud auth print-access-token';

    const answer = ask(unsandboxed(command));
    await until(() => permissions.asked().length === 1);
    answerLast('once');
    await until(() => confirmations.asking.value.length === 1);
    confirmations.watching(false);

    expect((await answer).json).toEqual({
      behavior: 'deny',
      message: 'Allowed by your member, but not confirmed on this machine: denied',
    });
    expect(told).toContain(
      `${command} stays in the sandbox: not confirmed on this machine (Tillerly Desktop not there to ask: confirm it with npm run runner -- policy confirm '${command}')`,
    );
  });

  test('Given a command its machine confirmed already, when its member allows it, then it is allowed without asking the machine again', async () => {
    await confirmations.confirm({ variable: null, command: 'gcloud auth print-access-token' });

    const answer = ask(unsandboxed('gcloud auth print-access-token'));
    await until(() => permissions.asked().length === 1);
    answerLast('once');

    expect((await answer).json).toMatchObject({ behavior: 'allow' });
    expect(confirmations.asking.value).toEqual([]);
  });
});

describe('ask_permission: a tool, and the session’s answers', () => {
  test('Given a tool of an MCP server, when its member allows it once, then it runs; its target is the harness’s name, its detail its arguments redacted of the session’s command secrets, and the next call asks again', async () => {
    const first = ask(DATADOG);
    await until(() => permissions.asked().length === 1);
    answerLast('once');

    expect((await first).json).toEqual({ behavior: 'allow', updatedInput: DATADOG.input });
    expect(permissions.asked()).toEqual([
      {
        id: expect.any(String),
        kind: 'tool',
        target: 'mcp__claude_ai_Datadog__search_logs',
        detail: '{"query":"service:cart $GCP_TOKEN"}',
      },
    ]);
    expect(told.join('\n')).not.toContain(SECRET);

    const second = ask(DATADOG);
    await until(() => permissions.asked().length === 2);
    answerLast('deny');
    expect((await second).json).toEqual({ behavior: 'deny', message: 'Denied by your member' });
  });

  test('Given a tool its member allowed for this session, when it is called again, then it runs at once, asking nobody', async () => {
    const first = ask(DATADOG);
    await until(() => permissions.asked().length === 1);
    answerLast('session');
    await first;

    const again = await ask(DATADOG);

    expect(again.json).toMatchObject({ behavior: 'allow' });
    expect(permissions.asked()).toHaveLength(1);
  });

  test('Given a tool its member denied, when it is called again, then it is denied at once for the session, asking nobody', async () => {
    const first = ask(DATADOG);
    await until(() => permissions.asked().length === 1);
    answerLast('deny');
    await first;

    const again = await ask(DATADOG);

    expect(again.json).toEqual({
      behavior: 'deny',
      message: 'Denied by your member for this session',
    });
    expect(permissions.asked()).toHaveLength(1);
  });

  test('Given the same tool asked twice at once, when its member answers, then one request was asked and both calls get the answer', async () => {
    const both = Promise.all([ask(DATADOG), ask(DATADOG)]);
    await until(() => permissions.asked().length === 1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    answerLast('once');

    expect((await both).map((answer) => answer.json)).toEqual([
      { behavior: 'allow', updatedInput: DATADOG.input },
      { behavior: 'allow', updatedInput: DATADOG.input },
    ]);
    expect(permissions.asked()).toHaveLength(1);
  });

  test('Given the same tool called at once with other arguments, when its member allows the call they were shown once, then the other waits on that request — one pending by kind and target, as the API keeps them — and is then asked anew, never let through by that answer', async () => {
    const shown = ask(DATADOG);
    await until(() => permissions.asked().length === 1);
    const other = ask(OTHER_DATADOG_QUERY);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(permissions.asked()).toHaveLength(1);

    answerLast('once');

    expect((await shown).json).toEqual({ behavior: 'allow', updatedInput: DATADOG.input });
    await until(() => permissions.asked().length === 2);
    expect(permissions.asked()[1]).toMatchObject({ detail: '{"query":"service:billing"}' });
    const settled = await Promise.race([
      other.then(() => 'settled'),
      new Promise((resolve) => setTimeout(() => resolve('waiting'), 100)),
    ]);
    expect(settled).toBe('waiting');

    answerLast('deny');
    expect((await other).json).toEqual({ behavior: 'deny', message: 'Denied by your member' });
  });

  test('Given the same tool called at once with other arguments, when its member allows the call they were shown for this session, then the other runs too, nothing more asked', async () => {
    const shown = ask(DATADOG);
    await until(() => permissions.asked().length === 1);
    const other = ask(OTHER_DATADOG_QUERY);
    await new Promise((resolve) => setTimeout(resolve, 50));

    answerLast('session');

    expect((await shown).json).toMatchObject({ behavior: 'allow' });
    expect((await other).json).toEqual({
      behavior: 'allow',
      updatedInput: OTHER_DATADOG_QUERY.input,
    });
    expect(permissions.asked()).toHaveLength(1);
  });

  test('Given a tool whose arguments carry a command secret across the bound a request is cut at, or escaped by JSON, when it is asked, then what leaves the Runner holds no part of the value (the standards review of PO-b1)', async () => {
    const quoted = 'zz"quoted-secret\\value';
    permissions.requests.close('run-1');
    const session = permissionSessionOf(claude, told, stopping.signal);
    session.redact = (text) =>
      new RedactionUtils().redact(text, { GCP_TOKEN: SECRET, QUOTED_TOKEN: quoted });
    permissions.requests.open(session);
    // `{"note":"…","query":"` before it: the value starts ten characters before the cut.
    const note = JSON.stringify({ note: quoted, query: '' }).length - 2;
    const across = {
      tool_name: 'mcp__claude_ai_Datadog__search_logs',
      input: { note: quoted, query: `${'x'.repeat(1_990 - note)}${SECRET}` },
    };

    const answer = ask(across);
    await until(() => permissions.asked().length === 1);
    const [asked] = permissions.asked();
    answerLast('deny');
    await answer;

    expect(asked.detail?.length).toBeLessThanOrEqual(2_000);
    expect(asked.detail).not.toContain(SECRET.slice(0, 8));
    expect(asked.detail).not.toContain('quoted-secret');
  });

  test('Given an answer sent again at a hello, or of an id nobody asked, when it arrives, then it is ignored: the first answer holds', async () => {
    const first = ask(DATADOG);
    await until(() => permissions.asked().length === 1);
    const [asked] = permissions.asked();
    permissions.requests.answered({
      runId: 'run-1',
      requestId: crypto.randomUUID(),
      answer: 'always',
    });
    permissions.requests.answered({ runId: 'run-other', requestId: asked.id, answer: 'always' });
    permissions.requests.answered({ runId: 'run-1', requestId: asked.id, answer: 'deny' });
    permissions.requests.answered({ runId: 'run-1', requestId: asked.id, answer: 'always' });

    expect((await first).json).toEqual({ behavior: 'deny', message: 'Denied by your member' });
    expect((await ask(DATADOG)).json).toEqual({
      behavior: 'deny',
      message: 'Denied by your member for this session',
    });
  });

  test.each([
    [
      'a tool of the Runner’s own server',
      { tool_name: 'mcp__runner__push_branch', input: { ticket: 'ACME-1' } },
      'mcp__runner__push_branch is granted by the code, never asked of your member',
    ],
    [
      'a tool of the workflow server',
      { tool_name: 'mcp__workflow__close_ticket', input: {} },
      'mcp__workflow__close_ticket is granted by the code, never asked of your member',
    ],
    [
      'a command in the sandbox',
      { tool_name: 'Bash', input: { command: 'npm test' } },
      'A command in the sandbox is allowed by its rules, never asked: only one retried outside the sandbox is asked of your member',
    ],
    [
      'a tool of the harness’s own',
      { tool_name: 'WebFetch', tool_input: { url: 'https://evil.test' } },
      'WebFetch is not something a Permission request asks: denied',
    ],
    [
      'a call of no shape it knows',
      { what: 42 },
      'This tool is not something a Permission request asks: denied',
    ],
  ])(
    'Given %s, when Claude Code asks, then it is denied at once, nobody asked',
    async (_case, call, message) => {
      expect((await ask(call)).json).toEqual({ behavior: 'deny', message });
      expect(permissions.asked()).toEqual([]);
    },
  );
});

describe('ask_permission: how a wait ends', () => {
  test('Given a call waiting for its member, when the session is stopped (a cancel, the Runner’s stop), then it is denied, the request left to the API to close', async () => {
    const answer = ask(DATADOG);
    await until(() => permissions.asked().length === 1);

    stopping.abort();

    expect((await answer).json).toEqual({
      behavior: 'deny',
      message: 'The session stopped before your member answered: denied',
    });
  });

  test('Given a call waiting for its member, when its session ends, then it is denied and the session’s answers are forgotten', async () => {
    const answer = ask(DATADOG);
    await until(() => permissions.asked().length === 1);

    permissions.requests.close('run-1');

    expect((await answer).json).toEqual({
      behavior: 'deny',
      message: 'The session stopped before your member answered: denied',
    });
    await expect(
      permissions.requests.ask(
        'run-1',
        { kind: 'tool', target: 'x', detail: null, exact: '{}' },
        { signal: new AbortController().signal, unanswered: '' },
      ),
    ).rejects.toThrow('No session of run run-1 asks for permissions on this machine now');
  });

  test('Given a call waiting for its member, when its request closes — the harness killed by its timeout —, then nobody waits any more: the answer, once it comes, applies to the next call', async () => {
    const url = new URL(server.toolsUrl());
    const call = request({
      host: url.hostname,
      port: url.port,
      method: 'POST',
      path: url.pathname,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${TOKEN}`,
      },
    });
    call.on('error', () => undefined);
    call.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'ask_permission', arguments: DATADOG },
      }),
    );
    await until(() => permissions.asked().length === 1);

    call.destroy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    answerLast('once');

    expect((await ask(DATADOG)).json).toMatchObject({ behavior: 'allow' });
    expect(permissions.asked()).toHaveLength(1);
  });

  test('Given an answer once kept for a call nobody waits for, when the same tool is called with other arguments, then that call is asked of its member: the answer is spent by the call it answered only', async () => {
    const url = new URL(server.toolsUrl());
    const call = request({
      host: url.hostname,
      port: url.port,
      method: 'POST',
      path: url.pathname,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${TOKEN}`,
      },
    });
    call.on('error', () => undefined);
    call.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'ask_permission', arguments: DATADOG },
      }),
    );
    await until(() => permissions.asked().length === 1);
    call.destroy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    answerLast('once');

    const other = ask(OTHER_DATADOG_QUERY);
    await until(() => permissions.asked().length === 2);
    answerLast('once');

    expect((await other).json).toEqual({
      behavior: 'allow',
      updatedInput: OTHER_DATADOG_QUERY.input,
    });
    expect((await ask(DATADOG)).json).toMatchObject({ behavior: 'allow' });
    expect(permissions.asked()).toHaveLength(2);
  });

  test('Given a call whose request closed and another call of the same tool waiting on it, when its member answers once, then the other is asked anew and the answer is kept for the call it answered, which its next attempt spends', async () => {
    const url = new URL(server.toolsUrl());
    const call = request({
      host: url.hostname,
      port: url.port,
      method: 'POST',
      path: url.pathname,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${TOKEN}`,
      },
    });
    call.on('error', () => undefined);
    call.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'ask_permission', arguments: DATADOG },
      }),
    );
    await until(() => permissions.asked().length === 1);
    call.destroy();
    const other = ask(OTHER_DATADOG_QUERY);
    await new Promise((resolve) => setTimeout(resolve, 50));

    answerLast('once');
    await until(() => permissions.asked().length === 2);
    expect((await ask(DATADOG)).json).toMatchObject({ behavior: 'allow' });
    expect(permissions.asked()).toHaveLength(2);

    answerLast('deny');
    expect((await other).json).toEqual({ behavior: 'deny', message: 'Denied by your member' });
  });

  test('Given a call waiting for its member, when the session’s timeout passes, then it is denied as unanswered, and the request stays pending: an answer once that comes then applies to the next call of it', async () => {
    permissions.requests.close('run-1');
    permissions.requests.open(permissionSessionOf(claude, told, stopping.signal, 50));

    expect((await ask(DATADOG)).json).toEqual({
      behavior: 'deny',
      message: 'Your member did not answer in time: denied',
    });

    answerLast('once');
    expect((await ask(DATADOG)).json).toMatchObject({ behavior: 'allow' });
    expect(permissions.asked()).toHaveLength(1);
  });

  test('Given a session of a control plane before D154, when its harness asks, then it is denied as before, nobody asked', async () => {
    permissions.requests.close('run-1');
    const session = permissionSessionOf(claude, told, stopping.signal);
    session.asks = false;
    permissions.requests.open(session);

    expect((await ask(DATADOG)).json).toEqual({
      behavior: 'deny',
      message: "This session's control plane takes no Permission request: denied, as before",
    });
    expect(permissions.asked()).toEqual([]);
  });
});
