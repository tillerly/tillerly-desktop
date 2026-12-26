#!/usr/bin/env node
/**
 * The Runner the specs through Electron drive (runner-app.spec.ts, D157): Tillerly Desktop, not
 * installed, runs it by its path (TILLERLY_TEST_RUNNER_SCRIPT, D200) for its pairing and its services'
 * commands, so the spec touches neither launchd nor systemd nor the machine's own Runner. It keeps what a service would be in <data dir>/fake-runner.json,
 * and every command the app ran in fake-runner-commands.jsonl — the names of the variables it was
 * given a value for, never the value.
 *
 *   fake-runner.mts service status --json     the service and its pairing, as the Runner says them
 *   fake-runner.mts service install|start|restart|env|stop
 *   fake-runner.mts --url <control plane> --no-browser
 *                                              asks the stack's API for a pairing, as the Runner does,
 *                                              and claims its token once the dashboard approved it
 *   fake-runner.mts serve                      the Runner its service runs: online, on its socket — or
 *                                              ended at once, as one that cannot start, while
 *                                              fake-runner-ends is there
 *   fake-runner.mts config show|<list> add|remove <value>|<harness>-path <path>|--unset --json
 *                                              the machine's settings, kept in fake-runner-settings.json,
 *                                              answered whole on one line as the Runner answers them;
 *                                              each change kept in the commands
 *   fake-runner.mts api status --json          this machine's API's service, as tillerly-runner
 *                                              api status --json says it, from the files of
 *                                              <data dir>/api its service writes — endpoint.json,
 *                                              start-failure.json, start-waiting.json —: installed
 *                                              and running while endpoint.json is there, its start
 *                                              failed while start-failure.json is, waiting for the
 *                                              keychain while start-waiting.json is
 *   fake-runner.mts api install|start|restart  kept in the commands; start, Try again's, removes the
 *                                              failed start, as the service's next start would
 *
 * Both Runners tell their state on <data dir>/runner/control.sock (GET /status, GET /watch), from the
 * state file, which the spec writes its sessions into, and the confirmations' file, which the spec
 * writes a job waiting for its machine's confirmation into (D160): POST /confirmations answers it —
 * confirmed, its lines kept —, DELETE /confirmations/:id removes a line kept. Run by Node as it is: its types are stripped.
 */
import { spawn } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

interface FakeSession {
  runId: string;
  tickets: string[];
}

interface FakeState {
  installed: boolean;
  enabled: boolean;
  variables: string[];
  sessions: FakeSession[];
  serving: number | null;
}

// A line of a job's Policy, as the Runner's control socket says it (D160).
interface FakeLine {
  variable: string | null;
  command: string;
}

interface FakeAsked {
  id: string;
  runId: string;
  tickets: string[];
  lines: FakeLine[];
  askedAt: string;
  // Why its lines are asked: its Policy, or a Permission request allowed; none from a Runner of an
  // earlier version.
  reason?: 'policy' | 'permission_request';
}

interface FakeConfirmed extends FakeLine {
  id: string;
  confirmedAt: string;
}

interface FakeConfirmations {
  asking: FakeAsked[];
  confirmed: FakeConfirmed[];
}

interface FakeStatus {
  connection: 'connecting' | 'online' | 'not_paired';
  controlPlane: string | null;
  name: string;
  version: string;
  pid: number;
  sessions: FakeSession[];
  pairing: { code: string | null; approveUrl: string | null } | null;
  asking: FakeAsked[];
  confirmed: FakeConfirmed[];
}

const DATA_DIR = process.env.TILLERLY_DATA_DIR ?? '';
const FILES = {
  state: join(DATA_DIR, 'fake-runner.json'),
  confirmations: join(DATA_DIR, 'fake-runner-confirmations.json'),
  commands: join(DATA_DIR, 'fake-runner-commands.jsonl'),
  credentials: join(DATA_DIR, 'runner', 'credentials.json'),
  forgotten: join(DATA_DIR, 'runner', 'forgotten.json'),
  socket: join(DATA_DIR, 'runner', 'control.sock'),
  logs: join(DATA_DIR, 'fake-runner.log'),
  ends: join(DATA_DIR, 'fake-runner-ends'),
  settings: join(DATA_DIR, 'fake-runner-settings.json'),
  endpoint: join(DATA_DIR, 'api', 'endpoint.json'),
  startFailure: join(DATA_DIR, 'api', 'start-failure.json'),
  startWaiting: join(DATA_DIR, 'api', 'start-waiting.json'),
};
const VERSION = '0.3.0';
const POLL_MS = 200;
const SERVE_WAIT_MS = 5_000;
// The service's Runner starts with nothing of who installed it, as launchd and systemd start it: the
// command closes every descriptor above stderr, then becomes the Runner. Installed by Tillerly Desktop,
// it would otherwise hold Electron's files and sockets — Playwright's connection among them — once
// Electron ended, and the app's close would wait for it: on Linux, where a child keeps whatever is not
// close-on-exec; macOS's spawn closes them itself, and lists no /proc, so nothing is closed there.
const DETACHED_START: readonly string[] = [
  '-c',
  'for fd in /proc/$$/fd/*; do n=${fd##*/}; [ "$n" -gt 2 ] && eval "exec $n>&-"; done 2>/dev/null; exec "$@"',
  'fake-runner-service',
];

