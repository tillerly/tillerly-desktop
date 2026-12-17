import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { z } from 'zod';
import { NOTIFICATION_EVENT } from '../../src/notifications/notifications.constants';
import { notificationSchema } from '../../src/notifications/notifications.validators';
import {
  JOB_DESTINATIONS_MAX,
  PERMISSION_REQUESTS_CAPABILITY,
} from '@tillerly/runner/protocol/policies/policies.constants';
import type {
  PermissionAnswer,
  PermissionAsked,
  PermissionKind,
} from '@tillerly/runner/protocol/policies/policies.types';
import { permissionAnsweredSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { ActorType } from '../../src/actors/actors.types';
import { PermissionRequestQueriesService } from '../../src/permission-requests/permission-request-queries.service';
import { PermissionRequestRepository } from '../../src/permission-requests/permission-request.repository';
import { Transactions } from '../../src/prisma/transactions';
import { RunLifecycleRepository } from '../../src/runs/run-lifecycle.repository';
import type { World } from '../isolation/door-proofs';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { permissionRequestOf, planOf, projectOf, runOf } from '../isolation/rows';
import { heldRunOf, runnersOf, type HeldRun, type TestRunner } from '../isolation/runners';
import { arrangeTenants, type Answer, type Tenants } from '../isolation/tenants';

// The Permission requests (D154) on the service started whole over a migrated PostgreSQL
// database: a request posted by the member's Runner for a run it holds, stored once by its id, one
// pending by run, kind and target; answered on the dashboard once, for the session, always — a rule
// of their Policy for the run's agent, in the same transaction — or deny, once, only while pending and
// its run running; closed with its run (RunFinished); the answer pushed to a Runner that said it asks
// (PERMISSION_REQUESTS_CAPABILITY) and sent again at its hello; the Runner app told.
let app: IsolationApp;
let tenants: Tenants;
// One world, whose Runners are paired once (runners_one_paired_per_member).
let world: World;
let runner: TestRunner;

const TRIES = 40;
const TRY_EVERY_MS = 50;
const ASKS = [PERMISSION_REQUESTS_CAPABILITY];
// The callers of a race, at once; and how many times the race with a run's end is run, its window
// being a few milliseconds wide.
const RACERS = 8;
const ROUNDS = 4;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeAll(async () => {
  app = await startIsolationApp();
  tenants = await arrangeTenants(app);
  world = { app, tenants };
  runner = (await runnersOf(world)).developer;
}, 60_000);

afterAll(async () => {
  await app.close();
});

// The dashboard's view of a request, as the test reads it.
const viewSchema = z.object({
  id: z.string(),
  runId: z.string(),
  actorType: z.string(),
  slotName: z.string(),
  ticketKeys: z.array(z.string()),
  kind: z.string(),
  target: z.string(),
  detail: z.string().nullable(),
  status: z.string(),
  answer: z.string().nullable(),
  answeredAt: z.string().nullable(),
  alwaysOffered: z.boolean(),
});
const viewsSchema = z.array(viewSchema);
const refusalSchema = z.object({ code: z.string(), message: z.string() });
const ruleSchema = z.object({ id: z.string(), kind: z.string(), agents: z.array(z.string()) });
const policySchema = z.object({ rules: z.array(z.looseObject({ id: z.string() })) });
const idSchema = z.object({ id: z.string() });

// A running session of the member's on Claude Code, held by their Runner, which is connected
// again holding it — saying it asks unless told otherwise. A resolver's on a project of its
// own (one active per slot), another agent's on a plan.
const sessionOf = async (
  actorType: ActorType,
  capabilities: readonly string[] = ASKS,
): Promise<HeldRun> => {
  const prisma = app.db.prisma;
  const held = await heldRunOf(world, 'developer', {
    actorType,
    harnessKey: 'claude',
    projectId: actorType === 'resolver' ? await projectOf(prisma, tenants.developer) : undefined,
    planId: actorType === 'resolver' ? undefined : await planOf(prisma, tenants.developer),
  });
  await runner.connect([], capabilities);
  return held;
};

// The session cancelled from the dashboard: its end is recorded, and RunFinished appended.
const cancelOf = (runId: string): Promise<Answer> =>
  tenants.developer.caller.call(
    'POST /api/tenants/:tenantId/runs/:id/cancel',
    `/api/tenants/:tenantId/runs/${runId}/cancel`,
  );

// Its Runner reporting it stopped, as a Runner does once told: the API no longer follows it, and the
// run's end is written.
const reportStopped = (runId: string): Promise<Answer> =>
  runner.caller.call('POST /api/runner/runs/:id/result', `/api/runner/runs/${runId}/result`, {
    ended: 'finished',
    result: null,
    failure: 'Cancelled',
    failureKind: 'cancelled',
    sessionId: null,
  });

const stopped = async (runId: string): Promise<void> => {
  await reportStopped(runId);
  runner.drop(runId);
};

const cancelled = async (runId: string): Promise<void> => {
  expect((await cancelOf(runId)).status).toBeLessThan(300);
  await stopped(runId);
};

const askedOf = (kind: PermissionKind, target: string): PermissionAsked => ({
  id: randomUUID(),
  kind,
  target,
  detail: null,
});

const ask = (runId: string, asked: PermissionAsked): Promise<Answer> =>
  runner.caller.call(
    'POST /api/runner/runs/:id/permission-requests',
    `/api/runner/runs/${runId}/permission-requests`,
    asked,
  );

const pending = async () =>
  tenants.developer.caller.read(
    viewsSchema,
    'GET /api/tenants/:tenantId/permission-requests',
    '/api/tenants/:tenantId/permission-requests?status=pending',
  );

// A session's requests, answered or not, as its page reads them.
const ofRun = async (runId: string) =>
  tenants.developer.caller.read(
    viewsSchema,
    'GET /api/tenants/:tenantId/permission-requests',
    `/api/tenants/:tenantId/permission-requests?runId=${runId}`,
  );

const answer = (id: string, given: PermissionAnswer): Promise<Answer> =>
  tenants.developer.caller.call(
    'POST /api/tenants/:tenantId/permission-requests/:id/answer',
    `/api/tenants/:tenantId/permission-requests/${id}/answer`,
    { answer: given },
  );

const codeOf = (answered: Answer): string => refusalSchema.parse(answered.body).code;

const rowOf = (id: string) =>
  app.db.prisma.permissionRequest.findUniqueOrThrow({
    where: { id },
    select: { status: true, answer: true, answeredAt: true },
  });

// The answers the Runner's stream carried since the count given.
const answersHeardSince = (count: number) =>
  runner
    .pushedSince(count, RUNNER_EVENTS.permissionAnswered)
    .map((event) => permissionAnsweredSchema.parse(JSON.parse(event.data)));

// Until the stream carried one more answer than at the count given.
const nextAnswers = async (count: number) => {
  for (let tries = 0; answersHeardSince(count).length === 0 && tries < TRIES; tries += 1) {
    await pause(TRY_EVERY_MS);
  }
  return answersHeardSince(count);
};

// The answers of calls made at once: one that threw is missing, and the count asserted fails.
const answersOf = (settled: readonly PromiseSettledResult<Answer>[]): Answer[] =>
  settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));

