import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createPerson } from '../integration/tenant-rows';
import { z } from 'zod';
import type { RunLogLine } from '@tillerly/runner/protocol/runs/runs.interface';
import { RUNNER_LOG_BATCH_LINES } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { World } from '../isolation/door-proofs';
import { startIsolationApp, type SentStatement } from '../isolation/isolation-app';
import {
  deniedToolOf,
  permissionRequestOf,
  planOf,
  planRowsOf,
  projectOf,
  refusedHostOf,
  runOf,
} from '../isolation/rows';
import { heldRunOf, runnersOf } from '../isolation/runners';
import type { DoorName } from '../isolation/doors';
import { arrangeTenants, type Caller, type Person } from '../isolation/tenants';

// The statement budget (D122): what the hottest requests send PostgreSQL, counted on the service as
// main.ts starts it, so that a statement per row of a list — an N+1 — fails here before a load test
// measures it. A request is called once to warm what it
// reads once per process, then counted.

let world: World;

beforeAll(async () => {
  const app = await startIsolationApp();
  world = { app, tenants: await arrangeTenants(app) };
}, 60_000);

afterAll(async () => {
  await world.app.close();
});

const QUIET_MS = 150;

// What GET /api/me may send: the guard's read of the sign-in, and the one of who is asking. Outside
// a tenant, the guard reads no member (D174).
const ME_BUDGET = 2;

// Once the service sent nothing for a while: what a connection or an earlier answer started behind
// it (the reconciliation of a hello) is not counted as the next request's.
const quiet = async (): Promise<void> => {
  for (let sent = -1; sent !== world.app.statements.sent;) {
    sent = world.app.statements.sent;
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
  }
};

// The statements one request sent, once its answer came back.
const statementsOf = async (request: () => Promise<unknown>): Promise<number> => {
  await request();
  await quiet();
  const before = world.app.statements.sent;
  await request();
  return world.app.statements.sent - before;
};

const plansOf = (caller: Caller) => () =>
  caller.ok('GET /api/tenants/:tenantId/plans', '/api/tenants/:tenantId/plans');

// The statements one request sent, with their text, once its answer came back.
const statementsSentBy = async (request: () => Promise<unknown>): Promise<SentStatement[]> => {
  await request();
  await quiet();
  const before = world.app.statements.sent;
  await request();
  return world.app.statements.recent.slice(-(world.app.statements.sent - before));
};

// A node of the plan PostgreSQL makes of a statement (EXPLAIN (FORMAT JSON)): the fields read here.
interface QueryPlanNode {
  'Node Type': string;
  'Relation Name'?: string;
  'Index Name'?: string;
  Plans?: QueryPlanNode[];
}

const queryPlanNodeSchema: z.ZodType<QueryPlanNode> = z.lazy(() =>
  z.object({
    'Node Type': z.string(),
    'Relation Name': z.string().optional(),
    'Index Name': z.string().optional(),
    Plans: z.array(queryPlanNodeSchema).optional(),
  }),
);

const explainSchema = z.array(
  z.object({ 'QUERY PLAN': z.array(z.object({ Plan: queryPlanNodeSchema })) }),
);

// The values Prisma sent with a statement, as its query event writes them.
const paramsSchema = z.array(z.union([z.string(), z.number(), z.boolean(), z.null()]));

// The plan PostgreSQL makes of a statement the service sent, with its values. Sequential scans are
// off: a test's few rows would otherwise be read whole whatever the indexes, as a real organization's
// thousands are not.
const queryPlanOf = ({ query, params }: SentStatement): Promise<QueryPlanNode> =>
  world.app.db.prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET LOCAL enable_seqscan = off');
    const rows = await tx.$queryRawUnsafe<unknown>(
      `EXPLAIN (FORMAT JSON) ${query}`,
      ...paramsSchema.parse(JSON.parse(params)),
    );
    return explainSchema.parse(rows)[0]['QUERY PLAN'][0].Plan;
  });

