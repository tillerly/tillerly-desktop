import { randomBytes, randomUUID } from 'node:crypto';
import type { HarnessReport } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { RUNNER_PROTOCOL_VERSION } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { RunnerCapability } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { SecretTokenUtils } from '../../src/common/utils/secret-token.utils';
import { DEFAULT_HARNESS_KEY } from '../../src/harnesses/harnesses.constants';
import type { DoorBodyOf } from './door-bodies';
import { ofEachParty, type Party, type World } from './door-proofs';
import { projectOf, runOf, type RunRow } from './rows';
import { Caller, type Answer, type Person } from './tenants';

// The members' Runners of the audit: each party's paired directly, as a pairing leaves it, with
// a token the test holds — the Runner's process stood in by a client of its side of the API, which
// opens its stream, reads what the stream pushes, says hello with the runs it holds and reports.
// Paired once per file: a member has one paired Runner (runners_one_paired_per_member).

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// The members' Runners of the isolation audit (D121): each party's paired directly with a token the
// test holds, its process stood in by a client of the Runner's side of the API — its stream opened
// and read, its hello with the runs it holds, its reports.
//
// One event the API pushed on a Runner's stream: its name and its data, as the JSON text it came in.
export interface PushedEvent {
  type: string;
  data: string;
}

// A run a Runner holds, with the run token the API issued for it (reportedRunSchema).
export interface HeldRun {
  runId: string;
  runToken: string;
}

const TRIES = 40;
const TRY_EVERY_MS = 50;

// The events of a Server-Sent Events text, as Nest writes them: `event:` and `data:` lines, a blank
// line between two events.
const eventsOf = (text: string): PushedEvent[] =>
  text
    .split('\n\n')
    .map((block) => block.split('\n'))
    .map((lines) => ({
      type:
        lines
          .find((line) => line.startsWith('event:'))
          ?.slice(6)
          .trim() ?? 'message',
      data:
        lines
          .find((line) => line.startsWith('data:'))
          ?.slice(5)
          .trim() ?? '',
    }))
    .filter(({ data }) => data !== '');

export class TestRunner {
  readonly caller: Caller;
  // Every event its streams pushed, in order.
  readonly events: PushedEvent[] = [];
  private readonly held = new Map<string, string>();
  private stream: AbortController | null = null;

  constructor(
    private readonly world: World,
    readonly person: Person,
    readonly name: string,
    private readonly token: string,
  ) {
    this.caller = new Caller(world.app, { bearer: token });
  }

  // The runs it holds, as its hello reports them.
  heldRuns(): HeldRun[] {
    return [...this.held].map(([runId, runToken]) => ({ runId, runToken }));
  }

  hold(run: HeldRun): void {
    this.held.set(run.runId, run.runToken);
  }

  // A run it no longer holds: its result was reported.
  drop(runId: string): void {
    this.held.delete(runId);
  }

  // Its stream opened again — the one before closed first, as a Runner that lost its connection —,
  // what it pushes read into events. The API keeps one stream per member: until it saw the one
  // before close, it refuses the next (RUNNER_ALREADY_CONNECTED).
  async open(): Promise<void> {
    this.stream?.abort();
    for (let tries = 0; tries < TRIES; tries += 1) {
      const stream = new AbortController();
      const response = await fetch(`${this.world.app.base}/api/runner/events`, {
        headers: { authorization: `Bearer ${this.token}`, accept: 'text/event-stream' },
        signal: stream.signal,
      });
      if (response.status === 200 && response.body !== null) {
        this.stream = stream;
        this.read(response.body);
        return;
      }
      await response.text();
      await pause(TRY_EVERY_MS);
    }
    throw new Error(`The stream of ${this.person.email}'s Runner was refused`);
  }

  // Its Runner app's stream of notifications (D158), opened with the same token beside the
  // jobs' one, never refused as a second connection: what it pushes read into events.
  async listen(): Promise<void> {
    const response = await fetch(`${this.world.app.base}/api/runner/notifications`, {
      headers: { authorization: `Bearer ${this.token}`, accept: 'text/event-stream' },
    });
    if (response.status !== 200 || response.body === null) {
      throw new Error(`The notifications of ${this.person.email} answered ${response.status}`);
    }
    this.read(response.body);
  }

