import { expect, request, type APIRequestContext } from '@playwright/test';
import type { Client } from 'pg';
import { onE2eDatabase } from '../../stack/database';
import { API_URL, DEVELOPER } from '../../stack/stack.constants';
import type {
  AskedPermissionRow,
  ClaimedPairingRow,
  HeardEventData,
  HeardNotification,
  HeardRunnerEvent,
  ListedFolderRow,
  ListedWorktreeRow,
  PairingAsked,
  ReportedRunRow,
  SeededRunner,
} from './support.interface';

// The member's Runner as the specs set it up, the stack running no Runner process: one seeded or
// forgotten in the database, and FakeRunner, which pairs, claims its token and reports over the
// API's routes as a Runner does (D175).
//
// The member's Runner — a person's (D175) —, paired an hour ago, its last hello the one given
// (D117, D137); the Runner they had before is gone.
export const seedDeveloperRunner = (runner: SeededRunner): Promise<void> =>
  onE2eDatabase(async (client) => {
    await forgetRunnersOf(client);
    await client.query(
      `INSERT INTO runners (id, user_id, name, paired_at, last_seen_at, version, protocol_version)
       SELECT 'e2e-runner', u.id, $1, now() - interval '1 hour', now() - interval '1 minute', $2, $3
       FROM users u WHERE u.email = $4`,
      [runner.name, runner.version, runner.protocolVersion, DEVELOPER.email],
    );
  });

// No Runner of the member's: what the other specs expect.
export const forgetDeveloperRunner = (): Promise<void> => onE2eDatabase(forgetRunnersOf);

const forgetRunnersOf = async (client: Client): Promise<void> => {
  await client.query(
    `DELETE FROM runners WHERE user_id IN (SELECT u.id FROM users u WHERE u.email = $1)`,
    [DEVELOPER.email],
  );
};

// The channel's version and the Runner's own a fake Runner says in its hello: the protocol's
// RUNNER_PROTOCOL_VERSION, which the end-to-end tests may not import (`npm run boundaries`).
const RUNNER_WIRE_VERSION = 2;
const FAKE_RUNNER_VERSION = '0.1.0';

// The parts of a block of Server-Sent Events.
const EVENT_LINE = 'event: ';
const DATA_LINE = 'data: ';

// A Runner on the member's machine, as the API sees one: it asks to be paired, claims its token once
// its member approved the code, opens its stream and says hello reporting the runs it holds (D194),
// then reports what it lists and how a run ended — the stack runs no Runner process.
export class FakeRunner {
  private token: string | null = null;
  private readonly listening = new AbortController();
  private readonly linking = new AbortController();
  // What its app's stream of notifications pushed, in order.
  readonly heard: HeardNotification[] = [];
  // What its own stream wrote, in order: jobs, cancels, what a page asked of it.
  readonly events: HeardRunnerEvent[] = [];

  private constructor(private readonly api: APIRequestContext) {}

  static async start(): Promise<FakeRunner> {
    return new FakeRunner(await request.newContext({ baseURL: API_URL }));
  }

  // POST /api/runner/pairings, with its machine's name: the code it prints, the secret it asks with.
  async askToPair(name: string): Promise<PairingAsked> {
    const response = await this.api.post('/api/runner/pairings', { data: { name } });
    expect(response.ok(), `ask to pair: ${await response.text()}`).toBe(true);
    return (await response.json()) as PairingAsked;
  }

  // POST /api/runner/pairings/claim: its token, once its person approved the code; whose Runner it now
  // is, as the claim names them (D175: `personName`).
  async claim({ secret }: PairingAsked): Promise<ClaimedPairingRow> {
    const response = await this.api.post('/api/runner/pairings/claim', { data: { secret } });
    const answer = (await response.json()) as ClaimedPairingRow;
    expect(answer.status, 'claim').toBe('paired');
    this.token = answer.token ?? null;
    return answer;
  }

  // GET /api/runner/configuration with its token: its status, which a Runner revoked is refused (401).
  async configurationStatus(): Promise<number> {
    const response = await this.api.get('/api/runner/configuration', {
      headers: { Authorization: `Bearer ${this.token}` },
    });
    return response.status();
  }

  // GET /api/runner/events with its token, its events read into `events` until disconnect, then
  // POST /api/runner/hello: no harness, the runs it holds — the API follows them again (D194).
  async connect(runs: readonly ReportedRunRow[] = []): Promise<void> {
    const response = await fetch(`${API_URL}/api/runner/events`, {
      headers: { Authorization: `Bearer ${this.token}`, Accept: 'text/event-stream' },
      signal: this.linking.signal,
    });
    expect(response.status, 'the stream of the Runner').toBe(200);
    // Its read ends in an abort at disconnect.
    void this.read(response, (event, data) =>
      this.events.push({ event, data: JSON.parse(data) as HeardEventData }),
    ).catch(() => undefined);
    const hello = await this.api.post('/api/runner/hello', {
      data: {
        harnesses: [],
        runs: Array.from(runs),
        protocolVersion: RUNNER_WIRE_VERSION,
        version: FAKE_RUNNER_VERSION,
        capabilities: [],
      },
      headers: { Authorization: `Bearer ${this.token}` },
    });
    expect(hello.ok(), `hello: ${await hello.text()}`).toBe(true);
  }