// The nodes from the top of a plan down to the first that reads the table, outer side first.
const pathTo = (node: QueryPlanNode, table: string): QueryPlanNode[] | null => {
  if (node['Relation Name'] === table) {
    return [node];
  }
  for (const child of node.Plans ?? []) {
    const below = pathTo(child, table);
    if (below) {
      return [node, ...below];
    }
  }
  return null;
};

// A list of the dashboard read by pages, in an order an index of its table holds.
interface OrderedList {
  door: Extract<DoorName, `GET ${string}`>;
  path: string;
  table: string;
  index: string;
}

const ORDERED_LISTS: OrderedList[] = [
  {
    door: 'GET /api/tenants/:tenantId/runs',
    path: '/api/tenants/:tenantId/runs',
    table: 'runs',
    index: 'runs_tenant_id_queued_at_id_idx',
  },
  {
    door: 'GET /api/tenants/:tenantId/triages',
    path: '/api/tenants/:tenantId/triages',
    table: 'runs',
    index: 'runs_tenant_id_queued_at_id_idx',
  },
  {
    door: 'GET /api/tenants/:tenantId/plans',
    path: '/api/tenants/:tenantId/plans',
    table: 'plans',
    index: 'plans_tenant_id_updated_at_id_idx',
  },
];

// A batch of a Runner's lines, numbered after the ones it sent before.
let lastSeq = 0;
const batchOf = (count: number): RunLogLine[] =>
  Array.from({ length: count }, () => {
    lastSeq += 1;
    return { seq: lastSeq, kind: 'text', message: `Line ${lastSeq}` };
  });