  // Its hello on the stream just opened, with the runs, the report of its harnesses and the
  // capabilities given (D137): answered once the API holds the stream (RUNNER_NOT_CONNECTED until
  // then).
  async hello(
    runs: readonly HeldRun[] = this.heldRuns(),
    harnesses: readonly HarnessReport[] = [],
    capabilities: readonly RunnerCapability[] = [],
  ): Promise<Answer> {
    const body: DoorBodyOf<'POST /api/runner/hello'> = {
      harnesses: [...harnesses],
      runs: [...runs],
      protocolVersion: RUNNER_PROTOCOL_VERSION,
      capabilities: Array.from(capabilities),
      version: '1.0.0',
    };
    let answer = await this.caller.call('POST /api/runner/hello', '/api/runner/hello', body);
    for (let tries = 0; answer.status === 409 && tries < TRIES; tries += 1) {
      await pause(TRY_EVERY_MS);
      answer = await this.caller.call('POST /api/runner/hello', '/api/runner/hello', body);
    }
    return answer;
  }

  // Connected: its stream opened again and its hello said with every run it holds, which the API
  // follows from then on, and the report of its harnesses and the capabilities given.
  async connect(
    harnesses: readonly HarnessReport[] = [],
    capabilities: readonly RunnerCapability[] = [],
  ): Promise<void> {
    await this.open();
    const answer = await this.hello(this.heldRuns(), harnesses, capabilities);
    if (answer.status !== 204) {
      throw new Error(`The hello answered ${answer.status}: ${JSON.stringify(answer.body)}`);
    }
  }

  // Once its streams pushed the value: what the API pushes behind an answer or a tick comes a moment
  // later.
  async heard(value: string): Promise<void> {
    for (let tries = 0; tries < TRIES; tries += 1) {
      if (JSON.stringify(this.events).includes(value)) {
        return;
      }
      await pause(TRY_EVERY_MS);
    }
    throw new Error(`The Runner of ${this.person.email} never heard ${value}`);
  }

  // The events pushed since the count given, of a type.
  pushedSince(count: number, type: string): PushedEvent[] {
    return this.events.slice(count).filter((event) => event.type === type);
  }

  private read(body: ReadableStream<Uint8Array>): void {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    void (async () => {
      for (let read = await reader.read(); !read.done; read = await reader.read()) {
        text += decoder.decode(read.value, { stream: true });
        const end = text.lastIndexOf('\n\n');
        this.events.push(...eventsOf(text.slice(0, end + 2)));
        text = text.slice(end + 2);
      }
    })().catch(() => undefined);
  }
}

const runners = new WeakMap<World, Promise<Record<Party, TestRunner>>>();

// A Runner is a person's (D175): where a world names one person twice — the member in their
// organization and in their own tenant —, both are given the same Runner, its name and its token.
interface PairedToken {
  name: string;
  token: string;
}
const pairedOfPeople = new WeakMap<World, Map<string, Promise<PairedToken>>>();

const pairRunner = async (world: World, person: Person): Promise<TestRunner> => {
  const ofWorld = pairedOfPeople.get(world) ?? new Map<string, Promise<PairedToken>>();
  pairedOfPeople.set(world, ofWorld);
  const paired = ofWorld.get(person.userId) ?? pairPerson(world, person);
  ofWorld.set(person.userId, paired);
  const { name, token } = await paired;
  return new TestRunner(world, person, name, token);
};

const pairPerson = async (world: World, person: Person): Promise<PairedToken> => {
  const { app } = world;
  const token = randomBytes(32).toString('base64url');
  const name = `machine-of-${person.email}-${randomUUID().slice(0, 8)}`;
  await app.db.prisma.runner.create({
    data: {
      userId: person.userId,
      name,
      tokenHash: new SecretTokenUtils().hashOf(token, app.config.tokenKey, 'hex'),
      pairedAt: new Date(),
    },
    select: { id: true },
  });
  return { name, token };
};

