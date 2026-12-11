import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { firstValueFrom, take, toArray } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { BearerUtils } from '../../src/common/utils/bearer.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import { SseParserUtils } from '../../src/control-plane/utils/sse-parser.utils';
import type { Notification } from '../../src/protocol/notifications/notifications.types';
import { HttpNotificationsStream } from '../../src/runner-app/notifications/http-notifications-stream.adapter';
import { SocketInMemory } from './app-fakes';
import { statusOf } from './app-fixtures';

// GET /api/runner/notifications as the Runner app reads it (D158), against a control plane of
// the test's on a free port: opened with the Runner's token from its credentials, each `notification`
// event read with the protocol's schema — one of a kind the app does not know dropped, the keep-alive
// no event.
const TOKEN = 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O';
const TOLD: Notification = {
  kind: 'human_action',
  tenant: { id: 'tenant-acme', name: 'Acme' },
  ticketKey: 'ACME-143',
  title: 'Which currency for the totals?',
  link: 'http://127.0.0.1:5173/work/ha-1',
  count: null,
};

let dataDir: string;
let server: Server;
let asked: IncomingMessage[];
let stream: HttpNotificationsStream;
let socket: SocketInMemory;
let credentialsPath: string;
let controlPlane: string;

const serve = (res: ServerResponse): void => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  res.write(': keepalive\n\n');
  res.write(
    `event: notification\ndata: ${JSON.stringify({ kind: 'a_kind_of_a_later_control_plane', ticketKey: null, title: null, link: TOLD.link })}\n\n`,
  );
  res.write(`event: notification\ndata: ${JSON.stringify(TOLD)}\n\n`);
};

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-app-stream-'));
  asked = [];
  server = createServer((req, res) => {
    asked.push(req);
    serve(res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  controlPlane = `http://127.0.0.1:${port}`;
  credentialsPath = join(dataDir, 'runner', 'credentials.json');
  await mkdir(join(dataDir, 'runner'), { recursive: true });
  socket = new SocketInMemory();
  stream = new HttpNotificationsStream(
    new RunnerCredentialsUtils({ credentialsPath } as RunnerConfig, new JsonFileService()),
    new BearerUtils(),
    new SseParserUtils(),
    new JsonUtils(),
    new OptionalUtils(),
    new ErrorUtils(),
    socket,
  );
});

const paired = () =>
  writeFile(credentialsPath, JSON.stringify({ url: controlPlane, token: TOKEN }));

afterEach(async () => {
  stream.onApplicationShutdown();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(dataDir, { recursive: true, force: true });
});

describe('HttpNotificationsStream', () => {
  test('Given a paired machine, when the app starts, then it opens the stream with the Runner’s token and hears each notification it knows, dropping a kind it does not', async () => {
    await paired();
    const heard = firstValueFrom(stream.notifications.pipe(take(1), toArray()));

    stream.onApplicationBootstrap();

    expect(await heard).toEqual([TOLD]);
    expect(asked.map((req) => [req.url, req.headers.authorization])).toEqual([
      ['/api/runner/notifications', `Bearer ${TOKEN}`],
    ]);
  });

  test('Given a machine not paired when the app starts, when it is paired and its Runner says online, then the app listens at once — not at its next try, 10 s later — and hears what is told right after', async () => {
    stream.onApplicationBootstrap();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(asked).toHaveLength(0);
    await paired();
    const heard = firstValueFrom(stream.notifications.pipe(take(1), toArray()));

    socket.status.next(statusOf('online'));

    expect(await heard).toEqual([TOLD]);
    expect(asked).toHaveLength(1);
  }, 5_000);
});