const EMPTY: FakeState = {
  installed: false,
  enabled: false,
  variables: [],
  sessions: [],
  serving: null,
};

const read = (): FakeState =>
  existsSync(FILES.state) ? (JSON.parse(readFileSync(FILES.state, 'utf8')) as FakeState) : EMPTY;

const write = (state: FakeState): void => writeFileSync(FILES.state, JSON.stringify(state));

// The state with what a command changed, every field written (no spread: e2e/ too).
const withServing = (state: FakeState, serving: number | null): FakeState => ({
  installed: state.installed,
  enabled: state.enabled,
  variables: state.variables,
  sessions: state.sessions,
  serving,
});
const withService = (state: FakeState, enabled: boolean, variables: string[]): FakeState => ({
  installed: true,
  enabled,
  variables,
  sessions: state.sessions,
  serving: state.serving,
});

const NO_CONFIRMATIONS: FakeConfirmations = { asking: [], confirmed: [] };

const confirmations = (): FakeConfirmations =>
  existsSync(FILES.confirmations)
    ? (JSON.parse(readFileSync(FILES.confirmations, 'utf8')) as FakeConfirmations)
    : NO_CONFIRMATIONS;

const writeConfirmations = (kept: FakeConfirmations): void =>
  writeFileSync(FILES.confirmations, JSON.stringify(kept));

// POST /confirmations: the app's answer to a job waiting, its lines kept when confirmed; 404 for a job
// that asks nothing. DELETE /confirmations/:id: a line kept removed; 404 for one not kept.
const confirmationWrite = (method: string, url: string, body: string): number => {
  const kept = confirmations();
  if (method === 'POST' && url === '/confirmations') {
    const answer = JSON.parse(body) as { id: string; confirmed: boolean };
    const asked = kept.asking.find((job) => job.id === answer.id);
    if (!asked) return 404;
    const added = answer.confirmed
      ? asked.lines.map((line, index) => ({
          id: `${asked.id}-${index}`,
          variable: line.variable,
          command: line.command,
          confirmedAt: new Date().toISOString(),
        }))
      : [];
    writeConfirmations({
      asking: kept.asking.filter((job) => job.id !== asked.id),
      confirmed: kept.confirmed.concat(added),
    });
    return 204;
  }
  const id = url.startsWith('/confirmations/') ? url.slice('/confirmations/'.length) : '';
  if (method !== 'DELETE' || !kept.confirmed.some((line) => line.id === id)) return 404;
  writeConfirmations({
    asking: kept.asking,
    confirmed: kept.confirmed.filter((line) => line.id !== id),
  });
  return 204;
};

const credentials = (): { url: string; token: string } | null =>
  existsSync(FILES.credentials)
    ? (JSON.parse(readFileSync(FILES.credentials, 'utf8')) as { url: string; token: string })
    : null;

