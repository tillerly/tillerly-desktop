import type { PairedRunnerRef } from '../../src/runners/runners.interface';
import 'reflect-metadata';
import { Controller, Get, Module, Post, UseGuards, type INestApplication } from '@nestjs/common';
import { APP_FILTER, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createServer, request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { setUpEdge } from '../../src/common/edge';
import { TRUSTED_PROXY } from '../../src/common/common.constants';
import { DomainExceptionFilter } from '../../src/common/filters/domain-exception.filter';
import { APP_CONFIG } from '../../src/config/app-config';
import { RATE_LIMIT_DEFAULTS } from '../../src/config/config.constants';
import type { AppConfig, RateLimits } from '../../src/config/config.interface';
import { McpController } from '../../src/mcp/mcp.controller';
import { WorkflowMcpService } from '../../src/mcp/workflow-mcp.service';
import { SignedInByToken } from '../../src/members/signed-in-by-token.decorator';
import { AuthFailuresService } from '../../src/rate-limit/auth-failures.service';
import { RateLimitModule } from '../../src/rate-limit/rate-limit.module';
import { FailureWindowUtils } from '../../src/rate-limit/utils/failure-window.utils';
import { ClientAddressUtils } from '../../src/rate-limit/utils/client-address.utils';
import { RunTokensService } from '../../src/runs/dispatch/run-tokens.service';
import { RUN_TOKEN_HEADER } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { RunnerPairingController } from '../../src/runners/runner-pairing.controller';
import { RunnerTokenGuard } from '../../src/runners/runner-token.guard';
import { RunnerNotPaired } from '../../src/runners/runners.errors';
import { RunnersService } from '../../src/runners/runners.service';
import { TEST_EDGE_CONFIG, TEST_PLATFORM_TOKEN } from '../common/test-config';
import { SecretTokenUtils } from '../../src/common/utils/secret-token.utils';
import { PlatformTokenGuard } from '../../src/platform/platform-token.guard';
import { PlatformTokenUtils } from '../../src/platform/utils/platform-token.utils';

// The API's edge as main.ts sets it up, over HTTP behind a proxy on this machine (D93): the Host
// the local access policy admits, the rate limits of every route, of the pairing and of an
// address's rejected tokens (D97), the platform API with its token (D114), the workflow MCP server
// reached only through the Runner of the run (D94), and the proxy the edge trusts.

// Vitest compiles without decorator metadata: the constructors Nest builds here are told their tokens.
Reflect.defineMetadata('design:paramtypes', [RunnersService], RunnerPairingController);
Reflect.defineMetadata(
  'design:paramtypes',
  [RunnersService, BearerUtils, AuthFailuresService, ClientAddressUtils],
  RunnerTokenGuard,
);
Reflect.defineMetadata(
  'design:paramtypes',
  [RunTokensService, WorkflowMcpService, ErrorUtils, AuthFailuresService, ClientAddressUtils],
  McpController,
);
Reflect.defineMetadata('design:paramtypes', [Object, FailureWindowUtils], AuthFailuresService);
Reflect.defineMetadata(
  'design:paramtypes',
  [Object, PlatformTokenUtils, BearerUtils, AuthFailuresService, ClientAddressUtils],
  PlatformTokenGuard,
);
Reflect.defineMetadata('design:paramtypes', [SecretTokenUtils], PlatformTokenUtils);

// The tokens of the two Runners paired here, a member's and a colleague's, and of the one run going,
// the member's; any other matches nothing.
const RUNNER_TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';
const COLLEAGUE_RUNNER_TOKEN = 'Wd0Ef5Gh2Ij7Kl3Mn9Ok3Jq7xY2pLm9Qa1Zt8Vb4Nc6';
const RUN_TOKEN = 'r7Hd2kLp9Qx4Mn8Vb1Zt6Wc3Ya5Ef0Gj2Ik7Lm3No9P';
// The people whose Runners they are (D175).
const OWNER = 'user-1';
const COLLEAGUE = 'user-2';
const RUNNERS: Record<string, string> = {
  [RUNNER_TOKEN]: OWNER,
  [COLLEAGUE_RUNNER_TOKEN]: COLLEAGUE,
};
const PUBLIC_HOST = 'tillerly.acme.example';

// A route of the dashboard's, and one of a Runner's: each answers who reached it.
@Controller('probe')
@SignedInByToken()
class ProbeController {
  @Get()
  read(): { reached: true } {
    return { reached: true };
  }
}

@Controller('runner/probe')
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
class RunnerProbeController {
  @Get()
  read(): { reached: true } {
    return { reached: true };
  }
}

// A route of the platform API's (D114): a super admin's, with the platform's token.
@Controller('platform/probe')
@SignedInByToken()
@UseGuards(PlatformTokenGuard)
class PlatformProbeController {
  @Get()
  read(): { reached: true } {
    return { reached: true };
  }

  @Post()
  write(): { reached: true } {
    return { reached: true };
  }
}

interface Answer {
  status: number;
  body: { code?: string; message?: string; error?: { message: string } };
  // The answer as it was sent: what a page of Express's own would show, were it not JSON.
  text: string;
  headers: IncomingHttpHeaders;
}

// What one request sends: from whom (`client`, forwarded by the proxy), or from the server itself
// (`local`); its headers, and a body as JSON (`body`) or as bytes the client wrote (`raw`).
interface Sending {
  client?: string;
  headers?: Record<string, string>;
  body?: object;
  raw?: string;
  local?: boolean;
}

let app: INestApplication | null;
let port: number;

// The API as main.ts sets it up (setUpEdge), behind a proxy on this machine at PUBLIC_HOST, with the
// rate limits given (RateLimitModule, as AppModule imports it), the pairing, a Runner's route, the
// workflow MCP server and a route of the dashboard's. `proxied: false` is the API without a public URL,
// which trusts no X-Forwarded-For.
const startApi = async (
  limits: Partial<RateLimits>,
  { proxied = true }: { proxied?: boolean } = {},
): Promise<void> => {
  const config = {
    ...TEST_EDGE_CONFIG,
    dashboardUrl: proxied ? `https://${PUBLIC_HOST}` : TEST_EDGE_CONFIG.dashboardUrl,
    dashboardOrigins: proxied ? [`https://${PUBLIC_HOST}`] : TEST_EDGE_CONFIG.dashboardOrigins,
    publicHosts: proxied ? [PUBLIC_HOST] : TEST_EDGE_CONFIG.publicHosts,
    rateLimits: { ...RATE_LIMIT_DEFAULTS, ...limits },
    trustProxy: proxied ? TRUSTED_PROXY : false,
  } satisfies Partial<AppConfig>;
  const runners = {
    requestPairing: () =>
      Promise.resolve({ code: 'ABCD-EFGH', secret: 's', approveUrl: 'https://x/settings/runner' }),
    authenticate: (token: string) =>
      RUNNERS[token]
        ? Promise.resolve({ runnerId: token, userId: RUNNERS[token], name: 'laptop' })
        : Promise.reject(new RunnerNotPaired()),
  };

  // What AppModule's global ConfigModule gives RateLimitModule.
  @Module({
    providers: [{ provide: APP_CONFIG, useValue: config }],
    exports: [APP_CONFIG],
  })
  class TestConfigModule {}

  @Module({
    imports: [{ module: TestConfigModule, global: true }, RateLimitModule],
    controllers: [
      ProbeController,
      RunnerProbeController,
      PlatformProbeController,
      RunnerPairingController,
      McpController,
    ],
    providers: [
      { provide: RunnersService, useValue: runners },
      {
        provide: RunTokensService,
        // The run's token, from its owner's Runner only (D94).
        useValue: {
          resolve: (token: string, runner: PairedRunnerRef) =>
            token === RUN_TOKEN && runner.userId === OWNER ? { runId: 'run-1' } : null,
        },
      },
      {
        provide: WorkflowMcpService,
        useValue: { createServer: () => new McpServer({ name: 'probe', version: '0' }) },
      },
      ErrorUtils,
      BearerUtils,
      RunnerTokenGuard,
      SecretTokenUtils,
      PlatformTokenUtils,
      PlatformTokenGuard,
      { provide: APP_FILTER, useValue: new DomainExceptionFilter(new ErrorUtils()) },
    ],
  })
  class EdgeModule {}

  const nest = await NestFactory.create<NestExpressApplication>(EdgeModule, {
    bodyParser: false,
    forceCloseConnections: true,
    logger: false,
    abortOnError: false,
  });
  // The port is known before the edge is set up: the platform API answers at the API's own port only
  // (D114).
  port = await freePort();
  setUpEdge(nest, { ...config, port });
  await nest.listen(port, '127.0.0.1');
  app = nest;
};

// A port of this machine nobody listens on, for the API to listen on next.
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port: free } = probe.address() as AddressInfo;
      probe.close(() => resolve(free));
    });
  });

