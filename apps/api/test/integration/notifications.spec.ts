import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { NOTIFICATION_EVENT } from '@tillerly/runner/protocol/notifications/notifications.constants';
import type { Notification } from '@tillerly/runner/protocol/notifications/notifications.types';
import { notificationSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import type { ActorType } from '../../src/actors/actors.types';
import { PrismaDomainEventWriter } from '../../src/domain-events/prisma/prisma-domain-event.writer';
import type { NewDomainEvent } from '../../src/domain-events/domain-events.interface';
import { RunEventsService } from '../../src/runs/dispatch/run-events.service';
import { SettingsService } from '../../src/settings/settings.service';
import type { RunFinishedEvent } from '../../src/runs/runs.interface';
import { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { SessionStopsService } from '../../src/work/stops/session-stops.service';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { projectOf, runOf, ticketOf } from '../isolation/rows';
import { runnersOf, type TestRunner } from '../isolation/runners';
import type { Party } from '../isolation/door-proofs';
import { arrangeTenants, type Person, type Tenants } from '../isolation/tenants';

// What waits for a member, told to their Runner app (D158), on the service started whole
// over a migrated PostgreSQL database: GET /api/runner/notifications opened with the Runner's token, a
// notification for a human action opened (a stopped session's first question its title), a build
// failed and a pull request opened on a ticket of theirs, another actor's session that failed — and
// none for a passed build, a resolver's failed session (its human action says it), another member's,
// a kind the member muted (D161), or a stream with no Runner's token; a stream that opens begins with
// the count of what waits (waiting, D161), and the member's mutes are read and written with the
// Runner's token. A Runner revoked has its stream closed.
let app: IsolationApp;
let tenants: Tenants;
let runners: Record<Party, TestRunner>;

const TRIES = 40;
const TRY_EVERY_MS = 50;

beforeAll(async () => {
  app = await startIsolationApp();
  tenants = await arrangeTenants(app);
  runners = await runnersOf({ app, tenants });
  await Promise.all([runners.developer.listen(), runners.teammate.listen()]);
  // The summaries a stream opens with — one per tenant of the person (D175), each read on
  // its own — come after the stream answered: the first test counts from when both are quiet.
  await Promise.all([quietOf(runners.developer), quietOf(runners.teammate)]);
}, 60_000);

afterAll(async () => {
  await app.close();
});

const ownerOf = (person: Person) => ({
  tenantId: person.tenantId,
  memberId: person.memberId,
});

// The person in their own tenant (D174): the same person, the same Runner, another tenant's work.
const ownOf = (person: Person): Person => ({
  email: person.email,
  userId: person.userId,
  memberId: person.own.memberId,
  tenantId: person.own.tenantId,
  teamId: '',
  own: person.own,
  caller: person.caller,
});

// Whose work a notification is, as the person's app reads it (D175): the organization's name, or
// "Personal" for a person's own.
const tenantOf = async (person: Person) => {
  const organization = await app.db.prisma.organization.findUnique({
    where: { id: person.tenantId },
    select: { name: true },
  });
  return { id: person.tenantId, name: organization?.name ?? 'Personal' };
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The notifications a Runner's app heard since the count given.
const heardSince = (runner: TestRunner, count: number): Notification[] =>
  runner
    .pushedSince(count, NOTIFICATION_EVENT)
    .map((event) => notificationSchema.parse(JSON.parse(event.data)));

// Until the app heard one more notification than at the count given, then a moment more for any
// other that would come with it.
const nextHeard = async (runner: TestRunner, count: number): Promise<Notification[]> => {
  for (let tries = 0; heardSince(runner, count).length === 0 && tries < TRIES; tries += 1) {
    await pause(TRY_EVERY_MS);
  }
  await pause(TRY_EVERY_MS * 4);
  return heardSince(runner, count);
};

// Until a Runner's app heard nothing more for a moment: what a stream opened with has all arrived.
async function quietOf(runner: TestRunner): Promise<void> {
  let count = -1;
  for (let tries = 0; count !== runner.events.length && tries < TRIES; tries += 1) {
    count = runner.events.length;
    await pause(TRY_EVERY_MS * 4);
  }
}

// What a moment after an act brought: nothing, for a fact that is not told.
const heardAfterAMoment = async (runner: TestRunner, count: number): Promise<Notification[]> => {
  await pause(TRY_EVERY_MS * 8);
  return heardSince(runner, count);
};

// A ticket of the person's resolver 1, on a project of theirs: its id, key and project.
const ticketHeld = async (person: Person) => {
  const prisma = app.db.prisma;
  const projectId = await projectOf(prisma, person);
  const ticketId = await ticketOf(prisma, person, projectId);
  const { key } = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: { key: true },
  });
  return { projectId, ticketId, key };
};

// A fact of a ticket appended to the outbox, as its producer's write appends it.
const announced = (event: NewDomainEvent) =>
  app
    .get(PrismaDomainEventWriter)
    .transaction(() => Promise.resolve({ value: undefined, events: [event] }));

// The ticket a build is of: its project, its id and its key.
interface BuildTicket {
  projectId: string;
  ticketId: string;
  key: string;
}

const buildOf = (
  person: Person,
  ticket: BuildTicket,
  state: 'passed' | 'failed',
): NewDomainEvent => ({
  subjectKey: ticket.key,
  tenantId: person.tenantId,
  event: {
    name: 'BuildChanged',
    payload: { ticketId: ticket.ticketId, projectId: ticket.projectId, commit: 'c0ffee1', state },
  },
});

const finished = (person: Person, actorType: ActorType): RunFinishedEvent => ({
  runId: `run-${actorType}-${person.memberId}`,
  owner: ownerOf(person),
  actorType,
  slot: 1,
  projectId: null,
  planId: null,
  planTicketId: null,
  status: 'failed',
  summary: null,
  error: 'The harness exited with code 1 without a result',
  failureKind: 'no_result',
  sessionId: null,
});

describe('The Runner app’s notifications (D158), on the service started whole', () => {
  test('Given the member’s app listening, when a human action is opened for them, then it hears it once: its kind, its ticket, its words as the title and its item on Work as the link — and the teammate’s app hears nothing of it', async () => {
    const since = runners.developer.events.length;
    const teammateSince = runners.teammate.events.length;
    const projectId = await projectOf(app.db.prisma, tenants.developer);

    const { action } = await app.get(HumanActionsService).add({
      owner: ownerOf(tenants.developer),
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'ACME-143',
      message: 'Open the pull request of ACME-143\nThe code host refused the resolver.',
    });

    expect(await nextHeard(runners.developer, since)).toEqual([
      {
        kind: 'human_action',
        ticketKey: 'ACME-143',
        title: 'Open the pull request of ACME-143',
        link: `${app.config.dashboardUrl}/t/${tenants.developer.tenantId}/work/${action.id}`,
        count: null,
        tenant: await tenantOf(tenants.developer),
      },
    ]);
    expect(await heardAfterAMoment(runners.teammate, teammateSince)).toEqual([]);
  });

  test('Given the member’s app listening, when the same item is added again while it is open, then it hears nothing more: no item was opened', async () => {
    const projectId = await projectOf(app.db.prisma, tenants.developer);
    const input = {
      owner: ownerOf(tenants.developer),
      projectId,
      actorType: 'resolver' as const,
      slot: 1,
      ticketKey: 'ACME-144',
      message: 'Rotate the token',
    };
    const since = runners.developer.events.length;
    await app.get(HumanActionsService).add(input);
    expect(await nextHeard(runners.developer, since)).toHaveLength(1);

    const again = runners.developer.events.length;
    await app.get(HumanActionsService).add(input);

    expect(await heardAfterAMoment(runners.developer, again)).toEqual([]);
  });

  test('Given a resolver’s session that stops with its questions (D159), when it asks, then the app hears it as a human action whose title is the first question', async () => {
    const ticket = await ticketHeld(tenants.developer);
    const runId = await runOf(app.db.prisma, tenants.developer, {
      actorType: 'resolver',
      status: 'running',
      projectId: ticket.projectId,
    });
    const since = runners.developer.events.length;

    await app.get(SessionStopsService).ask({
      owner: ownerOf(tenants.developer),
      projectId: ticket.projectId,
      slot: 1,
      runId,
      key: ticket.key,
      tried: 'Implemented the export; the currency is not said.',
      questions: [
        {
          question: 'Which currency for the totals?',
          recommendation: "EUR, the account's",
          why: "The ticket's examples are in €",
          options: [],
        },
      ],
    });

    expect(await nextHeard(runners.developer, since)).toEqual([
      expect.objectContaining({
        kind: 'human_action',
        ticketKey: ticket.key,
        title: 'Which currency for the totals?',
      }),
    ]);
  });

  test('Given a ticket of the member’s, when its build fails, then the app hears build_failed with its key and Work as the link; a build that passes tells nothing', async () => {
    const ticket = await ticketHeld(tenants.developer);
    const passedSince = runners.developer.events.length;
    await announced(buildOf(tenants.developer, ticket, 'passed'));
    expect(await heardAfterAMoment(runners.developer, passedSince)).toEqual([]);

    const since = runners.developer.events.length;
    await announced(buildOf(tenants.developer, ticket, 'failed'));

    expect(await nextHeard(runners.developer, since)).toEqual([
      {
        kind: 'build_failed',
        ticketKey: ticket.key,
        title: null,
        link: `${app.config.dashboardUrl}/t/${tenants.developer.tenantId}/work`,
        count: null,
        tenant: await tenantOf(tenants.developer),
      },
    ]);
  });

  test('Given a ticket of the teammate’s, when its pull request opens, then the teammate’s app hears pull_request_opened and the member’s nothing', async () => {
    const ticket = await ticketHeld(tenants.teammate);
    const since = runners.teammate.events.length;
    const developerSince = runners.developer.events.length;

    await announced({
      subjectKey: ticket.key,
      tenantId: tenants.teammate.tenantId,
      event: {
        name: 'TicketStatusChanged',
        payload: { ticketId: ticket.ticketId, projectId: ticket.projectId, status: 'pr_open' },
      },
    });

    expect(await nextHeard(runners.teammate, since)).toEqual([
      expect.objectContaining({ kind: 'pull_request_opened', ticketKey: ticket.key }),
    ]);
    expect(await heardAfterAMoment(runners.developer, developerSince)).toEqual([]);
  });

  test('Given a planner’s session of the member’s that failed, then the app hears session_failed with its page as the link once they turned it on — muted by default (D161) —; a resolver’s failed session tells nothing here, its human action does', async () => {
    const settings = app.get(SettingsService);
    const resolverSince = runners.developer.events.length;
    await app.get(RunEventsService).emitFinished(finished(tenants.developer, 'resolver'));
    expect(await heardAfterAMoment(runners.developer, resolverSince)).toEqual([]);
    const mutedSince = runners.developer.events.length;
    await app.get(RunEventsService).emitFinished(finished(tenants.developer, 'planner'));
    expect(await heardAfterAMoment(runners.developer, mutedSince)).toEqual([]);
    await settings.saveMutes(tenants.developer.userId, { muted: [] });

    const since = runners.developer.events.length;
    const planner = finished(tenants.developer, 'planner');
    await app.get(RunEventsService).emitFinished(planner);

    expect(await nextHeard(runners.developer, since)).toEqual([
      {
        kind: 'session_failed',
        ticketKey: null,
        title: null,
        link: `${app.config.dashboardUrl}/t/${tenants.developer.tenantId}/runs/${planner.runId}`,
        count: null,
        tenant: await tenantOf(tenants.developer),
      },
    ]);
    await settings.saveMutes(tenants.developer.userId, { muted: ['session_failed'] });
  });

  test('Given the member muted build_failed (D161), when a build of theirs fails, then their app hears nothing of it — the API does not send it', async () => {
    const settings = app.get(SettingsService);
    await settings.saveMutes(tenants.developer.userId, {
      muted: ['build_failed', 'session_failed'],
    });
    const ticket = await ticketHeld(tenants.developer);
    const since = runners.developer.events.length;

    await announced(buildOf(tenants.developer, ticket, 'failed'));

    expect(await heardAfterAMoment(runners.developer, since)).toEqual([]);
    await settings.saveMutes(tenants.developer.userId, { muted: ['session_failed'] });
  });

  test('Given human actions open for the member, when their app’s stream opens again, then it begins with waiting: their count and Work — to that stream alone', async () => {
    const open = await app.get(HumanActionsService).countOpen(ownerOf(tenants.developer));
    expect(open).toBeGreaterThan(0);
    const since = runners.developer.events.length;

    await runners.developer.listen();

    expect(await nextHeard(runners.developer, since)).toEqual([
      {
        kind: 'waiting',
        ticketKey: null,
        title: null,
        link: `${app.config.dashboardUrl}/t/${tenants.developer.tenantId}/work`,
        count: open,
        tenant: await tenantOf(tenants.developer),
      },
    ]);
  });

  test('Given the teammate muted human_action and a Permission request of theirs waits, when their stream opens, then the count is the request alone — never muted —; with nothing waiting, nothing is said', async () => {
    const owner = ownerOf(tenants.teammate);
    const quietSince = runners.teammate.events.length;
    await runners.teammate.listen();
    expect(await heardAfterAMoment(runners.teammate, quietSince)).toEqual([]);

    await app.get(SettingsService).saveMutes(tenants.teammate.userId, { muted: ['human_action'] });
    const projectId = await projectOf(app.db.prisma, tenants.teammate);
    await app.get(HumanActionsService).add({
      owner,
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'ACME-146',
      message: 'Muted, so not counted',
    });
    const runId = await runOf(app.db.prisma, tenants.teammate, {
      actorType: 'planner',
      status: 'running',
    });
    await app.db.prisma.permissionRequest.create({
      data: {
        id: randomUUID(),
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        runId,
        kind: 'command',
        target: 'gcloud auth print-access-token',
      },
    });
    const since = runners.teammate.events.length;

    await runners.teammate.listen();

    expect(await nextHeard(runners.teammate, since)).toEqual([
      expect.objectContaining({ kind: 'waiting', count: 1 }),
    ]);
  });

  test('Given the teammate’s Runner, when it reads and writes their mutes, then the default is session_failed, and a list is kept whole, each kind once — a Permission request muted is refused by the body’s schema (protocol spec) and the column’s CHECK (constraints spec)', async () => {
    await app.db.prisma.userSettings.deleteMany({ where: { userId: tenants.teammate.userId } });
    const caller = runners.teammate.caller;

    expect(
      (await caller.call('GET /api/runner/notification-mutes', '/api/runner/notification-mutes'))
        .body,
    ).toEqual({ muted: ['session_failed'] });
    const saved = await caller.call(
      'PUT /api/runner/notification-mutes',
      '/api/runner/notification-mutes',
      { muted: ['build_failed', 'build_failed', 'pull_request_opened'] },
    );

    expect(saved.body).toEqual({ muted: ['build_failed', 'pull_request_opened'] });
    expect(await app.get(SettingsService).mutesOf(tenants.teammate.userId)).toEqual({
      muted: ['build_failed', 'pull_request_opened'],
    });
  });

  test('Given a request with no Runner’s token, when it opens the stream, then it is refused', async () => {
    const response = await fetch(`${app.base}/api/runner/notifications`, {
      headers: { accept: 'text/event-stream' },
    });

    expect(response.status).toBe(401);
  });

  test('Given the member’s app listening, when a human action is opened in their own tenant, then the same app hears it, naming that tenant — a person’s app hears every tenant of theirs (D175)', async () => {
    const own = ownOf(tenants.developer);
    const projectId = await projectOf(app.db.prisma, own);
    const since = runners.developer.events.length;

    await app.get(HumanActionsService).add({
      owner: ownerOf(own),
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'OWN-1',
      message: 'Their own work',
    });

    // Each stream of their app hears it once — an earlier case opened a second one.
    const heard = await nextHeard(runners.developer, since);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard).toEqual(
      heard.map(() =>
        expect.objectContaining({
          kind: 'human_action',
          ticketKey: 'OWN-1',
          tenant: { id: own.tenantId, name: 'Personal' },
        }),
      ),
    );
  });

  test('Given human actions open in both tenants of the member’s, when their app’s stream opens again, then it begins with one waiting per tenant, each naming its tenant', async () => {
    const own = ownOf(tenants.developer);
    const since = runners.developer.events.length;

    await runners.developer.listen();

    const heard = await nextHeard(runners.developer, since);
    expect(heard.map(({ kind, tenant }) => `${kind} ${tenant?.id ?? ''}`).sort()).toEqual(
      [`waiting ${tenants.developer.tenantId}`, `waiting ${own.tenantId}`].sort(),
    );
    expect(heard.find(({ tenant }) => tenant?.id === own.tenantId)).toMatchObject({
      count: await app.get(HumanActionsService).countOpen(ownerOf(own)),
      tenant: { name: 'Personal' },
    });
  });

  test('Given the teammate’s membership of the organization ended (a deactivation), when a human action of it is opened, then their app hears nothing of it: the membership’s work no longer reaches their Runner', async () => {
    const projectId = await projectOf(app.db.prisma, tenants.teammate);
    await app.db.prisma.member.update({
      where: { id: tenants.teammate.memberId },
      data: { removedAt: new Date() },
    });
    const since = runners.teammate.events.length;

    await app.get(HumanActionsService).add({
      owner: ownerOf(tenants.teammate),
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'ACME-147',
      message: 'After the deactivation',
    });

    expect(await heardAfterAMoment(runners.teammate, since)).toEqual([]);
    await app.db.prisma.member.update({
      where: { id: tenants.teammate.memberId },
      data: { removedAt: null },
    });
  });

  test('Given the member’s app listening, when their Runner is revoked, then its stream closes and a human action opened after is told to nobody', async () => {
    const since = runners.developer.events.length;
    await tenants.developer.caller.ok('DELETE /api/runners/mine', '/api/runners/mine');
    const projectId = await projectOf(app.db.prisma, tenants.developer);

    await app.get(HumanActionsService).add({
      owner: ownerOf(tenants.developer),
      projectId,
      actorType: 'resolver',
      slot: 1,
      ticketKey: 'ACME-145',
      message: 'After the revocation',
    });

    expect(await heardAfterAMoment(runners.developer, since)).toEqual([]);
  });
});
