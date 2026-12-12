import { expect, request, type APIRequestContext } from '@playwright/test';
import type { Client } from 'pg';
import { onE2eDatabase } from '../../stack/database';
import { API_URL, DEVELOPER } from '../../stack/stack.constants';
import type {
  ClaimedPairingRow,
  HeardNotification,
  ListedFolderRow,
  ListedWorktreeRow,
  PairingAsked,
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

// A Runner on the member's machine, as the API sees one: it asks to be paired, claims its token once
// its member approved the code, then reports what it lists — the stack runs no Runner process.
export class FakeRunner {
  private token: string | null = null;
  private readonly listening = new AbortController();
  // What its app's stream of notifications pushed, in order.
  readonly heard: HeardNotification[] = [];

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

  // POST /api/runner/scan: what it found in its person's folder, for the tenant named (D175) —
  // the API saves it as their projects there, as it saves an answer to Scan.
  async listFolder({ root, repositories }: ListedFolderRow, tenantId: string): Promise<void> {
    const response = await this.api.post('/api/runner/scan', {
      data: {
        askedAt: null,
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
    void this.read(response).catch(() => undefined);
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
    await this.api.dispose();
  }

  // Each `event: notification` of the stream, its data parsed; a keep-alive comment is no event.
  private async read(response: Response): Promise<void> {
    const decoder = new TextDecoder();
    let text = '';
    const reader = response.body?.getReader();
    for (let chunk = await reader?.read(); chunk && !chunk.done; chunk = await reader?.read()) {
      text += decoder.decode(chunk.value, { stream: true });
      const blocks = text.split('\n\n');
      text = blocks.pop() ?? '';
      blocks
        .map((block) => block.split('\n'))
        .filter((lines) => lines.includes('event: notification'))
        .forEach((lines) =>
          this.heard.push(
            JSON.parse(
              lines
                .filter((line) => line.startsWith('data: '))
                .map((line) => line.slice('data: '.length))
                .join('\n'),
            ) as HeardNotification,
          ),
        );
    }
  }
}