// What the proxy adds to a request it forwards: the browser's Host, the client's address in
// X-Forwarded-For. A request sent on the server itself has neither: the API's own Host (D114).
const forwardedFrom = (client: string): Record<string, string> => ({
  host: PUBLIC_HOST,
  'x-forwarded-for': client,
  'x-forwarded-proto': 'https',
});

// The bytes a request carries: the raw text given, the JSON body, or none.
const payloadOf = ({ body, raw }: Sending): string | undefined =>
  raw ?? (body ? JSON.stringify(body) : undefined);

// The headers of a request, a dictionary joined in order, the later winning: who it comes from, its
// content type when it carries a body, then the headers given.
const headersOf = (
  { client = '203.0.113.7', headers = {}, local = false }: Sending,
  payload?: string,
) =>
  Object.fromEntries(
    Object.entries(local ? { host: `127.0.0.1:${port}` } : forwardedFrom(client)).concat(
      Object.entries(payload === undefined ? {} : { 'content-type': 'application/json' }),
      Object.entries(headers),
    ),
  );

// An answer's body as the tests read it: its JSON, or nothing when it is not JSON (`text` keeps it).
const bodyOf = (text: string, contentType = ''): Answer['body'] =>
  contentType.startsWith('application/json') ? JSON.parse(text) : {};

