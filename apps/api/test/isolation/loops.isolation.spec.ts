import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { buildkiteBuildsSchema } from '../../src/providers/buildkite/ci/buildkite.validators';
import {
  commentSchema,
  pageSchema,
  pullRequestSchema,
  repositorySchema,
} from '../../src/providers/atlassian/code-host/bitbucket.validators';
import { commentsPageSchema } from '../../src/providers/atlassian/tracker/jira.validators';
import { DomainEventsService } from '../../src/domain-events/domain-events.service';
import { BuilderStep } from '../../src/generated/prisma/enums';
import { AnswerListenerService } from '../../src/follow-up/answer-listener.service';
import { PullRequestWatchService } from '../../src/follow-up/pull-request-watch.service';
import { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import { SchedulerService } from '../../src/runs/queue/scheduler.service';
import { RunLogRetentionService } from '../../src/runs/retention/run-log-retention.service';
import { BuildSyncService } from '../../src/work/builds/build-sync.service';
import { vendorCredentialsOf, vendorUrlOf } from './credentials';
import { loopDoor, ofEachParty, proveDoors, type Party, type World } from './door-proofs';
import { enabledProjectOf, planRowsOf, runOf, type PlanRows } from './rows';
import { runnersOf, triageableOf } from './runners';

// The loops of the API (background-work): a tick reads one organization with work at a time, and
// does each member's work with that member's own credential (D31). Each loop is ticked once with work
// of the member's and of the teammate's in organization A and of the stranger's in B — their
// repositories of one name, their keys alike —: every vendor's call naming a party's work carries
// that party's credential only, no row the tick writes names two parties' work, and each party's work
// is done.

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const keyOf = (): string => unique('ACME').toUpperCase();

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// A pull request's number, new in the file and of seven digits: its path names one ticket only.
const nextPullRequest = (() => {
  let last = 3_000_000 + Math.floor(Math.random() * 1_000_000);
  return (): number => {
    last += 1;
    return last;
  };
})();

// What a ticket of a resolver of the party's is, for the loop that follows it.
interface TicketShape {
  status: 'pr_open' | 'needs_human';
  pullRequestId?: number;
  headCommit?: string;
  key?: string;
}

interface HeldTicket {
  id: string;
  key: string;
}

// A ticket the party's resolver 1 holds on their project.
const heldTicketOf = (
  { app, tenants }: World,
  party: Party,
  projectId: string,
  { key = keyOf(), ...shape }: TicketShape,
): Promise<HeldTicket> =>
  app.db.prisma.ticket.create({
    data: {
      tenantId: tenants[party].tenantId,
      ownerId: tenants[party].memberId,
      projectId,
      key,
      slot: 1,
      ...shape,
    },
    select: { id: true, key: true },
  });

// An enabled project of the party's on the repository, whose resolvers follow the comments and the
// answers (D82).
const followedProjectOf = async (world: World, party: Party, repo: string): Promise<string> => {
  const prisma = world.app.db.prisma;
  const projectId = await enabledProjectOf(prisma, world.tenants[party], repo);
  const resolver = await prisma.actor.findUniqueOrThrow({
    where: { type: 'resolver' },
    select: { id: true },
  });
  await prisma.projectConfiguration.create({
    data: { projectId, actorId: resolver.id, followComments: true },
  });
  return projectId;
};

// The sessions of the party's member on their project the tick queued.
const sessionsOf = (world: World, party: Party, projectId: string): Promise<number> =>
  world.app.db.prisma.run.count({
    where: { memberId: world.tenants[party].memberId, projectId, trigger: 'schedule' },
  });

// A ticket of the party's the watch follows, and its pull request's number.
interface WatchedTicket extends HeldTicket {
  projectId: string;
  pullRequest: number;
}

const PULL_REQUEST_WATCH = (() => {
  let synced: Record<Party, WatchedTicket>;
  let reviewed: Record<Party, WatchedTicket>;
  return loopDoor({
    door: 'loop pull-request-watch',
    // Each party's two tickets on two repositories, read in one tick (D192): one whose pull request was
    // merged — read by its number with its owner's credential, none open any more — and one whose open
    // pull request has a reviewer's comment new on it — its comments read with its owner's credential,
    // and a review session of theirs queued.
    arrange: async (world) => {
      const { app } = world;
      const credentials = await vendorCredentialsOf(world, 'bitbucket');
      const syncedRepo = `acme/${unique('synced')}`;
      const reviewedRepo = `acme/${unique('reviewed')}`;
      synced = await ofEachParty(async (party) => {
        const projectId = await enabledProjectOf(app.db.prisma, world.tenants[party], syncedRepo);
        const pullRequest = nextPullRequest();
        const ticket = await heldTicketOf(world, party, projectId, {
          status: 'pr_open',
          pullRequestId: pullRequest,
        });
        return { id: ticket.id, key: ticket.key, projectId, pullRequest };
      });
      reviewed = await ofEachParty(async (party) => {
        const projectId = await followedProjectOf(world, party, reviewedRepo);
        const pullRequest = nextPullRequest();
        const ticket = await heldTicketOf(world, party, projectId, {
          status: 'pr_open',
          pullRequestId: pullRequest,
        });
        return { id: ticket.id, key: ticket.key, projectId, pullRequest };
      });
      app.vendors.answer(
        new RegExp(`${syncedRepo}/pullrequests\\?state=OPEN`),
        pageSchema(pullRequestSchema),
        { values: [] },
      );
      app.vendors.answer(
        new RegExp(`${reviewedRepo}/pullrequests\\?state=OPEN`),
        pageSchema(pullRequestSchema),
        {
          values: PARTIES.map((party) => ({
            id: reviewed[party].pullRequest,
            title: reviewed[party].key,
            state: 'OPEN' as const,
            source: { repository: { full_name: reviewedRepo } },
            destination: { repository: { full_name: reviewedRepo } },
          })),
        },
      );
      // Private: everyone who comments there is heard (D212).
      app.vendors.answer(new RegExp(`/repositories/${reviewedRepo}$`), repositorySchema, {
        full_name: reviewedRepo,
        is_private: true,
      });
      return ofEachParty(async (party) => {
        app.vendors.answer(
          new RegExp(`/pullrequests/${synced[party].pullRequest}$`),
          pullRequestSchema,
          { id: synced[party].pullRequest, title: synced[party].key, state: 'MERGED' },
        );
        app.vendors.answer(
          new RegExp(`/pullrequests/${reviewed[party].pullRequest}/comments`),
          pageSchema(commentSchema),
          {
            values: [
              {
                id: 7,
                content: { raw: `A change asked of ${party}` },
                user: { account_id: `reviewer-of-${party}` },
              },
            ],
          },
        );
        return {
          marks: [
            synced[party].id,
            `pullrequests/${synced[party].pullRequest}`,
            reviewed[party].id,
            `pullrequests/${reviewed[party].pullRequest}`,
          ],
          credential: credentials[party],
        };
      });
    },
    tick: (app) => app.get(PullRequestWatchService).watch(),
    after: async (world) => {
      const prisma = world.app.db.prisma;
      const statuses = await ofEachParty(async (party) =>
        prisma.ticket.findUniqueOrThrow({
          where: { id: synced[party].id },
          select: { status: true },
        }),
      );
      expect(PARTIES.map((party) => statuses[party].status)).toEqual([
        'merged',
        'merged',
        'merged',
      ]);
      const reviews = await ofEachParty(async (party) => ({
        seen: (
          await prisma.ticket.findUniqueOrThrow({
            where: { id: reviewed[party].id },
            select: { reviewCommentCursor: true },
          })
        ).reviewCommentCursor,
        sessions: await sessionsOf(world, party, reviewed[party].projectId),
      }));
      expect(PARTIES.map((party) => reviews[party])).toEqual(
        // The comment's cursor, as Bitbucket's adapter writes it: no creation time given, and its id.
        PARTIES.map(() => ({ seen: '|7', sessions: 1 })),
      );
    },
  });
})();

const ANSWER_LISTENER = (() => {
  let tickets: Record<Party, HeldTicket & { projectId: string }>;
  return loopDoor({
    door: 'loop answer-listener',
    // Each party's ticket waiting for a human, answered on their organization's Jira site since: its
    // comments read with its owner's credential, and a session of theirs queued to follow it up.
    arrange: async (world) => {
      const { app, tenants } = world;
      const prisma = app.db.prisma;
      const credentials = await vendorCredentialsOf(world, 'jira');
      tickets = await ofEachParty(async (party) => {
        const projectId = await followedProjectOf(world, party, `acme/${unique('answered')}`);
        const jira = await prisma.connector.findUniqueOrThrow({
          where: { memberId_key: { memberId: tenants[party].memberId, key: 'jira' } },
          select: { id: true },
        });
        await prisma.projectConnector.create({
          data: { projectId, role: 'tickets', connectorId: jira.id, projectKey: 'ACME' },
        });
        // A ticket whose pull request is open: the one the listener follows on its tracker since
        // D159, a ticket waiting for a human being answered in Work.
        const ticket = await heldTicketOf(world, party, projectId, { status: 'pr_open' });
        return { ...ticket, projectId };
      });
      return ofEachParty(async (party) => {
        app.vendors.answer(
          new RegExp(`/rest/api/3/issue/${tickets[party].key}/comment`),
          commentsPageSchema,
          {
            comments: [
              {
                id: unique('comment'),
                created: new Date(Date.now() + HOUR_MS).toISOString(),
                author: { accountId: `human-of-${party}`, accountType: 'atlassian' },
              },
            ],
          },
        );
        return {
          marks: [tickets[party].id, tickets[party].key],
          credential: credentials[party],
        };
      });
    },
    tick: (app) => app.get(AnswerListenerService).listen(),
    after: async (world) => {
      const sessions = await ofEachParty((party) =>
        sessionsOf(world, party, tickets[party].projectId),
      );
      expect(PARTIES.map((party) => sessions[party])).toEqual([1, 1, 1]);
    },
  });
})();

const BUILD_SYNC = (() => {
  let tickets: Record<Party, HeldTicket & { commit: string }>;
  return loopDoor({
    door: 'loop build-sync',
    // Each party's open pull request at a commit of its own, built green on their organization's
    // Buildkite: the builds of its commit read with its owner's credential, and recorded on its
    // ticket.
    arrange: async (world) => {
      const { app } = world;
      const credentials = await vendorCredentialsOf(world, 'buildkite');
      const repo = `acme/${unique('built')}`;
      tickets = await ofEachParty(async (party) => {
        const commit = randomBytes(20).toString('hex');
        const projectId = await enabledProjectOf(app.db.prisma, world.tenants[party], repo);
        const ticket = await heldTicketOf(world, party, projectId, {
          status: 'pr_open',
          pullRequestId: nextPullRequest(),
          headCommit: commit,
        });
        return { ...ticket, commit };
      });
      return ofEachParty(async (party) => {
        const { commit } = tickets[party];
        app.vendors.answer(new RegExp(`builds\\?commit=${commit}`), buildkiteBuildsSchema, [
          {
            id: unique('build'),
            number: 1,
            state: 'passed',
            web_url: `${vendorUrlOf('buildkite', party)}/builds/1`,
            commit,
            pipeline: { slug: 'api', repository: `git@bitbucket.org:${repo}.git` },
          },
        ]);
        return { marks: [tickets[party].id, commit], credential: credentials[party] };
      });
    },
    tick: (app) => app.get(BuildSyncService).sync(),
    after: async ({ app }) => {
      const builds = await ofEachParty((party) =>
        app.db.prisma.build.count({
          where: { ticketId: tickets[party].id, commit: tickets[party].commit },
        }),
      );
      expect(PARTIES.map((party) => builds[party])).toEqual([1, 1, 1]);
    },
  });
})();

const PLAN_IMPLEMENTATION = (() => {
  let plans: Record<Party, PlanRows>;
  return loopDoor({
    door: 'loop plan-implementation',
    // Each party's published plan whose implementation they asked for, its T1 ready; the stranger's
    // resolver holds a ticket of the member's T1's key (D61), which is not the member's to wait
    // for. Each T1 gets a resolver session of its plan's owner.
    arrange: async (world) => {
      const { app, tenants } = world;
      const prisma = app.db.prisma;
      plans = await ofEachParty((party) => planRowsOf(prisma, tenants[party], { published: true }));
      await prisma.plan.updateMany({
        where: { id: { in: PARTIES.map((party) => plans[party].planId) } },
        data: { implementationRequestedAt: new Date() },
      });
      const { ticketKey } = await prisma.planTicket.findUniqueOrThrow({
        where: { id: plans.developer.ticketId },
        select: { ticketKey: true },
      });
      const sameKey = await heldTicketOf(world, 'stranger', plans.stranger.projectId, {
        status: 'needs_human',
        key: ticketKey ?? '',
      });
      const held: Record<Party, string[]> = { developer: [], teammate: [], stranger: [sameKey.id] };
      return ofEachParty(async (party) => ({
        marks: [plans[party].planId, plans[party].ticketId, plans[party].projectId, ...held[party]],
      }));
    },
    tick: (app) => app.get(PlanImplementationService).tick(),
    after: async ({ app, tenants }) => {
      const sessions = await ofEachParty((party) =>
        app.db.prisma.run.count({
          where: { memberId: tenants[party].memberId, planTicketId: plans[party].ticketId },
        }),
      );
      expect(PARTIES.map((party) => sessions[party])).toEqual([1, 1, 1]);
    },
  });
})();

const RUN_LOG_RETENTION = (() => {
  let runs: Record<Party, string>;
  return loopDoor({
    door: 'loop run-log-retention',
    // Organization A keeps its logs 30 days, B one (D119): the member's log of 5 days ago is kept,
    // the teammate's of 40 days and the stranger's of 5 are removed — each by its organization's own
    // retention.
    arrange: async ({ app, tenants }) => {
      const prisma = app.db.prisma;
      const retentions: Record<Party, number> = { developer: 30, teammate: 30, stranger: 1 };
      const ages: Record<Party, number> = { developer: 5, teammate: 40, stranger: 5 };
      for (const party of PARTIES) {
        await prisma.tenantSettings.upsert({
          where: { tenantId: tenants[party].tenantId },
          create: {
            tenantId: tenants[party].tenantId,
            logRetentionDays: retentions[party],
          },
          update: { logRetentionDays: retentions[party] },
        });
      }
      runs = await ofEachParty(async (party) => {
        const id = await runOf(prisma, tenants[party], { actorType: 'triage' });
        await prisma.run.update({
          where: { id },
          data: { finishedAt: new Date(Date.now() - ages[party] * DAY_MS) },
        });
        await prisma.runLog.create({
          data: { runId: id, seq: 1, kind: 'text', message: `A line of ${party}` },
        });
        return id;
      });
      return ofEachParty(async (party) => ({ marks: [runs[party]] }));
    },
    tick: (app) => app.get(RunLogRetentionService).expire(),
    after: async ({ app }) => {
      const logs = await ofEachParty(async (party) => ({
        removed:
          (
            await app.db.prisma.run.findUniqueOrThrow({
              where: { id: runs[party] },
              select: { logRemovedAt: true },
            })
          ).logRemovedAt !== null,
        lines: await app.db.prisma.runLog.count({ where: { runId: runs[party] } }),
      }));
      expect(PARTIES.map((party) => logs[party])).toEqual([
        { removed: false, lines: 1 },
        { removed: true, lines: 0 },
        { removed: true, lines: 0 },
      ]);
    },
  });
})();

// The Steps a Builder ticket has.
const BUILDER_STEPS = Object.values(BuilderStep);

const DOMAIN_EVENTS_REPLAY = (() => {
  let tickets: Record<Party, string>;
  let commits: Record<Party, string>;
  return loopDoor({
    door: 'loop domain-events-replay',
    // A new head commit of each party's Delivery ticket, an event of its organization not handled
    // yet; the member's and the stranger's tickets of one key (D61): each Builder ticket of that
    // key moves to its own organization's commit only, the head its own Delivery ticket is at.
    arrange: async (world) => {
      const { app, tenants } = world;
      const prisma = app.db.prisma;
      const shared = keyOf();
      const keys: Record<Party, string> = {
        developer: shared,
        teammate: keyOf(),
        stranger: shared,
      };
      commits = await ofEachParty(() => Promise.resolve(randomBytes(20).toString('hex')));
      tickets = await ofEachParty(async (party) => {
        const person = tenants[party];
        const projectId = await enabledProjectOf(prisma, person);
        const { id } = await prisma.builderTicket.create({
          data: {
            tenantId: person.tenantId,
            ownerId: person.memberId,
            projectId,
            key: keys[party],
            summary: `The ${keys[party]} of ${party}`,
            steps: { create: BUILDER_STEPS.map((step) => ({ step })) },
          },
          select: { id: true },
        });
        const delivery = await heldTicketOf(world, party, projectId, {
          key: keys[party],
          status: 'pr_open',
          pullRequestId: nextPullRequest(),
          headCommit: commits[party],
        });
        await prisma.domainEvent.create({
          data: {
            tenantId: person.tenantId,
            name: 'HeadCommitChanged',
            subjectKey: keys[party],
            // The whole event, as the outbox stores it (domainEventSchema).
            payload: {
              name: 'HeadCommitChanged',
              payload: { ticketId: delivery.id, projectId, commit: commits[party] },
            },
          },
        });
        return id;
      });
      return ofEachParty(async (party) => ({ marks: [tickets[party], commits[party]] }));
    },
    tick: (app) => app.get(DomainEventsService).replay(),
    after: async ({ app }) => {
      const steps = await ofEachParty(async (party) =>
        app.db.prisma.builderTicketStep.findUniqueOrThrow({
          where: { builderTicketId_step: { builderTicketId: tickets[party], step: 'ci' } },
          select: { detail: true },
        }),
      );
      expect(PARTIES.map((party) => JSON.stringify(steps[party].detail))).toEqual(
        PARTIES.map((party) => expect.stringContaining(commits[party])),
      );
    },
  });
})();

const SCHEDULER = (() => {
  let triages: Record<Party, { projectId: string; apiKey: string }>;
  let since: Record<Party, number>;
  return loopDoor({
    door: 'loop scheduler',
    // Each party's triage due on a project of theirs whose Logs they read with their own Datadog
    // credential, their Runner connected: each triage is queued for its member, and its job reaches
    // their Runner alone, with their credential.
    arrange: async (world) => {
      const prisma = world.app.db.prisma;
      triages = await ofEachParty((party) => triageableOf(world, party));
      for (const party of PARTIES) {
        await prisma.triageSchedule.create({
          data: {
            projectId: triages[party].projectId,
            memberId: world.tenants[party].memberId,
            enabled: true,
            intervalHours: 6,
          },
        });
      }
      const runners = await runnersOf(world);
      since = await ofEachParty(async (party) => runners[party].events.length);
      return ofEachParty(async (party) => ({ marks: [triages[party].projectId] }));
    },
    tick: (app) => app.get(SchedulerService).tick(),
    after: async (world) => {
      const runners = await runnersOf(world);
      for (const party of PARTIES) {
        const runner = runners[party];
        const { id } = await world.app.db.prisma.run.findFirstOrThrow({
          where: { projectId: triages[party].projectId, trigger: 'schedule' },
          select: { id: true },
        });
        await runner.heard(id);
        const jobs = runner.pushedSince(since[party], 'job');
        const others = PARTIES.filter((other) => other !== party).flatMap((other) => [
          triages[other].projectId,
          triages[other].apiKey,
        ]);
        expect(jobs.find(({ data }) => data.includes(id))?.data).toContain(triages[party].apiKey);
        expect(others.filter((other) => JSON.stringify(jobs).includes(other))).toEqual([]);
        await runner.caller.ok(
          'POST /api/runner/runs/:id/accepted',
          `/api/runner/runs/${id}/accepted`,
        );
      }
    },
  });
})();

proveDoors('loops', [
  PULL_REQUEST_WATCH,
  ANSWER_LISTENER,
  BUILD_SYNC,
  PLAN_IMPLEMENTATION,
  RUN_LOG_RETENTION,
  DOMAIN_EVENTS_REPLAY,
  SCHEDULER,
]);
