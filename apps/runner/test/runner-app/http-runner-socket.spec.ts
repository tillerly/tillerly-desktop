import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { RunnerStatus } from '../../src/protocol/control/control.types';
import { HttpRunnerSocket } from '../../src/runner-app/control-socket/http-runner-socket.adapter';
import { SseUtils } from '../../src/runner-app/utils/sse.utils';
import { statusOf } from './app-fixtures';

// The Runner app on the Runner's control socket (D157), over a real Unix socket: what it says
// when the Runner goes without ending its answer — killed, crashed —, and when one comes back.
let dir: string;
let server: Server;
let answers: ServerResponse[];
let socket: HttpRunnerSocket;
let told: (RunnerStatus | null)[];
// What the Runner was written (D160): the method, the path and the body.
let writes: string[][];

const eventOf = (status: RunnerStatus): string =>
  `event: status\ndata: ${JSON.stringify(status)}\n\n`;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'tl-sock-'));
  const path = join(dir, 'c.sock');
  answers = [];
  writes = [];
  server = createServer((req, res) => {
    if (req.method !== 'GET') {
      let body = '';
      req.on('data', (chunk: Buffer) => (body += chunk.toString('utf8')));
      req.on('end', () => {
        writes.push([req.method ?? '', req.url ?? '', body]);
        res.writeHead(body.includes('ended') || req.url?.endsWith('/gone') ? 404 : 204);
        res.end();
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write(eventOf(statusOf('online', [['ACME-143']])));
    answers.push(res);
  });
  await new Promise<void>((resolve) => server.listen(path, resolve));
  socket = new HttpRunnerSocket(new SseUtils(), new JsonUtils(), {
    controlSocketPath: path,
  } as RunnerConfig);
  told = [];
  socket.status.subscribe((status) => told.push(status));
});

afterEach(async () => {
  socket.onApplicationShutdown();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(dir, { recursive: true, force: true });
});

describe('the Runner gone from its socket', () => {
  test('Given a Runner online with a session, when it is killed — its answer never ended —, then the app says no Runner, and sees the one started after it', async () => {
    socket.onApplicationBootstrap();
    await vi.waitFor(() => expect(told.at(-1)?.connection).toBe('online'));

    answers.at(-1)?.socket?.destroy();

    await vi.waitFor(() => expect(told.at(-1)).toBeNull());
    await vi.waitFor(() => expect(told.at(-1)?.connection).toBe('online'), { timeout: 3_000 });
    expect(answers).toHaveLength(2);
  });
});

describe('the Runner app writing on the socket (D160)', () => {
  test('Given an answer and a line removed, when the Runner takes them, then each is one request, true; refused, false', async () => {
    expect(await socket.answer({ id: 'asked-1', confirmed: true })).toBe(true);
    expect(await socket.forget('line-1')).toBe(true);
    expect(await socket.answer({ id: 'ended', confirmed: false })).toBe(false);
    expect(await socket.forget('gone')).toBe(false);

    expect(writes).toEqual([
      ['POST', '/confirmations', JSON.stringify({ id: 'asked-1', confirmed: true })],
      ['DELETE', '/confirmations/line-1', ''],
      ['POST', '/confirmations', JSON.stringify({ id: 'ended', confirmed: false })],
      ['DELETE', '/confirmations/gone', ''],
    ]);
  });

  test('Given no Runner listening, when the app writes, then nothing was taken', async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    server = createServer();
    server.listen(join(dir, 'other.sock'));

    expect(await socket.answer({ id: 'asked-1', confirmed: true })).toBe(false);
  });
});