// An answer as the race tests compare them: stored, or the status and code it was refused with.
const outcomeOf = (answered: Answer): string =>
  answered.status === 204 ? 'stored' : `${answered.status} ${codeOf(answered)}`;

const pendingCountOf = (runId: string) =>
  app.db.prisma.permissionRequest.count({ where: { runId, status: 'pending' } });

// Until the run has no request pending — its RunFinished closed them —, or the tries are spent: how
// many are left.
const pendingLeftOn = async (runId: string): Promise<number> => {
  let left = await pendingCountOf(runId);
  for (let tries = 0; left > 0 && tries < TRIES; tries += 1) {
    await pause(TRY_EVERY_MS);
    left = await pendingCountOf(runId);
  }
  return left;
};

const runStatusOf = async (runId: string): Promise<string> =>
  (await app.db.prisma.run.findUniqueOrThrow({ where: { id: runId }, select: { status: true } }))
    .status;

// Until the request's row reads the status given.
const statusBecomes = async (id: string, status: string): Promise<string> => {
  let row = await rowOf(id);
  for (let tries = 0; row.status !== status && tries < TRIES; tries += 1) {
    await pause(TRY_EVERY_MS);
    row = await rowOf(id);
  }
  return row.status;
};

describe('A Permission request asked (D154)', () => {
  test('Given a run its Runner holds, when the Runner posts a request, then it is pending, listed with its session — and posted again under its id it is stored once', async () => {
    const run = await sessionOf('resolver');
    const asked = askedOf('command', 'gcloud auth print-access-token --project acme');

    expect((await ask(run.runId, asked)).status).toBe(204);
    expect((await ask(run.runId, asked)).status).toBe(204);

    const listed = (await pending()).filter((view) => view.runId === run.runId);
    expect(listed).toEqual([
      expect.objectContaining({
        id: asked.id,
        actorType: 'resolver',
        slotName: 'Resolver 1',
        ticketKeys: [],
        kind: 'command',
        target: 'gcloud auth print-access-token --project acme',
        status: 'pending',
        answer: null,
        alwaysOffered: true,
      }),
    ]);
    expect(await app.db.prisma.permissionRequest.count({ where: { runId: run.runId } })).toBe(1);
  });

  test('Given a request pending, when the Runner asks the same again under another id, then it is refused PERMISSION_REQUEST_PENDING and nothing is stored', async () => {
    const run = await sessionOf('resolver');
    await ask(run.runId, askedOf('destination', 'localhost:5432'));

    const again = await ask(run.runId, askedOf('destination', 'localhost:5432'));

    expect(again.status).toBe(409);
    expect(codeOf(again)).toBe('PERMISSION_REQUEST_PENDING');
    expect(await app.db.prisma.permissionRequest.count({ where: { runId: run.runId } })).toBe(1);
  });

  test('Given the Runner app listening, when a request is asked, then it hears permission_request: what it asks as the title, its session’s page as the link — beside the summary of what waits, its stream just opened', async () => {
    const run = await sessionOf('planner');
    await runner.listen();
    const since = runner.events.length;

    await ask(run.runId, askedOf('tool', 'mcp__claude_ai_Datadog__search_logs'));

    for (
      let tries = 0;
      !runner
        .pushedSince(since, NOTIFICATION_EVENT)
        .some((event) => event.data.includes('permission_request')) && tries < TRIES;
      tries += 1
    ) {
      await pause(TRY_EVERY_MS);
    }
    expect(
      runner
        .pushedSince(since, NOTIFICATION_EVENT)
        .map((event) => notificationSchema.parse(JSON.parse(event.data)))
        .filter((notification) => notification.kind === 'permission_request'),
    ).toEqual([
      {
        kind: 'permission_request',
        ticketKey: null,
        title: 'mcp__claude_ai_Datadog__search_logs',
        link: `${app.config.dashboardUrl}/t/${tenants.developer.tenantId}/runs/${run.runId}`,
        count: null,
        // Whose work it is (D175): the member's organization.
        tenant: { id: tenants.developer.tenantId, name: expect.any(String) as string },
      },
    ]);
  });
});

