import {
  pairingClaimAnswerSchema,
  pairingRequestAnswerSchema,
} from '@tillerly/runner/protocol/runners/runners.validators';
import { RUN_TOKEN_HEADER } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { SIGN_IN_COOKIE } from '../../src/identity/identity.constants';
import type { FakeUser } from '../../src/world/world.interface';
import type { HeardEvent, MetAnswer, RouteExample } from './support.interface';
import type { ExampleCaller } from './support.types';

const JSON_HEADERS = { 'Content-Type': 'application/json' } as const;

// The fake as its tests call it, over HTTP as the dashboard and the Runner do: a person signed in by
// the cookie, a Runner paired by the dashboard's approval and its claim, every answer read whole — a
// stream's status and its first events only.
export class FakeClient {
  private cookie = '';
  private runnerToken = '';

  constructor(readonly base: string) {}

  async signIn(user: FakeUser): Promise<void> {
    const response = await this.post('/api/sign-in', {
      email: user.email,
      password: user.password,
    });
    const set = response.headers.get('set-cookie') ?? '';
    this.cookie = set.split(';')[0] ?? '';
    if (!this.cookie.startsWith(`${SIGN_IN_COOKIE}=`))
      throw new Error(`No sign-in: ${response.status}`);
  }

  // A Runner of the person's paired, as the dashboard approves it: its token kept.
  async pairRunner(name: string): Promise<string> {
    const asked = pairingRequestAnswerSchema.parse(
      await (await this.post('/api/runner/pairings', { name })).json(),
    );
    const approved = await this.send(
      'PUT',
      '/api/runners/mine',
      { code: asked.code, replace: true },
      'person',
    );
    if (!approved.ok)
      throw new Error(`Approval refused: ${approved.status} ${await approved.text()}`);
    const claimed = pairingClaimAnswerSchema.parse(
      await (await this.post('/api/runner/pairings/claim', { secret: asked.secret })).json(),
    );
    if (claimed.status !== 'paired') throw new Error('The pairing was not approved');
    this.runnerToken = claimed.token;
    return claimed.token;
  }

  // The Runner's stream of events, open until the signal aborts: every event heard, in order.
  async listen(path: string, heard: HeardEvent[], signal: AbortSignal): Promise<number> {
    const response = await fetch(`${this.base}${path}`, {
      headers: { Authorization: `Bearer ${this.runnerToken}` },
      signal,
    });
    if (response.body === null) return response.status;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    const read = async (): Promise<void> => {
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        text += decoder.decode(chunk.value, { stream: true });
        const blocks = text.split('\n\n');
        text = blocks.pop() ?? '';
        for (const block of blocks) this.heardOf(block, heard);
      }
    };
    read().catch(() => undefined);
    return response.status;
  }

  // One example's call, as its caller makes it: its status and its body as JSON, or none.
  async call(example: RouteExample): Promise<MetAnswer> {
    const method = example.door.split(' ')[0] ?? 'GET';
    const response = await this.send(method, example.path, example.body, example.as ?? 'person');
    const text = await response.text();
    return { status: response.status, body: text === '' ? null : (JSON.parse(text) as object) };
  }

  // A session's call of the /mcp relay, as its Runner relays it: the Runner's token and the run's.
  relay(message: object, runToken: string): Promise<Response> {
    return fetch(`${this.base}/mcp`, {
      method: 'POST',
      headers: Object.fromEntries(
        Object.entries(this.headersOf('runner', true)).concat([[RUN_TOKEN_HEADER, runToken]]),
      ),
      body: JSON.stringify(message),
    });
  }

  // A stream's call: its status, its body left unread.
  async open(example: RouteExample): Promise<number> {
    const aborted = new AbortController();
    const response = await fetch(`${this.base}${example.path}`, {
      headers: this.headersOf(example.as ?? 'person', false),
      signal: aborted.signal,
    });
    aborted.abort();
    return response.status;
  }

  send(
    method: string,
    path: string,
    body: object | undefined,
    as: ExampleCaller,
  ): Promise<Response> {
    return fetch(`${this.base}${path}`, {
      method,
      headers: this.headersOf(as, body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  private post(path: string, body: object): Promise<Response> {
    return fetch(`${this.base}${path}`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(body),
    });
  }

  private headersOf(as: ExampleCaller, withBody: boolean): Record<string, string> {
    const identity: Record<ExampleCaller, Record<string, string>> = {
      person: { Cookie: this.cookie },
      runner: { Authorization: `Bearer ${this.runnerToken}` },
      anyone: {},
    };
    return Object.fromEntries(
      Object.entries(identity[as]).concat(withBody ? Object.entries(JSON_HEADERS) : []),
    );
  }

  private heardOf(block: string, heard: HeardEvent[]): void {
    const lines = block.split('\n').filter((line) => !line.startsWith(':'));
    const type = lines.find((line) => line.startsWith('event: '))?.slice('event: '.length);
    const data = lines.find((line) => line.startsWith('data: '))?.slice('data: '.length);
    if (type !== undefined && data !== undefined)
      heard.push({ type, data: JSON.parse(data) as object });
  }
}