// A request as the proxy forwards it, from 127.0.0.1, or as curl sends it on the server (`local`).
const send = (method: string, path: string, sending: Sending = {}): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const payload = payloadOf(sending);
    const sent = httpRequest(
      { host: '127.0.0.1', port, method, path, headers: headersOf(sending, payload) },
      (res) => {
        let text = '';
        res.on('data', (chunk: Buffer) => (text += chunk.toString()));
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            body: bodyOf(text, res.headers['content-type']),
            text,
            headers: res.headers,
          }),
        );
      },
    );
    sent.on('error', reject);
    sent.end(payload);
  });

const times = async (count: number, ask: () => Promise<Answer>): Promise<Answer[]> => {
  const answers: Answer[] = [];
  for (let i = 0; i < count; i += 1) answers.push(await ask());
  return answers;
};

const pairing = (client?: string) =>
  send('POST', '/api/runner/pairings', { client, body: { name: 'bea-laptop' } });
const asRunner = (token: string, client?: string) =>
  send('GET', '/api/runner/probe', { client, headers: { authorization: `Bearer ${token}` } });
// A session's call as its Runner relays it (D94): the Runner's token, and the run's in its header.
const relayed = (headers: Record<string, string>, client?: string) =>
  send('POST', '/mcp', {
    client,
    headers: { accept: 'application/json, text/event-stream', ...headers },
    body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
  });