describe('The statement budget of the hottest requests (D122), on the service started whole', () => {
  test('Given a member signed in, when the dashboard asks who is asking, then the request sends at most 2 statements: the sign-in and who they are — no member, outside a tenant', async () => {
    // given
    const { developer } = world.tenants;

    // when
    const sent = await statementsOf(() => developer.caller.ok('GET /api/me', '/api/me'));

    // then: its use was written by the call before, within the minute (D115)
    expect(sent).toBeLessThanOrEqual(ME_BUDGET);
  });

  test('Given an organization with 1 plan, then with 50 — each with its tickets —, when the list of plans is read, then it sends as many statements either way', async () => {
    // given
    const { developer } = world.tenants;
    const prisma = world.app.db.prisma;
    await planRowsOf(prisma, developer);
    const withOne = await statementsOf(plansOf(developer.caller));
    for (let made = 1; made < 50; made += 1) {
      await planRowsOf(prisma, developer);
    }

    // when
    const withFifty = await statementsOf(plansOf(developer.caller));

    // then
    expect(withFifty).toBe(withOne);
  });

  test('Given a member whose Resolver was refused on 1 session, then on 30 more — a tool and a host each —, when the Policy and its refusals are read, then each request sends as many statements either way (D155)', async () => {
    // given
    const { developer } = world.tenants;
    const prisma = world.app.db.prisma;
    const refusedSession = async (n: number): Promise<void> => {
      const runId = await runOf(prisma, developer, {
        actorType: 'resolver',
        status: 'failed',
        finishedAt: new Date(),
        harnessKey: 'claude',
      });
      await deniedToolOf(prisma, runId, `mcp__atlassian__tool_${n}`);
      await refusedHostOf(prisma, runId, 'localhost', 10_000 + n);
    };
    const policy = () =>
      developer.caller.ok('GET /api/tenants/:tenantId/policies', '/api/tenants/:tenantId/policies');
    const refusals = () =>
      developer.caller.ok(
        'GET /api/tenants/:tenantId/policies/refusals',
        '/api/tenants/:tenantId/policies/refusals?agent=resolver',
      );
    await refusedSession(0);
    const policyWithOne = await statementsOf(policy);
    const refusalsWithOne = await statementsOf(refusals);
    for (let made = 1; made <= 30; made += 1) {
      await refusedSession(made);
    }

    // when
    const policyWithMore = await statementsOf(policy);
    const refusalsWithMore = await statementsOf(refusals);

    // then
    expect(policyWithMore).toBe(policyWithOne);
    expect(refusalsWithMore).toBe(refusalsWithOne);
  });

  test('Given a member with 1 Permission request pending, then 30 more — each of a session of its own, with a ticket —, when the pending ones are read, as the dashboard polls them, then the request sends as many statements either way (D154)', async () => {
    // given
    const { developer } = world.tenants;
    const prisma = world.app.db.prisma;
    const askedIn = async (n: number) => {
      const runId = await runOf(prisma, developer, {
        actorType: 'resolver',
        status: 'running',
        projectId: await projectOf(prisma, developer),
      });
      await permissionRequestOf(prisma, developer, { runId, target: `gcloud config get ${n}` });
    };
    const pending = () =>
      developer.caller.ok(
        'GET /api/tenants/:tenantId/permission-requests',
        '/api/tenants/:tenantId/permission-requests?status=pending',
      );
    await askedIn(0);
    const withOne = await statementsOf(pending);
    for (let made = 1; made <= 30; made += 1) {
      await askedIn(made);
    }

    // when
    const withMore = await statementsOf(pending);

    // then
    expect(withMore).toBe(withOne);
  });

  test('Given an organization of a few members, then of 20 more — each with a project and a session —, when the activity of its members is read, then it sends as many statements either way', async () => {
    // given
    const { developer } = world.tenants;
    const prisma = world.app.db.prisma;
    const activityOf = () =>
      developer.caller.ok(
        'GET /api/tenants/:tenantId/members/activity',
        '/api/tenants/:tenantId/members/activity',
      );
    const withFew = await statementsOf(activityOf);
    const resolver = await prisma.actor.findUniqueOrThrow({
      where: { type: 'resolver' },
      select: { id: true },
    });
    for (let made = 0; made < 20; made += 1) {
      const user = await createPerson(prisma, {
        email: `activity-${made}@acme.example`,
        name: `Activity ${made}`,
      });
      const member = await prisma.member.create({
        data: {
          tenantId: developer.tenantId,
          tenantKind: 'organization',
          userId: user.id,
          role: 'member',
        },
        select: { id: true },
      });
      const owner = { tenantId: developer.tenantId, memberId: member.id };
      await prisma.project.create({
        data: {
          tenantId: owner.tenantId,
          memberId: owner.memberId,
          name: `activity-${made}`,
          enabled: true,
          codeHost: 'bitbucket',
          codeHostRepo: `acme/activity-${made}`,
        },
      });
      await prisma.run.create({
        data: {
          tenantId: owner.tenantId,
          memberId: owner.memberId,
          actorId: resolver.id,
          slot: 1,
          trigger: 'manual',
          status: 'succeeded',
          finishedAt: new Date(),
          costUsd: 1,
        },
      });
    }

    // when
    const withMore = await statementsOf(activityOf);

    // then
    expect(withMore).toBe(withFew);
  });

  test.each(ORDERED_LISTS)(
    'Given sessions and plans, when $door is read, then PostgreSQL reads $table by $index in its order and stops at the page: no sort of the whole organization',
    async ({ door, path: route, table, index }) => {
      // given
      const { developer } = world.tenants;
      const prisma = world.app.db.prisma;
      const projectId = await projectOf(prisma, developer);
      for (const actorType of ['triage', 'resolver', 'triage'] as const) {
        await runOf(prisma, developer, { actorType, projectId });
      }
      await planRowsOf(prisma, developer);

      // when
      const sent = await statementsSentBy(() => developer.caller.ok(door, route));
      const list = sent.find(
        ({ query }) =>
          query.includes(`FROM "public"."${table}" AS "t0"`) && query.includes('ORDER BY "t0"'),
      );
      const path = pathTo(await queryPlanOf(list ?? { query: 'SELECT 1', params: '[]' }), table);

      // then: one statement joins each row's relations (relationJoins): with no index of the order,
      // PostgreSQL would join them for every row of the organization, then sort
      expect(list).toBeDefined();
      expect(path?.at(-1)?.['Index Name']).toBe(index);
      expect(
        path?.map((node) => node['Node Type']).filter((type) => type.endsWith('Sort')),
      ).toEqual([]);
    },
  );

  test(`Given a session a Runner holds, when it reports a batch of 1 line, then of ${RUNNER_LOG_BATCH_LINES}, then each batch sends as many statements, and every line is stored once the answer came`, async () => {
    // given
    const { developer } = world.tenants;
    const run = await heldRunOf(world, 'developer', {
      actorType: 'planner',
      planId: await planOf(world.app.db.prisma, developer),
    });
    const runner = (await runnersOf(world)).developer;
    await runner.connect();
    const report = (count: number) => () =>
      runner.caller.ok('POST /api/runner/runs/:id/logs', `/api/runner/runs/${run.runId}/logs`, {
        lines: batchOf(count),
      });

    // when
    const one = await statementsOf(report(1));
    const full = await statementsOf(report(RUNNER_LOG_BATCH_LINES));

    // then: the answer came once the batch was stored (D122)
    expect(full).toBe(one);
    await expect(world.app.db.prisma.runLog.count({ where: { runId: run.runId } })).resolves.toBe(
      lastSeq,
    );
  });

  test('Given an organization of 5 members with 700 days of sessions, their events, merges and waits, when its admin reads all 700 days by week, then the request sends as many statements as for one week, and PostgreSQL answers within the budget', async () => {
    // given
    const { developer } = world.tenants;
    const prisma = world.app.db.prisma;
    const members = await historyOf(developer);
    const read = (from: string) => () =>
      developer.caller.ok(
        'GET /api/tenants/:tenantId/outcomes',
        `/api/tenants/:tenantId/outcomes?scope=organization&from=${from}&to=${HISTORY_LAST_DAY}&bucket=week&tz=Europe/Rome`,
      );
    const oneWeek = await statementsOf(read(HISTORY_LAST_WEEK));

    // when
    const years = await statementsOf(read(HISTORY_FIRST_DAY));
    const started = performance.now();
    await read(HISTORY_FIRST_DAY)();
    const ms = performance.now() - started;

    // then
    expect(members).toBe(5);
    expect(
      await prisma.run.count({ where: { tenantId: developer.tenantId } }),
    ).toBeGreaterThanOrEqual(HISTORY_SESSIONS);
    expect(years).toBe(oneWeek);
    expect(ms, `700 days read in ${Math.round(ms)} ms`).toBeLessThan(OUTCOMES_BUDGET_MS);
  }, 120_000);
});