describe('A Permission request answered', () => {
  test.each([
    ['once', 'allowed'],
    ['session', 'allowed'],
    ['deny', 'denied'],
  ] as const)(
    'Given a request pending, when it is answered %s, then it is %s with its answer and when, and no longer pending',
    async (given, status) => {
      const run = await sessionOf('resolver');
      const asked = askedOf('command', `gcloud auth print-${given}`);
      await ask(run.runId, asked);

      const answered = await answer(asked.id, given);

      expect(answered.status).toBe(200);
      expect(viewSchema.parse(answered.body)).toMatchObject({ status, answer: given });
      expect(await rowOf(asked.id)).toMatchObject({ status, answer: given });
      expect((await pending()).map((view) => view.id)).not.toContain(asked.id);
    },
  );

  test('Given a request answered, when it is answered again, then it is refused PERMISSION_REQUEST_ANSWERED and keeps its first answer', async () => {
    const run = await sessionOf('resolver');
    const asked = askedOf('command', 'gcloud auth list');
    await ask(run.runId, asked);
    await answer(asked.id, 'once');

    const again = await answer(asked.id, 'deny');

    expect(again.status).toBe(409);
    expect(codeOf(again)).toBe('PERMISSION_REQUEST_ANSWERED');
    expect(await rowOf(asked.id)).toMatchObject({ status: 'allowed', answer: 'once' });
  });

  test('Given a resolver’s command, when it is answered always, then a rule of the member’s Policy lets the Resolver run it, written with the answer', async () => {
    const run = await sessionOf('resolver');
    const command = `kubectl get pods --context acme-${randomUUID().slice(0, 8)}`;
    const asked = askedOf('command', command);
    await ask(run.runId, asked);

    const answered = await answer(asked.id, 'always');

    expect(answered.status).toBe(200);
    const rules = await app.db.prisma.policyRule.findMany({
      where: { memberId: tenants.developer.memberId, target: command },
      select: { kind: true, agents: true, connectorId: true },
    });
    expect(rules).toEqual([{ kind: 'command', agents: ['resolver'], connectorId: null }]);
  });

  test('Given a destination, when it is answered always, then the rule names its host and its port', async () => {
    const run = await sessionOf('resolver');
    const port = 20_000 + Math.floor(Math.random() * 10_000);
    const asked = askedOf('destination', `localhost:${port}`);
    await ask(run.runId, asked);

    expect((await answer(asked.id, 'always')).status).toBe(200);

    expect(
      await app.db.prisma.policyRule.findMany({
        where: { memberId: tenants.developer.memberId, target: `localhost:${port}` },
        select: { kind: true, agents: true },
      }),
    ).toEqual([{ kind: 'destination', agents: ['resolver'] }]);
  });

  test('Given a destination already allowed to the Resolver, when a resolver’s request for it is answered always, then it is answered and the one rule is kept as it is — its collision on policy_rules_member_target_key passed over, the answer’s transaction going on', async () => {
    const port = 20_000 + Math.floor(Math.random() * 10_000);
    await tenants.developer.caller.read(
      ruleSchema,
      'POST /api/tenants/:tenantId/policies/rules',
      '/api/tenants/:tenantId/policies/rules',
      { kind: 'destination', host: 'localhost', port, agents: ['resolver'] },
    );
    const run = await sessionOf('resolver');
    const asked = askedOf('destination', `localhost:${port}`);
    await ask(run.runId, asked);

    expect((await answer(asked.id, 'always')).status).toBe(200);

    expect(
      await app.db.prisma.policyRule.findMany({
        where: { memberId: tenants.developer.memberId, target: `localhost:${port}` },
        select: { kind: true, agents: true },
      }),
    ).toEqual([{ kind: 'destination', agents: ['resolver'] }]);
  });

  test('Given a tool of a custom MCP server of the member’s, already allowed to the Planner, when a resolver’s request for it is answered always, then the one rule is given the Resolver too', async () => {
    const key = `c-${randomUUID().slice(0, 8)}`;
    const connector = await tenants.developer.caller.read(
      idSchema,
      'POST /api/tenants/:tenantId/connectors',
      '/api/tenants/:tenantId/connectors',
      { key, name: `MCP ${key}`, url: `https://mcp.acme.example/${key}`, authScheme: 'bearer' },
    );
    await tenants.developer.caller.read(
      ruleSchema,
      'POST /api/tenants/:tenantId/policies/rules',
      '/api/tenants/:tenantId/policies/rules',
      { kind: 'tool', connectorId: connector.id, tool: 'search', agents: ['planner'] },
    );
    const run = await sessionOf('resolver');
    const asked = askedOf('tool', `mcp__${key}__search`);
    await ask(run.runId, asked);
    expect((await pending()).find((view) => view.id === asked.id)?.alwaysOffered).toBe(true);

    expect((await answer(asked.id, 'always')).status).toBe(200);

    expect(
      await app.db.prisma.policyRule.findMany({
        where: { connectorId: connector.id },
        select: { target: true, agents: true },
      }),
    ).toEqual([{ target: 'search', agents: ['planner', 'resolver'] }]);
  });

  test('Given a tool of no connector of the member’s, when it is read and answered always, then Always is not offered and refused PERMISSION_ALWAYS_NOT_OFFERED, the request still pending', async () => {
    const run = await sessionOf('planner');
    const asked = askedOf('tool', 'mcp__nobody_s_server__drop_everything');
    await ask(run.runId, asked);
    expect((await pending()).find((view) => view.id === asked.id)?.alwaysOffered).toBe(false);

    const answered = await answer(asked.id, 'always');

    expect(answered.status).toBe(409);
    expect(codeOf(answered)).toBe('PERMISSION_ALWAYS_NOT_OFFERED');
    expect(await rowOf(asked.id)).toMatchObject({ status: 'pending', answer: null });
  });

  test('Given a planner’s command, when it is read, then Always is not offered: the Planner runs no command (AGENT_RUNS_NO_COMMAND)', async () => {
    const run = await sessionOf('planner');
    const asked = askedOf('command', 'gcloud auth print-access-token');
    await ask(run.runId, asked);

    expect((await pending()).find((view) => view.id === asked.id)?.alwaysOffered).toBe(false);
  });

  test('Given a request pending, when two answers arrive at once, then exactly one is taken and the other refused', async () => {
    const run = await sessionOf('resolver');
    const asked = askedOf('command', 'gcloud config list');
    await ask(run.runId, asked);

    const answers = await Promise.all([answer(asked.id, 'once'), answer(asked.id, 'deny')]);

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    const taken = answers.find(({ status }) => status === 200);
    const row = await rowOf(asked.id);
    expect(viewSchema.parse(taken?.body).answer).toBe(row.answer);
  });
});

