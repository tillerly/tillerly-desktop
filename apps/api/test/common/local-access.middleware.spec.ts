import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { TEST_EDGE_CONFIG } from './test-config';
import { localAccessPolicy } from '../../src/common/local-access';
import { localAccessMiddleware } from '../../src/common/local-access.middleware';

// The local access middleware over real HTTP, in a bare server: an allowed request reaches the
// handler, a refused one never does and answers { code, message }; the query string is no part of
// the path; a cross-site read of /API/runs never reaches the handler; a Runner's token reaches it
// and its absence answers 401 RUNNER_TOKEN_REQUIRED; a super admin's call with X-Forwarded-For
// refused PLATFORM_LOCAL_ONLY, reaching it without.
const RUNNER_TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';

// The middleware over real HTTP: a bare server whose only handler answers 200 behind it.
let server: Server;
let port: number;

beforeAll(async () => {
  const middleware = localAccessMiddleware(
    localAccessPolicy({
      apiPort: 4100,
      dashboardDevPorts: [5173],
      dashboardOrigins: TEST_EDGE_CONFIG.dashboardOrigins,
      signInCookie: TEST_EDGE_CONFIG.signInCookie.name,
    }),
  );
  server = createServer((req, res) =>
    middleware(req, res, () => {
      res.statusCode = 200;
      res.end('reached');
    }),
  );
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

const send = ({
  method,
  path,
  headers,
}: {
  method: string;
  path: string;
  headers: Record<string, string>;
}) =>
  new Promise<{ status: number; body: string }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }),
      );
    });
    req.on('error', reject);
    req.end();
  });

describe('localAccessMiddleware', () => {
  test('Given an allowed request, when it arrives, then it reaches the handler', async () => {
    const answer = await send({
      method: 'GET',
      path: '/api/overview?x=1',
      headers: { host: 'localhost:5173' },
    });

    expect(answer).toEqual({ status: 200, body: 'reached' });
  });

  test('Given a refused request, when it arrives, then the handler never runs and the answer names the refusal', async () => {
    // when
    const answer = await send({
      method: 'POST',
      path: '/api/projects/scan',
      headers: {
        host: '127.0.0.1:4100',
        origin: 'https://attacker.example',
        'content-type': 'application/x-www-form-urlencoded',
      },
    });

    // then
    expect(answer.status).toBe(403);
    expect(JSON.parse(answer.body)).toEqual({
      code: 'ORIGIN_NOT_ALLOWED',
      message: 'Only the dashboard can change the service.',
    });
  });

  test('Given a cross-site read of the API in capitals, when it arrives, then the handler never runs', async () => {
    const answer = await send({
      method: 'GET',
      path: '/API/runs',
      headers: { host: '127.0.0.1:4100', 'sec-fetch-site': 'cross-site' },
    });

    expect(answer.status).toBe(403);
    expect(JSON.parse(answer.body).code).toBe('CROSS_SITE_REQUEST');
  });

  test('Given the query string, when the path is read, then the rules see the path alone', async () => {
    const answer = await send({
      method: 'GET',
      path: '/api?next=/mcp',
      headers: { host: 'attacker.example' },
    });

    expect(answer.status).toBe(403);
    expect(JSON.parse(answer.body).code).toBe('HOST_NOT_ALLOWED');
  });

  test("Given a Runner's token in the Authorization header, when it calls /api/runner, then it reaches the handler, and without it is refused", async () => {
    const runner = {
      method: 'POST',
      path: '/api/runner/hello',
      headers: { host: '127.0.0.1:4100', 'content-type': 'application/json' },
    };

    const admitted = await send({
      ...runner,
      headers: { ...runner.headers, authorization: `Bearer ${RUNNER_TOKEN}` },
    });
    const refused = await send(runner);

    expect(admitted).toEqual({ status: 200, body: 'reached' });
    expect(refused.status).toBe(401);
    expect(JSON.parse(refused.body).code).toBe('RUNNER_TOKEN_REQUIRED');
  });

  test("Given a super admin's call with X-Forwarded-For, as the proxy forwards one, when it arrives, then it is refused PLATFORM_LOCAL_ONLY; without it, it reaches the handler (D114)", async () => {
    const call = (headers: Record<string, string>) =>
      send({
        method: 'GET',
        path: '/api/platform/organizations',
        headers: { host: '127.0.0.1:4100', authorization: `Bearer ${RUNNER_TOKEN}`, ...headers },
      });

    expect((await call({ 'x-forwarded-for': '203.0.113.7' })).status).toBe(403);
    expect((await call({ 'x-forwarded-for': '203.0.113.7' })).body).toContain(
      'PLATFORM_LOCAL_ONLY',
    );
    expect(await call({})).toEqual({ status: 200, body: 'reached' });
  });
});