const alive = (pid: number | null): boolean => {
  if (pid === null) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const record = (args: readonly string[], set: readonly string[]): void => {
  const given = set.filter((name) => process.env[name] !== undefined);
  appendFileSync(FILES.commands, `${JSON.stringify({ args, given })}\n`);
};

// The Runner's control socket, serving the status the function says now, and each change of it.
const serveSocket = (statusNow: () => FakeStatus): (() => void) => {
  mkdirSync(join(DATA_DIR, 'runner'), { recursive: true, mode: 0o700 });
  rmSync(FILES.socket, { force: true });
  const watchers = new Set<ServerResponse>();
  let last = '';
  const server = createServer((request, response) => {
    if (request.method !== 'GET') {
      let sent = '';
      request.on('data', (chunk: Buffer) => (sent += chunk.toString('utf8')));
      request.on('end', () => {
        response.writeHead(confirmationWrite(request.method ?? '', request.url ?? '', sent));
        response.end();
      });
      return;
    }
    const body = JSON.stringify(statusNow());
    if (request.url === '/watch') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      response.write(`event: status\ndata: ${body}\n\n`);
      watchers.add(response);
      request.on('close', () => watchers.delete(response));
      return;
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(body);
  });
  server.listen(FILES.socket);
  const timer = setInterval(() => {
    const body = JSON.stringify(statusNow());
    if (body !== last) {
      last = body;
      watchers.forEach((watcher) => watcher.write(`event: status\ndata: ${body}\n\n`));
    }
  }, POLL_MS);
  return () => {
    clearInterval(timer);
    watchers.forEach((watcher) => watcher.end());
    server.close();
    rmSync(FILES.socket, { force: true });
  };
};

const statusOf = (
  connection: FakeStatus['connection'],
  pairing: FakeStatus['pairing'],
): FakeStatus => ({
  connection,
  controlPlane: credentials()?.url ?? null,
  name: hostname(),
  version: VERSION,
  pid: process.pid,
  sessions: read().sessions,
  pairing,
  asking: confirmations().asking,
  confirmed: confirmations().confirmed,
});

const untilStopped = (stop: () => void): void => {
  const end = () => {
    stop();
    process.exit(0);
  };
  process.on('SIGTERM', end);
  process.on('SIGINT', end);
};

// The Runner of its service: started detached, its pid kept, the command returning once its socket
// listens, or once it ended.
const startServing = async (): Promise<void> => {
  const state = read();
  if (alive(state.serving)) return;
  const child = spawn(
    'bash',
    DETACHED_START.concat([process.execPath, process.argv[1] ?? '', 'serve']),
    {
      detached: true,
      stdio: 'ignore',
      env: process.env,
    },
  );
  child.unref();
  write(withServing(read(), child.pid ?? null));
  const deadline = Date.now() + SERVE_WAIT_MS;
  while (!existsSync(FILES.socket) && alive(child.pid ?? null) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
};

const stopServing = (): void => {
  const state = read();
  if (alive(state.serving)) process.kill(state.serving ?? 0, 'SIGTERM');
  write(withServing(read(), null));
  rmSync(FILES.socket, { force: true });
};

// The service's commands the Runner has (service.validators.ts): any other is refused, as the Runner
// refuses it.
const SERVICE_COMMANDS = ['install', 'uninstall', 'status', 'start', 'stop', 'restart', 'env'];

const service = async (
  command: string,
  set: string[],
  unset: string[],
  json: boolean,
): Promise<void> => {
  if (!SERVICE_COMMANDS.includes(command)) {
    process.stderr.write(`Not a command of the service: ${command}\n`);
    process.exit(1);
  }
  if (command === 'status' && json) {
    const state = read();
    const paired = credentials();
    process.stdout.write(
      `${JSON.stringify({
        installed: state.installed,
        enabled: state.enabled,
        running: alive(state.serving),
        logs: FILES.logs,
        dataDir: DATA_DIR,
        variables: state.variables,
        paired: paired !== null,
        controlPlane: paired?.url ?? null,
        pairedAt: paired ? statSync(FILES.credentials).mtime.toISOString() : null,
        pairingForgotten: existsSync(FILES.forgotten),
      })}\n`,
    );
    return;
  }
  record(
    ['service', command].concat(
      set.flatMap((name) => ['--set', name]),
      unset.flatMap((name) => ['--unset', name]),
    ),
    set,
  );
  if (command === 'stop') {
    write(withService(read(), false, read().variables));
    stopServing();
    process.stdout.write('Stopped: it stays stopped, at login too, until it is started.\n');
    return;
  }
  const variables = read()
    .variables.filter((name) => !unset.includes(name) && !set.includes(name))
    .concat(set);
  write(withService(read(), true, variables));
  if (command === 'restart' || command === 'env') stopServing();
  writeFileSync(FILES.logs, 'The Runner of the e2e spec.\n');
  await startServing();
  process.stdout.write('Started.\n');
};

// The API's commands the Runner has (api-service.validators.ts): any other is refused.
const API_COMMANDS = ['install', 'uninstall', 'status', 'start', 'stop', 'restart'];

const readJson = (path: string): unknown =>
  existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as unknown) : null;

// This machine's API's service, from the files of its folder.
const api = (command: string, json: boolean): void => {
  if (!API_COMMANDS.includes(command)) {
    process.stderr.write(`Not a command of the API's service: ${command}\n`);
    process.exit(1);
  }
  if (command === 'status' && json) {
    const endpoint = readJson(FILES.endpoint) as { url: string; version?: string } | null;
    const failure = readJson(FILES.startFailure);
    const waiting = readJson(FILES.startWaiting);
    process.stdout.write(
      `${JSON.stringify({
        installed: endpoint !== null,
        enabled: endpoint !== null,
        running: endpoint !== null && failure === null,
        logs: FILES.logs,
        url: endpoint?.url ?? null,
        version: endpoint?.version ?? null,
        failure,
        waiting,
      })}\n`,
    );
    return;
  }
  record(['api', command], []);
  if (command === 'start') rmSync(FILES.startFailure, { force: true });
  process.stdout.write('Started.\n');
};

interface FakeSettings {
  harnessPaths: Record<string, string>;
  caches: string[];
  noRead: string[];
  variables: string[];
  linkAllow: string[];
}

const NO_SETTINGS: FakeSettings = {
  harnessPaths: {},
  caches: [],
  noRead: [],
  variables: [],
  linkAllow: [],
};
const LISTS: Readonly<Partial<Record<string, 'caches' | 'noRead' | 'variables' | 'linkAllow'>>> = {
  cache: 'caches',
  'no-read': 'noRead',
  variable: 'variables',
  'link-allow': 'linkAllow',
};
const PATH_WORD = /^([a-z0-9-]+)-path$/;

// One change of them, by its words; null for a word that is no setting.
const changed = (
  settings: FakeSettings,
  words: readonly string[],
  unset: boolean,
): FakeSettings | null => {
  const [word = '', action = '', value = ''] = words;
  const list = LISTS[word];
  const harness = PATH_WORD.exec(word)?.[1];
  if (list !== undefined) {
    const others = settings[list].filter((kept) => kept !== value);
    settings[list] = action === 'add' ? others.concat(value) : others;
    return settings;
  }
  if (harness === undefined) return null;
  delete settings.harnessPaths[harness];
  if (!unset) settings.harnessPaths[harness] = action;
  return settings;
};

// The machine's settings as the Runner's own command reads and writes them (D206).
const config = (words: readonly string[], unset: boolean): void => {
  const settings = (readJson(FILES.settings) ?? NO_SETTINGS) as FakeSettings;
  if (words[0] === 'show') {
    process.stdout.write(`${JSON.stringify(settings)}\n`);
    return;
  }
  const next = changed(settings, words, unset);
  if (next === null) {
    process.stderr.write(`${words.join(' ')} is no setting of this machine\n`);
    process.exit(1);
  }
  record(['config'].concat(words, unset ? ['--unset'] : []), []);
  writeFileSync(FILES.settings, JSON.stringify(next));
  process.stdout.write(`${JSON.stringify(next)}\n`);
};

// The Runner in a terminal's mode, asking the stack's API to be paired as the Runner does
// (POST /api/runner/pairings, then /claim until approved).
const pair = async (url: string): Promise<void> => {
  const asked = (await (
    await fetch(`${url}/api/runner/pairings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: hostname() }),
    })
  ).json()) as { code: string; secret: string; approveUrl: string };
  let status = statusOf('not_paired', { code: asked.code, approveUrl: asked.approveUrl });
  untilStopped(serveSocket(() => status));
  const claim = async (): Promise<void> => {
    const answer = (await (
      await fetch(`${url}/api/runner/pairings/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: asked.secret }),
      })
    ).json()) as { status: string; token?: string };
    if (answer.status === 'paired') {
      mkdirSync(join(DATA_DIR, 'runner'), { recursive: true, mode: 0o700 });
      writeFileSync(FILES.credentials, JSON.stringify({ url, token: answer.token }), {
        mode: 0o600,
      });
      status = statusOf('online', null);
      return;
    }
    setTimeout(() => void claim(), POLL_MS * 2);
  };
  await claim();
};

// The service's --unset names a variable; the settings' is a word alone.
const CONFIG = process.argv[2] === 'config';
const { values, positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  strict: false,
  options: {
    url: { type: 'string' },
    set: { type: 'string', multiple: true },
    json: { type: 'boolean' },
    unset: CONFIG ? { type: 'boolean' } : { type: 'string', multiple: true },
  },
});
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

if (positionals[0] === 'service') {
  await service(
    positionals[1] ?? '',
    strings(values.set),
    strings(values.unset),
    values.json === true,
  );
} else if (CONFIG) {
  config(positionals.slice(1), values.unset === true);
} else if (positionals[0] === 'api') {
  api(positionals[1] ?? '', values.json === true);
} else if (positionals[0] === 'serve' && existsSync(FILES.ends)) {
  process.exit(1);
} else if (positionals[0] === 'serve') {
  untilStopped(serveSocket(() => statusOf('online', null)));
} else if (typeof values.url === 'string') {
  await pair(values.url);
} else {
  process.stderr.write(`The e2e's fake Runner does not run: ${process.argv.slice(2).join(' ')}\n`);
  process.exit(1);
}
