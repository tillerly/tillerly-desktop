import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { BuildMapper } from '../../src/work/builds/build.mapper';
import { PrismaBuildRepository } from '../../src/work/builds/prisma/prisma-build.repository';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import type { BuildFollowedTicket } from '../../src/work/builds/builds.interface';
import { createProject, migratedDatabase, type TestDatabase, developer } from './database';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The events of Delivery on a migrated PostgreSQL database: a new ticket announces its status; a
// second create of its key is refused and announces nothing; a change with no status announces
// nothing; a sync's write after a ticket was merged and claimed again changes nothing and announces
// nothing; the same head commit is announced once; the builds announce only the moves of the folded
// state, and a green rebuild of a pipeline after its red build is announced `passed`.
let db: TestDatabase;
let tickets: PrismaTicketRepository;
let followedTickets: PrismaFollowedTicketRepository;
let builds: PrismaBuildRepository;
let projectId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  const states = new BuildStateUtils();
  const mapper = new TicketMapper(
    new TicketSessionsUtils(),
    states,
    new PlannedTicketUtils(new TicketBranchUtils()),
    new CodeHostsService([], new RepositoryUrlUtils()),
    new OwnerUtils(),
    new OptionalUtils(),
  );
  followedTickets = new PrismaFollowedTicketRepository(
    db.prisma,
    mapper,
    db.writer,
    new TicketWaitingUtils(),
  );
  tickets = new PrismaTicketRepository(
    db.prisma,
    mapper,
    new PaginationUtils(),
    new PrismaErrorsUtils(),
    db.writer,
    new TicketEventsUtils(),
    new TicketWaitingUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
  builds = new PrismaBuildRepository(
    db.prisma,
    new BuildMapper(new OwnerUtils()),
    states,
    db.writer,
  );
  projectId = (await createProject(db.prisma)).id;
}, 60_000);

afterAll(() => db.close());

// The events the outbox holds for one ticket's key, oldest first.
const eventsOf = async (key: string) =>
  (await db.outbox.bySubject(developer, key, 100)).reverse().map((stored) => stored.event);

