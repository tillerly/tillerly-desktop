import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import { ConfirmationLinesUtils } from '../../src/confirmations/utils/confirmation-lines.utils';
import { MachineKeyService } from '../../src/confirmations/machine-key.service';
import type { RunnerConfig, RunnerStartOptions } from '../../src/config/config.interface';
import type { ConnectionState } from '../../src/connection/connection.types';
import type { RunnerConnectionService } from '../../src/connection/runner-connection.service';
import { ControlServer } from '../../src/control/control.server';
import type { RunnerStatus } from '../../src/protocol/control/control.types';
import { runnerStatusSchema } from '../../src/protocol/control/control.validators';
import { RunnerStatusService } from '../../src/control/runner-status.service';
import { ControlAccessUtils } from '../../src/control/utils/control-access.utils';
import { ControlSocketUtils } from '../../src/control/utils/control-socket.utils';
import { ControlStatusUtils } from '../../src/control/utils/control-status.utils';
import type { PairingAsked } from '../../src/control-plane/control-plane.interface';
import type { RunnerPairingService } from '../../src/control-plane/pairing/runner-pairing.service';
import type { RunnerCredentialsUtils } from '../../src/control-plane/utils/runner-credentials.utils';
import type { TicketPlace } from '../../src/projects/projects.interface';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';

// The Runner's control socket (D157), on a real Unix socket: its mode, what it answers and
// refuses, the changes GET /watch pushes, a socket left by a Runner before it, and its end. Its
// sources — the connection, the pairing — are the subjects they expose; the sessions are the real
// registry. The folder is under /tmp: a socket's path holds 104 bytes at most on macOS.

let base: string;
let socketPath: string;
let server: ControlServer | null;
let connection: BehaviorSubject<ConnectionState>;
let asked: BehaviorSubject<PairingAsked | null>;
let sessions: RunningSessionsService;
let confirmations: MachineConfirmationsService;

beforeEach(async () => {
  base = await mkdtemp('/tmp/tl-control-');
  socketPath = join(base, 'runner', 'control.sock');
  connection = new BehaviorSubject<ConnectionState>('connecting');
  asked = new BehaviorSubject<PairingAsked | null>(null);
  sessions = new RunningSessionsService();
  server = null;
});

afterEach(async () => {
  await server?.beforeApplicationShutdown();
  await rm(base, { recursive: true, force: true });
});

const serverAt = (path: string): ControlServer => {
  const config = {
    edition: 'development',
    controlSocketPath: path,
    confirmationsPath: join(base, 'runner', 'confirmations.json'),
    machineKeyPath: join(base, 'runner', 'machine.key'),
    version: '0.4.0',
  } as RunnerConfig;
  const credentials = {
    read: () => ({ url: 'https://tillerly.acme.example', token: 'tok' }),
  } as unknown as RunnerCredentialsUtils;
  confirmations = new MachineConfirmationsService(
    config,
    new JsonFileService(),
    credentials,
    new ConfirmationLinesUtils(),
    new OptionalUtils(),
    new MachineKeyService(config, new ConfirmationLinesUtils()),
  );
  const status = new RunnerStatusService(
    { state: connection } as unknown as RunnerConnectionService,
    { asked } as unknown as RunnerPairingService,
    sessions,
    credentials,
    confirmations,
    new ControlStatusUtils(),
    config,
    { name: 'bea-macbook' } as RunnerStartOptions,
  );
  return new ControlServer(
    status,
    confirmations,
    new ControlAccessUtils(),
    new ControlStatusUtils(),
    new ControlSocketUtils(),
    new ErrorUtils(),
    config,
  );
};

const started = async (): Promise<ControlServer> => {
  server = serverAt(socketPath);
  await server.onApplicationBootstrap();
  return server;
};

// One request on the socket, with the body given: its status and its body.
const ask = (method: string, path: string, sent = ''): Promise<{ status: number; body: string }> =>
  new Promise((resolve, reject) => {
    const req = request({ socketPath, method, path }, (res) => {
      let body = '';
      res.on('data', (chunk: Buffer) => (body += chunk.toString('utf8')));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
    req.end(sent);
  });

// GET /watch, its events read as they come.
const watching = () => {
  const events: RunnerStatus[] = [];
  let buffer = '';
  const req = request({ socketPath, method: 'GET', path: '/watch' }, (res) => {
    res.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const parts = buffer.split('\n\n');
      buffer = parts.pop() ?? '';
      parts.forEach((part) => {
        const data = part.split('\n').find((line) => line.startsWith('data: ')) ?? '';
        events.push(runnerStatusSchema.parse(JSON.parse(data.slice('data: '.length))));
      });
    });
  });
  req.end();
  return { events, close: () => req.destroy() };
};