describe('A Permission request whose session ends', () => {
  test('Given a request pending, when its session is cancelled, then it is closed by its RunFinished, no longer listed, and an answer is refused PERMISSION_REQUEST_SESSION_ENDED', async () => {
    const run = await sessionOf('planner');
    const asked = askedOf('tool', 'mcp__claude_ai_Datadog__search_logs');
    await ask(run.runId, asked);

    await cancelled(run.runId);

    expect(await statusBecomes(asked.id, 'closed')).toBe('closed');
    expect((await pending()).map((view) => view.id)).not.toContain(asked.id);
    const answered = await answer(asked.id, 'once');
    expect(answered.status).toBe(409);
    expect(codeOf(answered)).toBe('PERMISSION_REQUEST_SESSION_ENDED');
  });

  test('Given a request pending whose run ended before it was closed, when it is listed, read for a notification and answered, then it is not listed, not told, and refused PERMISSION_REQUEST_SESSION_ENDED, left pending', async () => {
    const run = await sessionOf('planner');
    const asked = askedOf('tool', 'mcp__claude_ai_Datadog__list_monitors');
    await ask(run.runId, asked);
    await app.db.prisma.run.update({
      where: { id: run.runId },
      data: { status: 'succeeded', finishedAt: new Date() },
    });
    runner.drop(run.runId);

    expect((await pending()).map((view) => view.id)).not.toContain(asked.id);
    expect(
      await app
        .get(PermissionRequestQueriesService)
        .pending({ tenantId: tenants.developer.tenantId }, asked.id),
    ).toBeNull();
    const answered = await answer(asked.id, 'session');

    expect(answered.status).toBe(409);
    expect(codeOf(answered)).toBe('PERMISSION_REQUEST_SESSION_ENDED');
    expect(await rowOf(asked.id)).toMatchObject({ status: 'pending', answer: null });
  });

  test('Given a session whose end is written while its Runner still holds it, when it asks, then the refusal names the request, not the session', async () => {
    const run = await sessionOf('resolver');
    await app
      .get(RunLifecycleRepository)
      .cancel({ tenantId: tenants.developer.tenantId }, run.runId, 'Cancelled', new Date());
    const asked = askedOf('command', 'gcloud auth list');

    const refused = refusalSchema.parse((await ask(run.runId, asked)).body);
    await stopped(run.runId);

    expect(refused.code).toBe('PERMISSION_REQUEST_SESSION_ENDED');
    expect(refused.message).toContain(asked.id);
    expect(refused.message).not.toContain(run.runId);
  });

  test('Given a running session, when requests are posted while its end is written, then each is stored or refused PERMISSION_REQUEST_SESSION_ENDED, and none is left pending on the ended run', async () => {
    const lifecycle = app.get(RunLifecycleRepository);
    const tenant = { tenantId: tenants.developer.tenantId };
    for (let round = 0; round < ROUNDS; round += 1) {
      const run = await sessionOf('resolver');
      const asks = Array.from({ length: RACERS }, (_, n) =>
        askedOf('command', `gcloud auth list --round ${round} --racer ${n}`),
      );
      const half = RACERS / 2;
      const asksOf = (some: readonly PermissionAsked[]): Promise<string>[] =>
        some.map(async (asked) => outcomeOf(await ask(run.runId, asked)));

      // The end written as the dispatch writes it, its Runner still followed: every post reaches
      // the database, and races the run's end there.
      const settled = await Promise.allSettled(
        asksOf(asks.slice(0, half))
          .concat(lifecycle.cancel(tenant, run.runId, 'Cancelled', new Date()).then(() => 'ended'))
          .concat(asksOf(asks.slice(half))),
      );
      await stopped(run.runId);

      const outcomes = settled.flatMap((result) =>
        result.status === 'fulfilled' ? [result.value] : [],
      );
      expect(outcomes).toHaveLength(RACERS + 1);
      expect(outcomes[half]).toBe('ended');
      expect(
        outcomes.filter(
          (outcome) =>
            !['ended', 'stored', '409 PERMISSION_REQUEST_SESSION_ENDED'].includes(outcome),
        ),
      ).toEqual([]);
      expect(await runStatusOf(run.runId)).toBe('cancelled');
      expect(await pendingLeftOn(run.runId)).toBe(0);
    }
  });

  test('Given a request stored but not yet committed, when its run’s end is written, then the end waits for it, and its RunFinished closes it', async () => {
    const run = await sessionOf('resolver');
    const asked = askedOf('command', 'gcloud auth list --held-open');
    const lifecycle = app.get(RunLifecycleRepository);
    let open = (): void => undefined;
    let written = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const added = new Promise<void>((resolve) => {
      written = resolve;
    });

    // The post's transaction held open once the request is written, as a slow commit would be.
    const asking = app.get(Transactions).run(async () => {
      const outcome = await app.get(PermissionRequestRepository).add({ runId: run.runId, asked });
      written();
      await gate;
      return outcome;
    });
    await added;
    const ending = lifecycle.cancel(
      { tenantId: tenants.developer.tenantId },
      run.runId,
      'Cancelled',
      new Date(),
    );
    await pause(TRY_EVERY_MS * 4);
    open();

    expect(await asking).toBe('added');
    await ending;
    await stopped(run.runId);
    expect(await runStatusOf(run.runId)).toBe('cancelled');
    expect(await statusBecomes(asked.id, 'closed')).toBe('closed');
  });

  test('Given a run that ended, when its Runner posts a request for it, then it is refused as a run the API does not follow, nothing stored', async () => {
    const run = await sessionOf('planner');
    await cancelled(run.runId);

    const asked = await ask(run.runId, askedOf('command', 'gcloud auth list'));

    expect(asked.status).toBe(404);
    expect(codeOf(asked)).toBe('RUNNER_RUN_UNKNOWN');
    expect(await app.db.prisma.permissionRequest.count({ where: { runId: run.runId } })).toBe(0);
  });
});

