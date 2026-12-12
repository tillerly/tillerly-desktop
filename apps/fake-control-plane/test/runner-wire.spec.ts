import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  runDetailViewSchema,
  runLogViewsSchema,
} from '@tillerly/contracts/runs/views/views.validators';
import { queuedRunViewSchema } from '@tillerly/contracts/runs/runs.validators';
import { RUNNER_REFUSALS } from '@tillerly/runner/protocol/runners/runners.constants';
import { pairingRequestAnswerSchema } from '@tillerly/runner/protocol/runners/runners.validators';
import { startFakeControlPlane } from '../src/fake-control-plane';
import type { FakeControlPlane } from '../src/fake-control-plane.interface';
import { RUNNER_CODES } from '../src/runner/runner.constants';
import { runnerOnAnotherMachineAnswerSchema } from '@tillerly/contracts/runners/runners.validators';
import {
  runJobSchema,
  runnerConfigurationSchema,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import { PLAN_ROW_IDS } from '../src/plans/plans.constants';
import {
  ACME_IDS,
  ACME_TENANT,
  EXAMPLE_MACHINE,
  EXAMPLE_PERSON,
  PERSONAL_TENANT,
} from '../src/world/world.constants';
import { scanViewSchema } from '@tillerly/contracts/projects/projects.validators';
import { workspaceSettingsSchema } from '@tillerly/contracts/settings/settings.validators';
import { harnessViewsSchema } from '@tillerly/contracts/harnesses/harnesses.validators';
import { permissionRequestViewsSchema } from '@tillerly/contracts/permission-requests/permission-requests.validators';
import { EXAMPLE_HARNESS_ID } from '../src/harnesses/harnesses.constants';
import { EXAMPLE_ONE_TIME_CODE } from '../src/people/people.constants';
import { notificationSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import { FakeClient } from './support/fake-client';
import { ACME_API } from './support/support.constants';
import type { HeardEvent } from './support/support.interface';

// The Runner's whole wire on the fake (D172): the pairing and its 409, the stream and its hello, a job
// sent only when the dashboard starts a session or /_control/jobs asks — its tenant named —, the
// run's reports shown on its page, the /mcp relay answered with examples.
//
// No job unasked; Run triage, Start Workflow and a plan's turn each send one, Acme's; a session
// asked offline goes at the hello; the reports shown on the run's page, a late one refused; the 409
// of another machine and `replace`, in the API's words; the machine's facts the person's across
// their tenants and a scan recorded in the tenant that asked, and refused in another person's (each
// watched failing with its rule inverted); what waits and a failed session each naming Acme on the
// app's stream; the relay's tools and a wrong run token; a reported Permission request naming its
// run's actor, slot and tickets; a harness's CLI saved asking the Runner a check and a usage read,
// its default model nothing, no Runner connected no refusal.
const HELLO = { harnesses: [], runs: [] };
const WAIT_MS = 2_000;
const QUIET_MS = 200;
// What a change of the harness's CLI or login asks the Runner again, in order.
const ASKED_AGAIN_EVENTS: readonly string[] = ['check', 'usage'];

let fake: FakeControlPlane;
let client: FakeClient;
let listening: AbortController;
let heard: HeardEvent[];

// The jobs heard so far, read by the protocol's schema with the tenant E adds.
const jobsHeard = () =>
  heard.filter((event) => event.type === 'job').map((event) => runJobSchema.parse(event.data));

const eventually = async (holds: () => boolean): Promise<void> => {
  const deadline = Date.now() + WAIT_MS;
  while (!holds() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 20));
  expect(holds()).toBe(true);
};

// The Runner paired, its stream open and its hello said.
const connected = async (): Promise<void> => {
  await client.pairRunner(EXAMPLE_MACHINE);
  await client.listen('/api/runner/events', heard, listening.signal);
  expect((await client.send('POST', '/api/runner/hello', HELLO, 'runner')).status).toBe(204);
};

beforeEach(async () => {
  fake = await startFakeControlPlane(0);
  client = new FakeClient(`http://127.0.0.1:${fake.port}`);
  listening = new AbortController();
  heard = [];
  await client.signIn(EXAMPLE_PERSON);
});

afterEach(async () => {
  listening.abort();
  await fake.close();
});

describe("the Runner's wire on the fake", () => {
  test('Given a Runner connected, when nothing is asked, then no job is sent', async () => {
    await connected();
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
    expect(jobsHeard()).toEqual([]);
  });

  test("Given a Runner connected, when the dashboard runs a triage, starts a workflow and answers a plan, then each sends one job on the stream, Acme's", async () => {
    await connected();
    const asks = [
      { path: `${ACME_API}/projects/${ACME_IDS.storefront}/triage`, body: {} },
      {
        path: `${ACME_API}/builder-tickets`,
        body: { key: 'ACME-104', projectId: ACME_IDS.storefront },
      },
      {
        path: `${ACME_API}/plans/${ACME_IDS.checkoutPlan}/messages`,
        body: { answers: [{ questionId: PLAN_ROW_IDS.question, answer: '30 days' }] },
      },
    ];
    for (const ask of asks) {
      expect((await client.send('POST', ask.path, ask.body, 'person')).status).toBe(201);
    }
    await eventually(() => jobsHeard().length === asks.length);
    expect(jobsHeard().map((job) => job.tenant)).toEqual(
      asks.map(() => ({ id: ACME_TENANT.id, name: ACME_TENANT.name })),
    );
  });

  test("Given a session asked while no Runner is connected, then it waits, blocked, and its job goes at the Runner's hello", async () => {
    const asked = await client.send('POST', '/_control/jobs', {}, 'anyone');
    const queued = queuedRunViewSchema.parse(await asked.json());
    expect(queued.blockedReason).not.toBeNull();
    await connected();
    await eventually(() => jobsHeard().some((job) => job.runId === queued.id));
  });

  test("Given a job on the stream, when the Runner reports it, then the run's page shows it running, its log and its result", async () => {
    await connected();
    const runId = queuedRunViewSchema.parse(
      await (await client.send('POST', '/_control/jobs', {}, 'anyone')).json(),
    ).id;
    const report = (name: string, body: object) =>
      client.send('POST', `/api/runner/runs/${runId}/${name}`, body, 'runner');
    expect((await report('accepted', {})).status).toBe(204);
    const running = runDetailViewSchema.parse(
      await (await client.send('GET', `${ACME_API}/runs/${runId}`, undefined, 'person')).json(),
    );
    expect(running.status).toBe('running');
    await report('logs', { lines: [{ seq: 2, kind: 'text', message: 'Hello from the Runner' }] });
    await report('result', {
      ended: 'finished',
      result: {
        type: 'result',
        isError: false,
        costUsd: 0.12,
        summary: 'Said hello',
        permissionDenials: [],
      },
      failure: null,
      sessionId: 'session-1',
    });
    const ended = runDetailViewSchema.parse(
      await (await client.send('GET', `${ACME_API}/runs/${runId}`, undefined, 'person')).json(),
    );
    const logs = runLogViewsSchema.parse(
      await (
        await client.send('GET', `${ACME_API}/runs/${runId}/logs`, undefined, 'person')
      ).json(),
    );
    expect([ended.status, ended.summary, ended.costUsd]).toEqual(['succeeded', 'Said hello', 0.12]);
    expect(logs.map((line) => line.message)).toContain('Hello from the Runner');
    // A run that ended moves no more: a late report is a run the Runner may forget.
    expect((await report('accepted', {})).status).toBe(404);
  });

  test('Given a Runner paired, when another machine of the person asks and is approved, then 409 names the first, and replace moves the person there, the first revoked', async () => {
    const first = await client.pairRunner(EXAMPLE_MACHINE);
    const asked = pairingRequestAnswerSchema.parse(
      await (
        await client.send('POST', '/api/runner/pairings', { name: 'acme-desktop' }, 'anyone')
      ).json(),
    );
    const refused = await client.send('PUT', '/api/runners/mine', { code: asked.code }, 'person');
    const body = runnerOnAnotherMachineAnswerSchema.parse(await refused.json());
    expect([refused.status, body.code, body.machine]).toEqual([
      409,
      RUNNER_CODES.onAnotherMachine,
      EXAMPLE_MACHINE,
    ]);
    const moved = await client.send(
      'PUT',
      '/api/runners/mine',
      { code: asked.code, replace: true },
      'person',
    );
    expect(moved.status).toBe(200);
    const stale = await fetch(`${client.base}/api/runner/configuration`, {
      headers: { Authorization: `Bearer ${first}` },
    });
    expect(stale.status).toBe(401);
    expect(((await stale.json()) as { code: string }).code).toBe(RUNNER_REFUSALS.revoked);
  });

  test("Given a person in Acme and in their own tenant (D179), when each tenant's page asks a scan and Acme's sets the folder and the CLI, then each ask names its tenant, the scan is recorded where it was asked, and the machine's facts read the same in both", async () => {
    await connected();
    const own = `/api/tenants/${PERSONAL_TENANT.id}`;
    const folder = '/Users/robin/acme-and-more';
    const cli = '/opt/claude/bin/claude';
    expect((await client.send('POST', `${own}/projects/scan`, {}, 'person')).status).toBe(202);
    expect((await client.send('POST', `${ACME_API}/projects/scan`, {}, 'person')).status).toBe(202);
    await eventually(() => heard.filter((event) => event.type === 'scan').length === 2);
    expect(
      heard
        .filter((event) => event.type === 'scan')
        .map((event) => (event.data as { tenantId: string }).tenantId),
    ).toEqual([PERSONAL_TENANT.id, ACME_TENANT.id]);
    const reported = await client.send(
      'POST',
      '/api/runner/scan',
      {
        askedAt: null,
        tenantId: PERSONAL_TENANT.id,
        scan: { outcome: 'listed', root: folder, repositories: [], inFolder: [] },
      },
      'runner',
    );
    expect(reported.status).toBe(204);
    // Another person's own tenant, which a registration makes: their Runner's scan cannot land there.
    const registered = {
      email: 'alex@acme.example.com',
      name: 'Alex',
      password: 'a long password 1',
    };
    await client.send('POST', '/api/registrations', registered, 'anyone');
    const verified = await client.send(
      'POST',
      '/api/registrations/verify',
      { email: registered.email, code: EXAMPLE_ONE_TIME_CODE, password: registered.password },
      'anyone',
    );
    const alexTenant = ((await verified.json()) as { tenantId: string }).tenantId;
    const elsewhere = await client.send(
      'POST',
      '/api/runner/scan',
      {
        askedAt: null,
        tenantId: alexTenant,
        scan: { outcome: 'listed', root: folder, repositories: [], inFolder: [] },
      },
      'runner',
    );
    expect(elsewhere.status).toBe(404);
    const scanOf = async (base: string) =>
      scanViewSchema.parse(
        await (await client.send('GET', `${base}/projects/scan`, undefined, 'person')).json(),
      );
    expect((await scanOf(own)).result).not.toBeNull();
    expect((await scanOf(ACME_API)).result).toBeNull();
    await client.send('PATCH', `${ACME_API}/workspace`, { reposRoot: folder }, 'person');
    await client.send(
      'PATCH',
      `${ACME_API}/harnesses/${EXAMPLE_HARNESS_ID}/configuration`,
      { binaryPath: cli },
      'person',
    );
    for (const base of [ACME_API, own]) {
      const workspace = workspaceSettingsSchema.parse(
        await (await client.send('GET', `${base}/workspace`, undefined, 'person')).json(),
      );
      const harnesses = harnessViewsSchema.parse(
        await (await client.send('GET', `${base}/harnesses`, undefined, 'person')).json(),
      );
      expect(workspace.reposRoot).toBe(folder);
      expect(harnesses.map((harness) => harness.configuration.binaryPath)).toEqual([cli]);
    }
    const configuration = runnerConfigurationSchema.parse(
      await (await client.send('GET', '/api/runner/configuration', undefined, 'runner')).json(),
    );
    expect(configuration.repositoriesFolder).toBe(folder);
    expect(configuration.harnesses.map((harness) => harness.binaryPath)).toEqual([cli]);
  });

  test("Given a Runner connected, when the person saves the harness's CLI, then the Runner is asked to check it and read the usage; a change of the default model asks nothing; and with no Runner connected the save is not refused", async () => {
    const configurationPath = `${ACME_API}/harnesses/${EXAMPLE_HARNESS_ID}/configuration`;
    const asksHeard = () =>
      heard.filter((event) => ASKED_AGAIN_EVENTS.includes(event.type)).map((event) => event.type);
    expect(
      (
        await client.send(
          'PATCH',
          configurationPath,
          { binaryPath: '/opt/acme/bin/claude' },
          'person',
        )
      ).status,
    ).toBe(200);
    await connected();

    const saved = await client.send(
      'PATCH',
      configurationPath,
      { binaryPath: '/opt/acme/bin/claude-next' },
      'person',
    );
    expect(saved.status).toBe(200);
    await eventually(() => asksHeard().length === ASKED_AGAIN_EVENTS.length);
    expect(asksHeard()).toEqual(ASKED_AGAIN_EVENTS);

    await client.send('PATCH', configurationPath, { defaultModelId: null }, 'person');
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
    expect(asksHeard()).toEqual(ASKED_AGAIN_EVENTS);
  });

  test("Given the Runner app's stream, when it opens and a session of Acme's fails, then what waits and the failure each name Acme", async () => {
    await connected();
    const told: HeardEvent[] = [];
    await client.listen('/api/runner/notifications', told, listening.signal);
    const asked = await client.send('POST', '/_control/jobs', {}, 'anyone');
    const runId = queuedRunViewSchema.parse(await asked.json()).id;
    await eventually(() => jobsHeard().some((job) => job.runId === runId));
    const ended = await client.send(
      'POST',
      `/api/runner/runs/${runId}/result`,
      { ended: 'not_started', reason: 'refused' },
      'runner',
    );
    expect(ended.status).toBeLessThan(300);
    await eventually(() => told.length === 2);
    const notifications = told.map((event) => notificationSchema.parse(event.data));
    expect(notifications.map((notification) => notification.kind)).toEqual([
      'waiting',
      'session_failed',
    ]);
    expect(notifications.map((notification) => notification.tenant)).toEqual([
      { id: ACME_TENANT.id, name: ACME_TENANT.name },
      { id: ACME_TENANT.id, name: ACME_TENANT.name },
    ]);
  });

  test.each([
    ['a triage', { actorType: 'triage' }],
    ['a resolver on a ticket', { actorType: 'resolver', ticketKey: 'ACME-104' }],
  ])(
    "Given %s's session, when its Runner reports a Permission request, then the person's list names that session — its actor, its slot and its tickets, as its run's page does",
    async (_, job) => {
      await connected();
      const runId = queuedRunViewSchema.parse(
        await (await client.send('POST', '/_control/jobs', job, 'anyone')).json(),
      ).id;
      const asked = {
        id: '5d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
        kind: 'destination',
        target: 'registry.example.com:443',
        detail: null,
      };
      expect(
        (
          await client.send(
            'POST',
            `/api/runner/runs/${runId}/permission-requests`,
            asked,
            'runner',
          )
        ).status,
      ).toBe(204);

      const run = runDetailViewSchema.parse(
        await (await client.send('GET', `${ACME_API}/runs/${runId}`, undefined, 'person')).json(),
      );
      const requests = permissionRequestViewsSchema.parse(
        await (
          await client.send(
            'GET',
            `${ACME_API}/permission-requests?runId=${runId}`,
            undefined,
            'person',
          )
        ).json(),
      );
      expect(
        requests.map((request) => [
          request.actorType,
          request.slot,
          request.slotName,
          request.ticketKeys,
        ]),
      ).toEqual([[run.actorType, run.slot, run.slotName, run.ticketKeys]]);
      expect(run.actorType).toBe(job.actorType);
    },
  );

  test("Given a run's session, when it calls the /mcp relay with its run token, then it is answered the triage's tools and their examples; a wrong token is refused", async () => {
    await connected();
    const runId = queuedRunViewSchema.parse(
      await (await client.send('POST', '/_control/jobs', {}, 'anyone')).json(),
    ).id;
    await eventually(() => jobsHeard().some((job) => job.runId === runId));
    const runToken = jobsHeard().find((job) => job.runId === runId)?.secrets.runToken ?? '';
    const call = (message: object, token: string) => client.relay(message, token);
    const listed = (await (
      await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, runToken)
    ).json()) as {
      result: { tools: { name: string }[] };
    };
    expect(listed.result.tools.map((tool) => tool.name)).toEqual([
      'claim_error_signature',
      'report_created_ticket',
    ]);
    const claimed = (await (
      await call(
        {
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'claim_error_signature',
            arguments: { signature: { issueId: 'ISSUE-1' } },
          },
        },
        runToken,
      )
    ).json()) as { result: { isError?: boolean; content: { text: string }[] } };
    expect(claimed.result.isError).toBeUndefined();
    expect(JSON.parse(claimed.result.content[0]?.text ?? '{}')).toEqual({ claimed: true });
    expect(
      (await call({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, 'not-a-run-token')).status,
    ).toBe(401);
    expect(
      (await call({ jsonrpc: '2.0', method: 'notifications/initialized' }, runToken)).status,
    ).toBe(202);
  });
});