  // The data of each event of this name its stream wrote, in order.
  heardOf(event: string): HeardEventData[] {
    return this.events.filter((heard) => heard.event === event).map((heard) => heard.data);
  }

  // Its stream closed, as a Runner stopped closes it.
  disconnect(): void {
    this.linking.abort();
  }

  // POST /api/runner/runs/:id/accepted: the job it heard taken, as a Runner takes it before its
  // session starts — the API's wait for it (JOB_ACCEPT_TIMEOUT_MS) ends. Its body is the empty
  // object the Runner's outbox sends: a POST with no JSON body is refused (JSON_REQUIRED).
  async accepted(runId: string): Promise<void> {
    const response = await this.api.post(`/api/runner/runs/${runId}/accepted`, {
      data: {},
      headers: { Authorization: `Bearer ${this.token}` },
    });
    expect(response.ok(), `the job taken: ${await response.text()}`).toBe(true);
  }

  // POST /api/runner/runs/:id/result: the run stopped, as the member asked (D159: cancelled).
  async stopped(runId: string): Promise<void> {
    const response = await this.api.post(`/api/runner/runs/${runId}/result`, {
      data: {
        ended: 'finished',
        result: null,
        failure: 'Stopped by the member',
        failureKind: 'cancelled',
        sessionId: null,
        sandbox: null,
        refusedFolders: [],
      },
      headers: { Authorization: `Bearer ${this.token}` },
    });
    expect(response.ok(), `the run's result: ${await response.text()}`).toBe(true);
  }

  // POST /api/runner/runs/:id/permission-requests: a session it holds asks its member (D154), as
  // its outbox posts it — the API stores it and announces it (PermissionRequestAsked).
  async askPermission(runId: string, asked: AskedPermissionRow): Promise<void> {
    const response = await this.api.post(`/api/runner/runs/${runId}/permission-requests`, {
      data: asked,
      headers: { Authorization: `Bearer ${this.token}` },
    });
    expect(response.ok(), `ask a permission: ${await response.text()}`).toBe(true);
  }

  // POST /api/runner/scan: what it found in its person's folder, for the tenant named (D175) —
  // the API saves it as their projects there, as it saves an answer to Scan —, answering the ask
  // asked at askedAt (none: a listing nobody asked).
  async listFolder(
    { root, repositories }: ListedFolderRow,
    tenantId: string,
    askedAt: string | null = null,
  ): Promise<void> {
    const response = await this.api.post('/api/runner/scan', {
      data: {
        askedAt,
        tenantId,
        scan: { outcome: 'listed', root, repositories, inFolder: [] },
      },
      headers: { Authorization: `Bearer ${this.token}` },
    });
    expect(response.ok(), `list the folder: ${await response.text()}`).toBe(true);
  }

  // POST /api/runner/worktrees: the worktrees it lists on its machine, asked by nobody.
  async listWorktrees(worktrees: readonly ListedWorktreeRow[]): Promise<void> {
    const response = await this.api.post('/api/runner/worktrees', {
      data: { askedAt: null, worktrees, failure: null, removal: null },
      headers: { Authorization: `Bearer ${this.token}` },
    });
    expect(response.ok(), `list worktrees: ${await response.text()}`).toBe(true);
  }

  // GET /api/runner/notifications with its token, as the Runner app opens it (D158): what it
  // pushes read into heard, until stop.
  async listen(): Promise<void> {
    const response = await fetch(`${API_URL}/api/runner/notifications`, {
      headers: { Authorization: `Bearer ${this.token}`, Accept: 'text/event-stream' },
      signal: this.listening.signal,
    });
    expect(response.status, 'the stream of notifications').toBe(200);
    // Its read ends in an abort at stop.
    void this.read(response, (event, data) => {
      if (event === 'notification') {
        this.heard.push(JSON.parse(data) as HeardNotification);
      }
    }).catch(() => undefined);
  }

  // PUT /api/runner/notification-mutes with its token, as the Runner app writes the member's mutes
  // (D161): the mutes the API kept.
  async mute(muted: readonly string[]): Promise<string[]> {
    const response = await fetch(`${API_URL}/api/runner/notification-mutes`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ muted: Array.from(muted) }),
    });
    expect(response.status).toBe(200);
    return ((await response.json()) as { muted: string[] }).muted;
  }

  async stop(): Promise<void> {
    this.listening.abort();
    this.linking.abort();
    await this.api.dispose();
  }

  // Each named event of a stream, with its data's text; a keep-alive comment is no event.
  private async read(
    response: Response,
    heard: (event: string, data: string) => void,
  ): Promise<void> {
    const decoder = new TextDecoder();
    let text = '';
    const reader = response.body?.getReader();
    for (let chunk = await reader?.read(); chunk && !chunk.done; chunk = await reader?.read()) {
      text += decoder.decode(chunk.value, { stream: true });
      const blocks = text.split('\n\n');
      text = blocks.pop() ?? '';
      blocks
        .map((block) => block.split('\n'))
        .filter((lines) => lines.some((line) => line.startsWith(EVENT_LINE)))
        .forEach((lines) =>
          heard(
            lines.find((line) => line.startsWith(EVENT_LINE))?.slice(EVENT_LINE.length) ?? '',
            lines
              .filter((line) => line.startsWith(DATA_LINE))
              .map((line) => line.slice(DATA_LINE.length))
              .join('\n'),
          ),
        );
    }
  }
}