// A super admin's call, from curl on the server: no Origin, the token given (D114).
const asSuperAdmin = (token: string, method = 'GET') =>
  send(method, '/api/platform/probe', {
    local: true,
    headers: { authorization: `Bearer ${token}` },
    body: method === 'POST' ? {} : undefined,
  });
const asAgent = (client?: string, runToken = 'not-a-run-token', runnerToken = RUNNER_TOKEN) =>
  relayed({ authorization: `Bearer ${runnerToken}`, [RUN_TOKEN_HEADER]: runToken }, client);

beforeEach(() => {
  app = null;
});

afterEach(async () => {
  await app?.close();
});

describe('The edge behind a proxy (D93)', () => {
  test("Given a read of the dashboard forwarded with the public URL's Host, when it arrives, then it is answered", async () => {
    await startApi({});

    expect((await send('GET', '/api/probe')).status).toBe(200);
  });

  test('Given a request with another Host, when it arrives, then the local access policy refuses it', async () => {
    await startApi({});

    expect((await send('GET', '/api/probe', { headers: { host: 'evil.example' } })).body.code).toBe(
      'HOST_NOT_ALLOWED',
    );
  });
});

describe('The rate limit of every route (D97)', () => {
  test('Given an address past TILLERLY_RATE_LIMIT_PER_MINUTE, when it asks again, then it is refused 429, and another address forwarded by the proxy is not', async () => {
    await startApi({ perMinute: 3 });

    const answers = await times(4, () => send('GET', '/api/probe'));

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 429]);
    expect(answers[3]?.body.code).toBe('TOO_MANY_REQUESTS');
    // the standard header every client reads, the throttler's named one beside it
    expect(Number(answers[3]?.headers['retry-after'])).toBeGreaterThan(0);
    expect(answers[3]?.headers['retry-after-requests']).toBe(answers[3]?.headers['retry-after']);
    expect((await send('GET', '/api/probe', { client: '198.51.100.2' })).status).toBe(200);
  });
});

describe('The rate limit of the pairing, reached without a token (D97)', () => {
  test('Given an address past TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE, when it asks to be paired again, then it is refused 429', async () => {
    await startApi({ pairingPerMinute: 2 });

    const answers = await times(3, () => pairing());

    expect(answers.map(({ status }) => status)).toEqual([201, 201, 429]);
    expect(Number(answers[2]?.headers['retry-after'])).toBeGreaterThan(0);
  });

  test('Given an address past the pairing limit, when it reaches a route of the dashboard, then the tight limit does not count it there', async () => {
    await startApi({ pairingPerMinute: 1 });
    await times(2, () => pairing());

    expect((await send('GET', '/api/probe')).status).toBe(200);
  });
});

describe('The rejected tokens of an address (D97)', () => {
  test("Given an address past TILLERLY_RATE_LIMIT_AUTH_FAILURES with a Runner's tokens, when it sends a wrong one, then it is refused 429 TOO_MANY_AUTH_FAILURES; when it sends the right one, then it is let through", async () => {
    await startApi({ authFailures: 2 });

    const failed = await times(3, () => asRunner('not-a-token'));

    expect(failed.map(({ status }) => status)).toEqual([401, 401, 429]);
    expect(failed[2]?.body.code).toBe('TOO_MANY_AUTH_FAILURES');
    expect((await asRunner(RUNNER_TOKEN)).status).toBe(200);
  });

  test('Given an address past the limit with run tokens on the workflow MCP server, when it sends a wrong one, then it is refused 429 TOO_MANY_AUTH_FAILURES; when a session sends its own, then it is answered', async () => {
    await startApi({ authFailures: 2 });

    const answers = await times(3, () => asAgent());

    expect(answers.map(({ status }) => status)).toEqual([401, 401, 429]);
    expect(answers[2]?.body.code).toBe('TOO_MANY_AUTH_FAILURES');
    expect((await asAgent(undefined, RUN_TOKEN)).status).toBe(200);
  });

  test('Given another address past the limit — an office sharing a NAT with a Runner —, when the Runner sends its own token from it, then it is let through: nobody keeps a Runner out by failing beside it', async () => {
    await startApi({ authFailures: 1 });
    await times(5, () => asRunner('not-a-token', '198.51.100.2'));

    expect((await asRunner(RUNNER_TOKEN, '198.51.100.2')).status).toBe(200);
  });

  test('Given an address past the limit with run tokens — the sessions of a Runner, after a restart of the API forgot them —, when its Runner sends a wrong token of its own, then it is answered its own refusal: each kind of token counts apart', async () => {
    await startApi({ authFailures: 2 });
    await times(3, () => asAgent());

    expect((await asRunner('not-a-token')).body.code).toBe('RUNNER_NOT_PAIRED');
  });
});