const eventually = async (check: () => boolean): Promise<void> => {
  for (let attempt = 0; attempt < 100 && !check(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  expect(check()).toBe(true);
};

const placeOf = (key: string) => ({ key }) as TicketPlace;

describe('The control socket (D157)', () => {
  test("Given the Runner started, when its socket listens, then it is its user's only, in a folder its user's only, and GET /status answers the state now", async () => {
    connection.next('online');
    await started();

    expect((await stat(socketPath)).mode & 0o777).toBe(0o600);
    expect((await stat(join(base, 'runner'))).mode & 0o777).toBe(0o700);
    const answer = await ask('GET', '/status');
    expect(answer.status).toBe(200);
    expect(runnerStatusSchema.parse(JSON.parse(answer.body))).toEqual({
      connection: 'online',
      controlPlane: 'https://tillerly.acme.example',
      name: 'bea-macbook',
      version: '0.4.0',
      pid: process.pid,
      sessions: [],
      pairing: null,
      asking: [],
      confirmed: [],
    });
  });

  test('Given the socket, when it is asked a method its path does not take, a path it does not serve, or an answer it cannot read, then it refuses each — its writes are the confirmations only (D160)', async () => {
    await started();

    expect((await ask('POST', '/status')).status).toBe(405);
    expect((await ask('GET', '/confirmations')).status).toBe(405);
    expect((await ask('GET', '/stop')).status).toBe(404);
    expect((await ask('DELETE', '/confirmations/../credentials')).status).toBe(404);
    expect((await ask('POST', '/confirmations', 'not json')).status).toBe(400);
    expect((await ask('POST', '/confirmations', '{"id":"x"}')).status).toBe(400);
    expect((await ask('POST', '/confirmations', 'x'.repeat(5_000))).status).toBe(400);
    expect(
      (await ask('POST', '/confirmations', JSON.stringify({ id: 'none', confirmed: true }))).status,
    ).toBe(404);
    expect((await ask('DELETE', '/confirmations/none')).status).toBe(404);
  });

  test('Given a Runner app watching, when a job runs a command its machine has not confirmed, then the job waits, told on GET /watch; the app’s POST /confirmations lets it out and keeps it, and its DELETE removes it (D160)', async () => {
    await started();
    const watch = watching();
    await eventually(() => watch.events.length === 1);
    const told: string[] = [];

    const granted = confirmations.grantsOf({
      runId: 'run-7',
      tickets: ['ACME-143'],
      grants: { commands: ['gcloud auth print-access-token'], destinations: [], secrets: [] },
      reason: 'policy',
      signal: new AbortController().signal,
      timeoutMs: 60_000,
      tell: (message) => told.push(message),
    });
    await eventually(() => (watch.events.at(-1)?.asking.length ?? 0) === 1);
    const asking = watch.events.at(-1)?.asking[0];
    expect(asking).toMatchObject({
      runId: 'run-7',
      tickets: ['ACME-143'],
      lines: [{ variable: null, command: 'gcloud auth print-access-token' }],
    });

    const answered = await ask(
      'POST',
      '/confirmations',
      JSON.stringify({ id: asking?.id, confirmed: true }),
    );
    expect(answered.status).toBe(204);
    expect((await granted).grants.commands).toEqual(['gcloud auth print-access-token']);
    expect(told).toEqual([]);
    await eventually(
      () => watch.events.at(-1)?.asking.length === 0 && watch.events.at(-1)?.confirmed.length === 1,
    );

    const id = watch.events.at(-1)?.confirmed[0]?.id ?? '';
    expect((await ask('DELETE', `/confirmations/${id}`)).status).toBe(204);
    await eventually(() => watch.events.at(-1)?.confirmed.length === 0);
    watch.close();
  });

  test('Given GET /watch open, when the connection, the sessions and the pairing change, then each change is pushed, the state now first, and a change that says nothing new is not', async () => {
    await started();
    const watch = watching();
    await eventually(() => watch.events.length === 1);

    connection.next('online');
    connection.next('online');
    sessions.hold('token-1', {
      runId: 'run-1',
      tenant: null,
      tickets: [placeOf('ACME-143')],
      slotDir: null,
      stopping: new AbortController().signal,
    });
    connection.next('revoked');
    asked.next({
      controlPlane: 'https://tillerly.acme.example',
      code: 'K7QXM2PA',
      approveUrl: null,
    });
    await eventually(() => watch.events.length === 5);
    watch.close();

    expect(
      watch.events.map(({ connection: state, sessions: held }) => [state, held.length]),
    ).toEqual([
      ['connecting', 0],
      ['online', 0],
      ['online', 1],
      ['revoked', 1],
      ['not_paired', 1],
    ]);
    expect(watch.events[2]?.sessions).toEqual([
      { runId: 'run-1', tickets: ['ACME-143'], tenant: null },
    ]);
    expect(watch.events[4]?.pairing).toEqual({ code: 'K7QXM2PA', approveUrl: null });
  });

  test('Given a socket a Runner killed before this one left, when the Runner starts, then it is replaced by its own; when the Runner stops, its socket goes', async () => {
    await mkdir(join(base, 'runner'), { recursive: true });
    await writeFile(socketPath, '');
    await started();

    expect((await ask('GET', '/status')).status).toBe(200);
    await server?.beforeApplicationShutdown();
    server = null;
    expect(existsSync(socketPath)).toBe(false);
  });

  test('Given a Runner answering on the socket, when a second starts on the same data directory, then the first keeps its socket — while the second runs and once it stopped', async () => {
    await started();
    const second = serverAt(socketPath);

    await second.onApplicationBootstrap();
    expect((await ask('GET', '/status')).status).toBe(200);
    await second.beforeApplicationShutdown();

    expect((await ask('GET', '/status')).status).toBe(200);
  });

  test('Given a path too long for a socket, when the Runner starts, then it runs without one, and says so', async () => {
    server = serverAt(join(base, 'x'.repeat(120), 'control.sock'));

    await expect(server.onApplicationBootstrap()).resolves.toBeUndefined();
    await expect(server.beforeApplicationShutdown()).resolves.toBeUndefined();
    server = null;
  });
});