describe('The events of Delivery, on a migrated PostgreSQL database', () => {
  test('Given a new ticket, when it is created, then its status is announced with it', async () => {
    // when
    const created = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-1',
      slot: 1,
      status: 'in_progress',
    });

    // then
    expect(await eventsOf('PAY-1')).toEqual([
      {
        name: 'TicketStatusChanged',
        payload: { ticketId: created?.id, projectId, status: 'in_progress' },
      },
    ]);
  });

  test('Given a key the project already tracks, when it is created again, then it is refused and announces nothing more', async () => {
    // given
    await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-2',
      slot: 1,
      status: 'in_progress',
    });

    // when
    const second = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-2',
      slot: 2,
      status: 'in_progress',
    });

    // then
    expect(second).toBeNull();
    expect(await eventsOf('PAY-2')).toHaveLength(1);
  });

  test('Given a change of the resolver that sets no status, when it is written, then nothing is announced', async () => {
    // given
    await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-3',
      slot: 1,
      status: 'in_progress',
    });

    // when
    const changed = await tickets.changeOwn(
      developer,
      { projectId, key: 'PAY-3', slot: 1 },
      { notes: 'halfway' },
    );
    const notHeld = await tickets.changeOwn(
      developer,
      { projectId, key: 'PAY-3', slot: 2 },
      { status: 'pushed' },
    );

    // then
    expect(changed).toBe(1);
    expect(notHeld).toBe(0);
    expect(await eventsOf('PAY-3')).toHaveLength(1);
  });

  test('Given a ticket a sync read, when it is merged and claimed again before the sync writes, then the write of the sync changes nothing and announces nothing', async () => {
    // given: a sync reads the ticket pushed, with its lifecycle
    const created = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-9',
      slot: 1,
      status: 'pushed',
    });
    const read = {
      id: created?.id ?? '',
      claimedAt: created?.claimedAt ?? new Date(),
      status: 'pushed' as const,
    };
    await tickets.change(developer, read.id, { status: 'merged' });
    await tickets.reclaimClosed({
      projectId,
      key: 'PAY-9',
      slot: 1,
      summary: null,
      branch: null,
      owner: developer,
      builderStartedAt: null,
    });
    const before = (await eventsOf('PAY-9')).length;

    // when: the sync writes what it found for the lifecycle before
    await followedTickets.recordPullRequest(developer, read, {
      pullRequestId: 3,
      status: 'pr_open',
    });
    await followedTickets.setHeadCommit(developer, { ...read, commit: 'old' });

    // then
    const row = await db.prisma.ticket.findUniqueOrThrow({ where: { id: read.id } });
    expect(row).toMatchObject({ status: 'in_progress', pullRequestId: null, headCommit: null });
    expect(row.claimedAt.getTime()).toBeGreaterThan(read.claimedAt.getTime());
    expect(await eventsOf('PAY-9')).toHaveLength(before);
  });

  test('Given a head commit, when the same one is recorded again, then only the first time is announced', async () => {
    // given
    const ticket = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-4',
      slot: 1,
      status: 'pr_open',
      pullRequestId: 7,
    });
    const id = ticket?.id ?? '';
    const claimedAt = ticket?.claimedAt ?? new Date();

    // when
    await followedTickets.setHeadCommit(developer, { id, claimedAt, commit: 'aaa' });
    await followedTickets.setHeadCommit(developer, { id, claimedAt, commit: 'aaa' });
    await followedTickets.setHeadCommit(developer, { id, claimedAt, commit: 'bbb' });

    // then
    const commits = (await eventsOf('PAY-4')).flatMap((event) =>
      event?.name === 'HeadCommitChanged' ? [event.payload.commit] : [],
    );
    expect(commits).toEqual(['aaa', 'bbb']);
  });

  test('Given the builds of a head commit, when they are read again unchanged and then red, then only the moves of the folded state are announced', async () => {
    // given
    const ticket = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-5',
      slot: 1,
      status: 'pr_open',
      pullRequestId: 8,
    });
    await followedTickets.setHeadCommit(developer, {
      id: ticket?.id ?? '',
      claimedAt: ticket?.claimedAt ?? new Date(),
      commit: 'head',
    });
    const followed: BuildFollowedTicket = {
      id: ticket?.id ?? '',
      owner: developer,
      projectId,
      key: 'PAY-5',
      headCommit: 'head',
      remoteUrl: 'git@bitbucket.org:acme/checkout.git',
    };
    const build = (state: 'running' | 'failed') => ({
      externalId: 'b-1',
      pipeline: 'Checkout',
      number: 12,
      commit: 'head',
      state,
      webUrl: 'https://buildkite.com/acme/checkout/builds/12',
      startedAt: null,
      finishedAt: null,
    });

    // when
    await builds.record({ ticket: followed, provider: 'buildkite', builds: [build('running')] });
    await builds.record({ ticket: followed, provider: 'buildkite', builds: [build('running')] });
    await builds.record({ ticket: followed, provider: 'buildkite', builds: [build('failed')] });

    // then
    const states = (await eventsOf('PAY-5')).flatMap((event) =>
      event?.name === 'BuildChanged' ? [event.payload.state] : [],
    );
    expect(states).toEqual(['running', 'failed']);
    expect(await db.prisma.build.count({ where: { ticketId: followed.id } })).toBe(1);
    expect((await builds.followed(developer)).map((one) => one.key)).toContain('PAY-5');
  });

  test('Given a red build of the head commit, when a rebuild of the same pipeline passes, then the head is announced passed', async () => {
    // given
    const ticket = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-6',
      slot: 1,
      status: 'pr_open',
      pullRequestId: 9,
    });
    await followedTickets.setHeadCommit(developer, {
      id: ticket?.id ?? '',
      claimedAt: ticket?.claimedAt ?? new Date(),
      commit: 'rebuilt',
    });
    const followed: BuildFollowedTicket = {
      id: ticket?.id ?? '',
      owner: developer,
      projectId,
      key: 'PAY-6',
      headCommit: 'rebuilt',
      remoteUrl: 'git@bitbucket.org:acme/checkout.git',
    };
    const build = (number: number, state: 'failed' | 'passed') => ({
      externalId: `b-${number}`,
      pipeline: 'Checkout',
      number,
      commit: 'rebuilt',
      state,
      webUrl: `https://buildkite.com/acme/checkout/builds/${number}`,
      startedAt: null,
      finishedAt: null,
    });

    // when
    await builds.record({ ticket: followed, provider: 'buildkite', builds: [build(20, 'failed')] });
    await builds.record({
      ticket: followed,
      provider: 'buildkite',
      builds: [build(20, 'failed'), build(21, 'passed')],
    });

    // then
    const states = (await eventsOf('PAY-6')).flatMap((event) =>
      event?.name === 'BuildChanged' ? [event.payload.state] : [],
    );
    expect(states).toEqual(['failed', 'passed']);
  });
});