describe('The platform API, reached with the platform token (D114)', () => {
  test("Given the platform's token, when a super admin reads and writes from curl, without the dashboard's Origin, then it is answered", async () => {
    await startApi({});

    expect((await asSuperAdmin(TEST_PLATFORM_TOKEN)).status).toBe(200);
    expect((await asSuperAdmin(TEST_PLATFORM_TOKEN, 'POST')).status).toBe(201);
  });

  test("Given the platform's token through the proxy, when the platform API is called from outside, then it is refused 403 PLATFORM_LOCAL_ONLY: it answers on the server only", async () => {
    await startApi({});

    const answer = await send('GET', '/api/platform/probe', {
      headers: { authorization: `Bearer ${TEST_PLATFORM_TOKEN}` },
    });

    expect(answer.status).toBe(403);
    expect(answer.body.code).toBe('PLATFORM_LOCAL_ONLY');
  });

  test.each([
    ['a fragment', '/api\\platform\\probe#x'],
    ['a fragment in its query', '/api\\platform\\probe?a#b'],
  ])(
    "Given the platform's token through the proxy, with a target Express re-reads as /api/platform/probe (%s), when it arrives, then it is refused 400 PATH_TARGET_REQUIRED before the platform's rules are skipped",
    async (_case, target) => {
      await startApi({});

      const answer = await send('GET', target, {
        headers: { authorization: `Bearer ${TEST_PLATFORM_TOKEN}` },
      });

      expect(answer.status).toBe(400);
      expect(answer.body.code).toBe('PATH_TARGET_REQUIRED');
    },
  );

  test.each([
    ['another token', 'not-the-platform-token'],
    ["a Runner's token", RUNNER_TOKEN],
  ])(
    'Given %s, when the platform API is called, then it is refused 401 PLATFORM_TOKEN_REQUIRED',
    async (_case, token) => {
      await startApi({});

      const answer = await asSuperAdmin(token);

      expect(answer.status).toBe(401);
      expect(answer.body.code).toBe('PLATFORM_TOKEN_REQUIRED');
    },
  );

  test("Given an address past TILLERLY_RATE_LIMIT_AUTH_FAILURES with wrong platform tokens, when it sends a wrong one, then it is refused 429; when it sends the platform's, then it is let through", async () => {
    await startApi({ authFailures: 2 });

    const failed = await times(3, () => asSuperAdmin('not-the-platform-token'));

    expect(failed.map(({ status }) => status)).toEqual([401, 401, 429]);
    expect(failed[2]?.body.code).toBe('TOO_MANY_AUTH_FAILURES');
    expect((await asSuperAdmin(TEST_PLATFORM_TOKEN)).status).toBe(200);
  });

  test('Given an address past the limit with wrong platform tokens, when a Runner sends a wrong token from it, then it is answered its own refusal: each kind of token counts apart', async () => {
    await startApi({ authFailures: 2 });
    await times(3, () => asSuperAdmin('not-the-platform-token'));

    // the same address as curl's on the server: 127.0.0.1
    expect((await asRunner('not-a-token', '127.0.0.1')).body.code).toBe('RUNNER_NOT_PAIRED');
  });
});

