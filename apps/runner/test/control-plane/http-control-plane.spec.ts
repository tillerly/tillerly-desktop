import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { RUNNER_REQUEST_TIMEOUT_MS } from '../../src/control-plane/control-plane.constants';
import { HttpControlPlane } from '../../src/control-plane/http/http-control-plane.adapter';
import type { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { SseParserUtils } from '../../src/control-plane/utils/sse-parser.utils';
import { ControlPlaneBodyUtils } from '../../src/control-plane/utils/control-plane-body.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { RunnerHelloBody } from '../../src/protocol/runs/remote-runner/remote-runner.types';

// HttpControlPlane, the Runner's edge to the API over HTTP: what each answer to a report means to
// the outbox — a rate limit sent again, never dropped —, a session's call relayed to the workflow
// MCP server with both tokens (D94), a pairing's requests timed as any other, the stream of events held open until the Runner reads it, and a report's texts sent without a null character, which the API refuses.

// The Runner paired with the API at <url>, as its credentials say.
const pairedPlane = (): HttpControlPlane =>
  new HttpControlPlane(
    {
      read: () => ({ url: 'https://tillerly.acme.example', token: 'a'.repeat(43) }),
      path: '/nowhere/credentials.json',
    } as unknown as RunnerCredentialsUtils,
    new BearerUtils(),
    new SseParserUtils(),
    new ControlPlaneBodyUtils(new JsonUtils()),
  );

// The Runner paired with an API whose every answer to a report is the status the test gives.
const answering = (status: number) => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status })));
  return pairedPlane();
};

// The Runner paired with an API that answers the status given with the body given, the body of each
// request it was sent kept.
const recording = (status: number, answer: string | null) => {
  const sent: string[] = [];
  vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
    sent.push(String(init.body));
    return Promise.resolve(new Response(answer, { status }));
  });
  return { controlPlane: pairedPlane(), sent };
};