// 700 days of an organization: its members' sessions, every 7 minutes, with their RunStarted
// and RunFinished; one in 20 waited 3 minutes for an offline Runner first; 4 Builder tickets merged a
// day, each with its pull request's TicketStatusChanged. Written by PostgreSQL in a few statements.
const HISTORY_DAYS = 700;
const HISTORY_SESSIONS = HISTORY_DAYS * 200;
const HISTORY_LAST_DAY = '2026-11-15';
const HISTORY_LAST_WEEK = '2026-11-09';
const HISTORY_FIRST_DAY = '2024-12-16';

// What reading 700 days may take. On the development machine, a quarter of the 2 seconds the page may
// wait, since production runs on about a quarter of its power: it takes about 190 ms there. On a
// shared runner of the CI (CI=true), whose power nobody knows, the 2 seconds themselves: it took 592 ms
// there, and a read that grows with the days still fails it.
const OUTCOMES_PAGE_WAIT_MS = 2_000;
const OUTCOMES_BUDGET_MS =
  process.env.CI === 'true' ? OUTCOMES_PAGE_WAIT_MS : OUTCOMES_PAGE_WAIT_MS / 4;

const historyOf = async (person: Person): Promise<number> => {
  const prisma = world.app.db.prisma;
  const resolver = await prisma.actor.findUniqueOrThrow({
    where: { type: 'resolver' },
    select: { id: true },
  });
  const projectId = await projectOf(prisma, person);
  const memberIds = [person.memberId];
  for (let made = 0; made < 4; made += 1) {
    const user = await createPerson(prisma, {
      email: `history-${made}@acme.example`,
      name: `History ${made}`,
    });
    const member = await prisma.member.create({
      data: {
        tenantId: person.tenantId,
        tenantKind: 'organization',
        userId: user.id,
        role: 'member',
      },
      select: { id: true },
    });
    await prisma.teamMember.create({
      data: {
        teamId: person.teamId,
        memberId: member.id,
        role: 'member',
        joinedAt: new Date('2024-01-01'),
      },
    });
    memberIds.push(member.id);
  }
  const last = new Date(`${HISTORY_LAST_DAY}T20:00:00Z`);
  await prisma.$executeRaw`
    INSERT INTO runs (id, tenant_id, member_id, actor_id, slot, trigger, status, queued_at, started_at, finished_at, cost_usd, error)
    SELECT 'history-' || g, ${person.tenantId}, (${memberIds}::text[])[1 + g % 5], ${resolver.id}, 1, 'manual', 'succeeded',
      ${last}::timestamptz - (g * interval '7 minutes') - interval '10 minutes',
      ${last}::timestamptz - (g * interval '7 minutes') - interval '5 minutes',
      ${last}::timestamptz - (g * interval '7 minutes'),
      0.5, CASE WHEN g % 50 = 0 THEN 'interrupted' END
    FROM generate_series(1, ${HISTORY_SESSIONS}) AS g`;
  await prisma.$executeRaw`
    INSERT INTO domain_events (tenant_id, name, payload, created_at, handled_at)
    SELECT r.tenant_id, kind.name,
      jsonb_build_object('name', kind.name, 'payload', jsonb_build_object('runId', r.id, 'code', kind.code)),
      kind.at, kind.at
    FROM runs r
    CROSS JOIN LATERAL (VALUES
      ('RunStarted', NULL, r.started_at),
      ('RunFinished', NULL, r.finished_at),
      ('RunBlocked', CASE WHEN right(r.id, 2) IN ('00', '20', '40', '60', '80') THEN 'runner_offline' END, r.queued_at)
    ) AS kind(name, code, at)
    WHERE r.tenant_id = ${person.tenantId} AND r.id LIKE 'history-%'
      AND (kind.name <> 'RunBlocked' OR kind.code IS NOT NULL)`;
  await prisma.$executeRaw`
    INSERT INTO builder_tickets (id, tenant_id, owner_id, key, summary, project_id, status, created_at, updated_at)
    SELECT 'history-bt-' || g, ${person.tenantId}, (${memberIds}::text[])[1 + g % 5], 'HIST-' || g, 'History', ${projectId}, 'done',
      ${last}::timestamptz - (g * interval '6 hours') - interval '2 days', now()
    FROM generate_series(1, ${HISTORY_DAYS * 4}) AS g`;
  await prisma.$executeRaw`
    INSERT INTO builder_steps (id, builder_ticket_id, step, state, finished_at, updated_at)
    SELECT 'history-step-' || g, 'history-bt-' || g, 'merge', 'done', ${last}::timestamptz - (g * interval '6 hours'), now()
    FROM generate_series(1, ${HISTORY_DAYS * 4}) AS g`;
  await prisma.$executeRaw`
    INSERT INTO domain_events (tenant_id, name, payload, created_at, handled_at)
    SELECT ${person.tenantId}, 'TicketStatusChanged',
      jsonb_build_object('name', 'TicketStatusChanged', 'payload', jsonb_build_object('ticketId', 'history-ticket-' || g, 'status', 'merged')),
      ${last}::timestamptz - (g * interval '6 hours'), ${last}::timestamptz - (g * interval '6 hours')
    FROM generate_series(1, ${HISTORY_DAYS * 4}) AS g`;
  await prisma.$executeRaw`ANALYZE`;
  return memberIds.length;
};