describe('The workflow MCP server, reached through the Runner of the run (D94)', () => {
  test("Given a session's run token sent by its owner's Runner, when it reaches /mcp, then it is answered", async () => {
    await startApi({});

    expect((await asAgent(undefined, RUN_TOKEN)).status).toBe(200);
  });

  test('Given a run token sent alone, as a command of the session would, when it reaches /mcp, then it is refused: only a Runner reaches /mcp', async () => {
    await startApi({});

    const alone = await relayed({ [RUN_TOKEN_HEADER]: RUN_TOKEN });
    const asBearer = await relayed({ authorization: `Bearer ${RUN_TOKEN}` });

    expect([alone.status, alone.body.code]).toEqual([401, 'RUNNER_TOKEN_REQUIRED']);
    expect([asBearer.status, asBearer.body.code]).toEqual([401, 'RUNNER_NOT_PAIRED']);
  });

  test("Given a run token sent by a colleague's Runner, when it reaches /mcp, then it is unknown, as a token of no run", async () => {
    await startApi({});

    const answer = await asAgent(undefined, RUN_TOKEN, COLLEAGUE_RUNNER_TOKEN);

    expect(answer.status).toBe(401);
    expect(answer.body.error?.message).toBe('Unknown or expired run token');
  });
});

describe('What the edge says of itself', () => {
  test.each([
    { method: 'GET', path: '/' },
    { method: 'GET', path: '/favicon.ico' },
    { method: 'GET', path: '/settings/connectors' },
  ])(
    'Given a path outside /api and /mcp, when $method $path is asked, then it answers JSON 404 ROUTE_NOT_FOUND, never a page of Express',
    async ({ method, path }) => {
      await startApi({});

      const answer = await send(method, path, { local: true });

      expect(answer.status).toBe(404);
      expect(answer.headers['content-type']).toMatch(/^application\/json/);
      expect(answer.body.code).toBe('ROUTE_NOT_FOUND');
    },
  );

  test('Given any answer, when it is sent, then it names no framework: no X-Powered-By', async () => {
    await startApi({});

    const answers = [await send('GET', '/api/probe'), await send('GET', '/', { local: true })];

    expect(answers.map(({ headers }) => headers['x-powered-by'])).toEqual([undefined, undefined]);
  });

  test('Given a body that is not JSON, when it arrives, then it is refused 400 REQUEST_REJECTED in words, never quoting what it held', async () => {
    await startApi({});

    const answer = await send('POST', '/api/runner/pairings', {
      raw: '{"name": secret-looking-text',
    });

    expect(answer.status).toBe(400);
    expect(answer.body).toEqual({
      code: 'REQUEST_REJECTED',
      message: 'The body is not JSON.',
    });
  });
});

describe('The proxy the edge trusts (D93)', () => {
  test('Given the application behind a proxy, when Express asks whom it reads X-Forwarded-For from, then a peer on loopback only, never another', async () => {
    await startApi({});
    const trusts = (app as NestExpressApplication)
      .getHttpAdapter()
      .getInstance()
      .get('trust proxy fn') as (address: string, hop: number) => boolean;

    expect(trusts('127.0.0.1', 0)).toBe(true);
    expect(trusts('::1', 0)).toBe(true);
    expect(trusts('203.0.113.9', 0)).toBe(false);
    expect(trusts('10.0.0.2', 0)).toBe(false);
  });

  test('Given the application without a public URL, when two requests name two clients in X-Forwarded-For, then neither is believed: both count as this machine, against one limit', async () => {
    await startApi({ perMinute: 2 }, { proxied: false });
    const fromVite = (client: string) =>
      send('GET', '/api/probe', { client, headers: { host: '127.0.0.1:5173' } });

    const answers = [
      await fromVite('203.0.113.7'),
      await fromVite('198.51.100.2'),
      await fromVite('192.0.2.44'),
    ];

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 429]);
  });
});