describe('Posts and answers at once', () => {
  test('Given a request, when its Runner posts it many times at once under its one id, then it is stored once and every post is told 204', async () => {
    const run = await sessionOf('resolver');
    const asked = askedOf('command', 'gcloud auth print-access-token --racers');

    const answers = answersOf(
      await Promise.allSettled(Array.from({ length: RACERS }, () => ask(run.runId, asked))),
    );

    expect(answers.map(outcomeOf)).toEqual(Array.from({ length: RACERS }, () => 'stored'));
    expect(await app.db.prisma.permissionRequest.count({ where: { runId: run.runId } })).toBe(1);
  });

  test('Given a run, when requests of the same kind and target are posted at once under different ids, then one is stored and the others refused PERMISSION_REQUEST_PENDING', async () => {
    const run = await sessionOf('resolver');

    const answers = answersOf(
      await Promise.allSettled(
        Array.from({ length: RACERS }, () =>
          ask(run.runId, askedOf('destination', 'db.acme.example:5432')),
        ),
      ),
    );

    expect(answers.map(outcomeOf).sort()).toEqual(
      Array.from({ length: RACERS - 1 }, () => '409 PERMISSION_REQUEST_PENDING').concat('stored'),
    );
    expect(await app.db.prisma.permissionRequest.count({ where: { runId: run.runId } })).toBe(1);
  });

  test('Given a planner’s and a resolver’s requests for one tool of a custom MCP server, when both are answered always at once, then one rule gives it to both agents', async () => {
    const key = `r-${randomUUID().slice(0, 8)}`;
    const connector = await tenants.developer.caller.read(
      idSchema,
      'POST /api/tenants/:tenantId/connectors',
      '/api/tenants/:tenantId/connectors',
      { key, name: `MCP ${key}`, url: `https://mcp.acme.example/${key}`, authScheme: 'bearer' },
    );
    const planner = await sessionOf('planner');
    const resolver = await sessionOf('resolver');
    const asks = [askedOf('tool', `mcp__${key}__search`), askedOf('tool', `mcp__${key}__search`)];
    await ask(planner.runId, asks[0]);
    await ask(resolver.runId, asks[1]);

    const answers = answersOf(
      await Promise.allSettled(asks.map((asked) => answer(asked.id, 'always'))),
    );

    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    const rules = await app.db.prisma.policyRule.findMany({
      where: { connectorId: connector.id },
      select: { target: true, agents: true },
    });
    expect(rules.map((rule) => ({ target: rule.target, agents: rule.agents.sort() }))).toEqual([
      { target: 'search', agents: ['planner', 'resolver'] },
    ]);
  });

  test('Given a Policy one destination short of full, when requests for two destinations are answered always at once, then one rule is written and the other refused POLICY_FULL, its request still pending', async () => {
    const { tenantId, memberId } = tenants.developer;
    const prisma = app.db.prisma;
    const suffix = `.full-${randomUUID().slice(0, 8)}.acme.example:443`;
    const held = await prisma.policyRule.count({ where: { memberId, kind: 'destination' } });
    await prisma.policyRule.createMany({
      data: Array.from({ length: JOB_DESTINATIONS_MAX - 1 - held }, (_, n) => ({
        tenantId,
        memberId,
        kind: 'destination' as const,
        target: `filler-${n}${suffix}`,
        agents: ['resolver' as const],
      })),
    });
    try {
      const run = await sessionOf('resolver');
      const asks = ['east', 'west'].map((host) => askedOf('destination', `${host}${suffix}`));
      for (const asked of asks) {
        await ask(run.runId, asked);
      }

      const answers = answersOf(
        await Promise.allSettled(asks.map((asked) => answer(asked.id, 'always'))),
      );

      expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
      expect(answers.filter(({ status }) => status === 400).map(codeOf)).toEqual(['POLICY_FULL']);
      expect(await prisma.policyRule.count({ where: { memberId, kind: 'destination' } })).toBe(
        JOB_DESTINATIONS_MAX,
      );
      const refused = asks.filter((_, index) => answers[index].status === 400);
      expect(await Promise.all(refused.map((asked) => rowOf(asked.id)))).toEqual([
        { status: 'pending', answer: null, answeredAt: null },
      ]);
    } finally {
      await prisma.policyRule.deleteMany({ where: { memberId, target: { endsWith: suffix } } });
    }
  });
});