// Each party's Runner, paired — not connected: a case connects the ones it needs.
export const runnersOf = (world: World): Promise<Record<Party, TestRunner>> => {
  const paired =
    runners.get(world) ?? ofEachParty((party) => pairRunner(world, world.tenants[party]));
  runners.set(world, paired);
  return paired;
};

// A run of the person's their Runner holds, running, with the hash of its token in its row as a
// dispatch leaves it (D94): followed by the API — its reports taken, its token opening the workflow
// MCP server — once their Runner's next hello reports it (RunReconciliationService).
export const heldRunOf = async (
  world: World,
  party: Party,
  row: Omit<RunRow, 'status'>,
): Promise<HeldRun> => {
  const runner = (await runnersOf(world))[party];
  const runToken = randomBytes(32).toString('base64url');
  const runId = await runOf(world.app.db.prisma, world.tenants[party], {
    ...row,
    status: 'running',
    runTokenHash: new SecretTokenUtils().hashOf(runToken, world.app.config.tokenKey, 'hex'),
  });
  const held = { runId, runToken };
  runner.hold(held);
  return held;
};

// The catalogue's default harness, selected by the party as the Harness page selects it: its id.
export const selectedHarnessOf = async (world: World, party: Party): Promise<string> => {
  const { id } = await world.app.db.prisma.harness.findUniqueOrThrow({
    where: { key: DEFAULT_HARNESS_KEY },
    select: { id: true },
  });
  await world.tenants[party].caller.ok(
    'POST /api/tenants/:tenantId/harnesses/:id/select',
    `/api/tenants/:tenantId/harnesses/${id}/select`,
  );
  return id;
};

// The claude.ai connector of Atlassian, as `claude mcp list` names it.
const ATLASSIAN_CLAUDE_AI_SERVER = 'claude.ai Atlassian';

// A project of the party's whose triage starts at once (D48): enabled, with its Tickets and its Logs
// — read with a Datadog credential of theirs, which the job carries —, the harness selected;
// their Runner connected, reporting it ready with the MCP server the Tickets name. Answers the
// project and the credential's key.
export const triageableOf = async (world: World, party: Party) => {
  const { app, tenants } = world;
  const person = tenants[party];
  const prisma = app.db.prisma;
  const connectorOf = (key: string) =>
    prisma.connector.findUniqueOrThrow({
      where: { memberId_key: { memberId: person.memberId, key } },
      select: { id: true },
    });
  const [datadog, jira] = await Promise.all([connectorOf('datadog'), connectorOf('jira')]);
  const apiKey = unique(`dd-key-of-${party}`);
  await person.caller.ok(
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${datadog.id}/credential`,
    {
      label: unique('datadog'),
      apiKey,
      applicationKey: unique(`dd-app-of-${party}`),
    },
  );
  await person.caller.ok(
    'PATCH /api/tenants/:tenantId/connectors/:id',
    `/api/tenants/:tenantId/connectors/${datadog.id}`,
    {
      authMode: 'credential',
    },
  );
  const projectId = await projectOf(prisma, person);
  await prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
  await prisma.projectConnector.createMany({
    data: [
      { projectId, role: 'logs', connectorId: datadog.id },
      { projectId, role: 'tickets', connectorId: jira.id, projectKey: 'ACME' },
    ],
  });
  // The Atlassian MCP server authorized in the harness as a claude.ai connector, the only kind its
  // sessions load (D182): the triage reads its Tickets through it.
  const atlassian = await connectorOf('atlassian');
  await person.caller.ok(
    'PATCH /api/tenants/:tenantId/connectors/:id',
    `/api/tenants/:tenantId/connectors/${atlassian.id}`,
    {
      authMode: 'harness',
      harnessServerName: ATLASSIAN_CLAUDE_AI_SERVER,
    },
  );
  const harness: HarnessReport = {
    key: DEFAULT_HARNESS_KEY,
    binaryPath: '/opt/claude',
    version: '2.0.0',
    ok: true,
    message: '',
    servers: [{ name: ATLASSIAN_CLAUDE_AI_SERVER, status: 'connected' }],
    checkedAt: new Date().toISOString(),
  };
  await selectedHarnessOf(world, party);
  await (await runnersOf(world))[party].connect([harness]);
  return { projectId, apiKey };
};