// A hello of a Runner with nothing to say.
const HELLO: RunnerHelloBody = {
  harnesses: [],
  runs: [],
  protocolVersion: 1,
  version: null,
  capabilities: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("HttpControlPlane.report: what the API's answer to a report means to the outbox", () => {
  test.each([
    [200, 'delivered'],
    [204, 'delivered'],
    [404, 'unknown_run'],
    [400, 'rejected'],
    [429, 'failed'],
    [500, 'failed'],
  ] as const)(
    'Given the API answers %i, when a report is sent, then it is %s',
    async (status, outcome) => {
      await expect(answering(status).report('run-1', 'result', {})).resolves.toBe(outcome);
    },
  );

  test("Given the API refuses a report for too many requests from this address (D97), when the outbox reads the answer, then the report is sent again, never dropped: a run's result survives a rate limit", async () => {
    await expect(answering(429).report('run-1', 'result', {})).resolves.not.toBe('rejected');
  });
});

describe('HttpControlPlane: what a report sends, and what a refusal says', () => {
  test('Given a log line holding a null character, which the API refuses in any text, when it is reported, then it arrives without it, the rest of the line as it was', async () => {
    const { controlPlane, sent } = recording(204, null);

    await controlPlane.report('run-1', 'logs', {
      lines: [{ seq: 1, kind: 'text', message: 'built\u0000 in 2s' }],
    });

    expect(sent).toEqual(['{"lines":[{"seq":1,"kind":"text","message":"built in 2s"}]}']);
  });

  test('Given a refusal of the API, when the hello is refused, then it says its code; a page that is no refusal of the API says none', async () => {
    await expect(
      recording(409, '{"code":"RUNNER_ALREADY_CONNECTED","message":"Another"}').controlPlane.hello(
        HELLO,
      ),
    ).rejects.toMatchObject({ refusalCode: 'RUNNER_ALREADY_CONNECTED' });
    await expect(
      recording(502, '<html>Bad gateway</html>').controlPlane.hello(HELLO),
    ).rejects.toMatchObject({ refusalCode: null });
  });
});

describe("HttpControlPlane.relay: a session's call to the workflow MCP server (D94)", () => {
  test("Given a session's call, when it is relayed, then it reaches <url>/mcp with this Runner's token as its Authorization and the run's in its own header, and its answer comes back as it came", async () => {
    const sent: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      sent.push({ url, init });
      return Promise.resolve(
        new Response('{"jsonrpc":"2.0","id":1,"result":{}}', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });
    const runnerToken = 'a'.repeat(43);
    const controlPlane = new HttpControlPlane(
      {
        read: () => ({ url: 'https://tillerly.acme.example', token: runnerToken }),
        path: '/nowhere/credentials.json',
      } as unknown as RunnerCredentialsUtils,
      new BearerUtils(),
      new SseParserUtils(),
      new ControlPlaneBodyUtils(new JsonUtils()),
    );

    const answer = await controlPlane.relay({
      runToken: 'run-token',
      body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}',
      headers: { accept: 'application/json, text/event-stream' },
      signal: new AbortController().signal,
    });

    expect(sent.map(({ url, init }) => ({ url, headers: init.headers, body: init.body }))).toEqual([
      {
        url: 'https://tillerly.acme.example/mcp',
        headers: {
          accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${runnerToken}`,
          'x-run-token': 'run-token',
          'Content-Type': 'application/json',
        },
        body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}',
      },
    ]);
    expect(answer).toEqual({
      status: 200,
      contentType: 'application/json',
      body: '{"jsonrpc":"2.0","id":1,"result":{}}',
    });
  });
});

describe('HttpControlPlane: the two requests of a pairing (D75)', () => {
  test('Given an API that takes the request and never answers, when a pairing is asked or claimed, then it fails after RUNNER_REQUEST_TIMEOUT_MS, as every other request does, and the Runner can ask again', async () => {
    const timeouts: number[] = [];
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      timeouts.push(ms);
      return AbortSignal.abort(new DOMException('The operation timed out', 'TimeoutError'));
    });
    // As fetch does: it settles only by its signal.
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      init.signal?.aborted === true
        ? Promise.reject(init.signal.reason as Error)
        : new Promise<Response>(() => undefined),
    );
    const controlPlane = new HttpControlPlane(
      { read: () => null, path: '/nowhere' } as unknown as RunnerCredentialsUtils,
      new BearerUtils(),
      new SseParserUtils(),
      new ControlPlaneBodyUtils(new JsonUtils()),
    );
    const url = 'https://tillerly.acme.example';

    await expect(controlPlane.requestPairing(url, { name: 'bea-mac' })).rejects.toThrow(
      'timed out',
    );
    await expect(controlPlane.claimPairing(url, { secret: 'a'.repeat(43) })).rejects.toThrow(
      'timed out',
    );
    expect(timeouts).toEqual([RUNNER_REQUEST_TIMEOUT_MS, RUNNER_REQUEST_TIMEOUT_MS]);
  });
});

// The garbage collector, which Vitest's workers are not given: asked of the JavaScript engine once, for the stream's test.
const collectGarbage = (): (() => void) => {
  setFlagsFromString('--expose-gc');
  return runInNewContext('gc') as () => void;
};

describe('HttpControlPlane.events: the stream of the API, held until the Runner reads it', () => {
  test('Given the stream opened, when the garbage is collected while the Runner checks its harnesses before its hello, then the stream stays open, and its first event is read', async () => {
    let closed = false;
    const server = createServer((request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      response.write('event: keep-alive\ndata: {}\n\n');
      request.on('close', () => {
        closed = true;
      });
    });
    await new Promise<void>((listening) => server.listen(0, '127.0.0.1', listening));
    const { port } = server.address() as AddressInfo;
    const controlPlane = new HttpControlPlane(
      {
        read: () => ({ url: `http://127.0.0.1:${port}`, token: 'a'.repeat(43) }),
        path: '/nowhere/credentials.json',
      } as unknown as RunnerCredentialsUtils,
      new BearerUtils(),
      new SseParserUtils(),
      new ControlPlaneBodyUtils(new JsonUtils()),
    );
    const abort = new AbortController();
    const gc = collectGarbage();

    try {
      const events = await controlPlane.events(abort.signal);
      for (let round = 0; round < 10; round += 1) {
        gc();
        await new Promise((pause) => setTimeout(pause, 50));
      }

      expect(closed).toBe(false);
      const first = await events[Symbol.asyncIterator]().next();
      expect(first.done).toBe(false);
    } finally {
      abort.abort();
      server.closeAllConnections();
      server.close();
    }
  });
});