describe('A session’s requests on its page', () => {
  test('Given a session with a request answered and one pending, when its requests are read by its run, then both are listed oldest first, and another session’s are not', async () => {
    const run = await sessionOf('resolver');
    const other = await sessionOf('planner');
    const answered = askedOf('command', 'gcloud auth list --page');
    const waiting = askedOf('destination', 'localhost:6543');
    await ask(run.runId, answered);
    await answer(answered.id, 'once');
    await ask(run.runId, waiting);
    await ask(other.runId, askedOf('tool', 'mcp__claude_ai_Datadog__search_logs'));

    expect((await ofRun(run.runId)).map((view) => [view.id, view.status])).toEqual([
      [answered.id, 'allowed'],
      [waiting.id, 'pending'],
    ]);
  });

  test('Given a session that ended with a request unanswered, when its requests are read by its run, then it is listed closed', async () => {
    const run = await sessionOf('planner');
    const asked = askedOf('tool', 'mcp__claude_ai_Datadog__list_monitors');
    await ask(run.runId, asked);
    await cancelled(run.runId);
    await statusBecomes(asked.id, 'closed');

    expect((await ofRun(run.runId)).map((view) => [view.id, view.status])).toEqual([
      [asked.id, 'closed'],
    ]);
  });

  test('Given a teammate’s session with a request, when the member reads it by its run, then nothing is listed', async () => {
    const prisma = app.db.prisma;
    const teammate = tenants.teammate;
    const runId = await runOf(prisma, teammate, {
      actorType: 'planner',
      status: 'running',
      planId: await planOf(prisma, teammate),
    });
    await permissionRequestOf(prisma, teammate, { runId, target: 'gcloud auth print-teammate' });

    expect(await ofRun(runId)).toEqual([]);
  });

  test('Given neither a status nor a run, when the requests are read, then the read is refused 400', async () => {
    const refused = await tenants.developer.caller.call(
      'GET /api/tenants/:tenantId/permission-requests',
      '/api/tenants/:tenantId/permission-requests',
    );

    expect(refused.status).toBe(400);
  });
});

