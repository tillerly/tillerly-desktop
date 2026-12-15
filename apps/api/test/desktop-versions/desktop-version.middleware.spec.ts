import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { updateRequiredAnswerSchema } from '../../src/desktop-versions/desktop-versions.validators';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { desktopVersionMiddleware } from '../../src/desktop-versions/desktop-version.middleware';
import type { DesktopRelease } from '../../src/desktop-versions/desktop-versions.interface';

// A Tillerly Desktop under the minimum, over real HTTP: a bare server whose only handler answers
// 200 behind the middleware, its releases and its clock the test's.

const RELEASES: readonly DesktopRelease[] = [
  { version: '0.6.0', releasedAt: '2027-03-01T00:00:00.000Z' },
  { version: '0.7.0', releasedAt: '2027-05-01T00:00:00.000Z' },
];
// 0.7.0 released 120 days before: 0.6.0 is no longer supported.
const NOW = new Date('2027-08-29T00:00:00.000Z');

let server: Server;
let port: number;

beforeAll(async () => {
  const middleware = desktopVersionMiddleware(RELEASES, () => NOW);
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

// The headers a request is sent with, by who sends it.
type Sender = 'oldDesktop' | 'supportedDesktop' | 'newerDesktop' | 'browser';

const HEADERS: Record<Sender, Record<string, string>> = {
  oldDesktop: { 'Tillerly-Client': 'desktop/0.6.2' },
  supportedDesktop: { 'Tillerly-Client': 'desktop/0.7.0' },
  newerDesktop: { 'Tillerly-Client': 'desktop/0.9.0' },
  browser: {},
};

const send = (sender: Sender): Promise<{ status: number; body: string }> =>
  new Promise((resolve, reject) => {
    const req = request(
      { host: '127.0.0.1', port, method: 'GET', path: '/api/me', headers: HEADERS[sender] },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });

describe('Tillerly Desktop under the minimum, at the edge', () => {
  test('Given a Tillerly Desktop older than the minimum, when it sends any request, then it is answered 426 UPDATE_REQUIRED, naming the minimum', async () => {
    const answer = await send('oldDesktop');

    expect(answer.status).toBe(426);
    expect(updateRequiredAnswerSchema.parse(JSON.parse(answer.body))).toEqual({
      code: 'UPDATE_REQUIRED',
      message: 'Tillerly Desktop 0.6.2 is no longer supported: update it to 0.7.0 or newer',
      version: '0.6.2',
      minimum: '0.7.0',
    });
  });

  test('Given the minimum itself, a version the server does not know yet, or a browser, when it sends a request, then it goes on', async () => {
    expect((await send('supportedDesktop')).status).toBe(200);
    expect((await send('newerDesktop')).status).toBe(200);
    expect((await send('browser')).status).toBe(200);
  });
});