describe('The answer on the Runner’s stream', () => {
  test('Given a Runner that said it asks, when a request is answered, then its stream carries permission-answered: the run, the request and the answer', async () => {
    const run = await sessionOf('resolver');
    const asked = askedOf('command', 'gcloud auth print-identity-token');
    await ask(run.runId, asked);
    const since = runner.events.length;

    await answer(asked.id, 'session');

    expect(await nextAnswers(since)).toEqual([
      { runId: run.runId, requestId: asked.id, answer: 'session' },
    ]);
  });

  test('Given a Runner older than the capability, when a request of its run is answered, then its stream carries nothing', async () => {
    const run = await sessionOf('resolver', []);
    const asked = askedOf('command', 'gcloud projects list');
    await ask(run.runId, asked);
    const since = runner.events.length;

    expect((await answer(asked.id, 'once')).status).toBe(200);

    await pause(TRY_EVERY_MS * 8);
    expect(answersHeardSince(since)).toEqual([]);
  });

  test('Given an answer given while the Runner did not hear it, when the Runner says hello again with the capability, then the answer is sent again for the run it holds', async () => {
    const run = await sessionOf('resolver', []);
    const asked = askedOf('command', 'gcloud auth configure-docker');
    await ask(run.runId, asked);
    await answer(asked.id, 'deny');
    const since = runner.events.length;

    await runner.connect([], ASKS);

    expect(
      (await nextAnswers(since)).filter((answered) => answered.requestId === asked.id),
    ).toEqual([{ runId: run.runId, requestId: asked.id, answer: 'deny' }]);
  });
});

describe('Always and the Policies page (D154, D155)', () => {
  test('Given a command answered always, when the member reads their Policy, then its rule is there', async () => {
    const run = await sessionOf('resolver');
    const command = `gcloud auth print-access-token --account dev-${randomUUID().slice(0, 8)}`;
    const asked = askedOf('command', command);
    await ask(run.runId, asked);
    await answer(asked.id, 'always');

    const policy = await tenants.developer.caller.read(
      policySchema,
      'GET /api/tenants/:tenantId/policies',
      '/api/tenants/:tenantId/policies',
    );

    expect(JSON.stringify(policy.rules)).toContain(command);
  });
});

describe('The rules the migration writes by hand', () => {
  const answered = new Date();

  test.each([
    [
      'permission_requests_answer_check',
      'a request allowed with no answer',
      { status: 'allowed', answer: null, answeredAt: null },
    ],
    [
      'permission_requests_answer_check',
      'a request denied by once',
      { status: 'denied', answer: 'once', answeredAt: answered },
    ],
    [
      'permission_requests_answer_check',
      'a request closed with an answer',
      { status: 'closed', answer: 'deny', answeredAt: answered },
    ],
    [
      'permission_requests_answered_at_check',
      'an answer with no time',
      { status: 'allowed', answer: 'session', answeredAt: null },
    ],
  ] as const)(
    'Given a request pending, when %s refuses %s, then PostgreSQL refuses it by name',
    async (name, _write, data) => {
      const run = await sessionOf('planner');
      const asked = askedOf('tool', `mcp__acme__${randomUUID().slice(0, 8)}`);
      await ask(run.runId, asked);

      await expect(
        app.db.prisma.permissionRequest.update({ where: { id: asked.id }, data }),
      ).rejects.toThrow(`violates check constraint "${name}"`);
    },
  );

  test('Given a request pending, when another pending one of the same run, kind and target is written, then permission_requests_one_pending refuses it; once answered, another may be asked', async () => {
    const run = await sessionOf('planner');
    const asked = askedOf('tool', 'mcp__acme__export');
    await ask(run.runId, asked);
    const again = () =>
      app.db.prisma.permissionRequest.create({
        data: {
          id: randomUUID(),
          tenantId: tenants.developer.tenantId,
          memberId: tenants.developer.memberId,
          runId: run.runId,
          kind: 'tool',
          target: 'mcp__acme__export',
        },
      });

    await expect(again()).rejects.toThrow('permission_requests_one_pending');
    await answer(asked.id, 'once');
    await expect(again()).resolves.toMatchObject({ status: 'pending' });
  });
});
