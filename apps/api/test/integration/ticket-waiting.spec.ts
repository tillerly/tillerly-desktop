import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PaginationUtils } from '../../src/common/utils/pagination.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaFollowedTicketRepository } from '../../src/work/tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from '../../src/work/tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import { TicketEventsUtils } from '../../src/work/tickets/utils/ticket-events.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from '../../src/work/tickets/utils/ticket-waiting.utils';
import { createProject, migratedDatabase, type TestDatabase, developer } from './database';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// Since when a ticket waits for an answer, on a migrated PostgreSQL database: `waitingSince` is
// recorded when a ticket is set `needs_human`, kept by a write that sets no status, and cleared by
// each statement that sets another.
let db: TestDatabase;
let tickets: PrismaTicketRepository;
let followed: PrismaFollowedTicketRepository;
let projectId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  const mapper = new TicketMapper(
    new TicketSessionsUtils(),
    new BuildStateUtils(),
    new PlannedTicketUtils(new TicketBranchUtils()),
    new CodeHostsService([], new RepositoryUrlUtils()),
    new OwnerUtils(),
    new OptionalUtils(),
  );
  followed = new PrismaFollowedTicketRepository(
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
  projectId = (await createProject(db.prisma)).id;
}, 60_000);

afterAll(() => db.close());

const waitingSinceOf = async (key: string) =>
  (await db.prisma.ticket.findFirstOrThrow({ where: { projectId, key } })).waitingSince;

describe('Since when a ticket waits for an answer, on a migrated PostgreSQL database', () => {
  test('Given a resolver that asks a question, when it sets its ticket needs_human, then the moment is recorded, and kept by a write that sets no status', async () => {
    // given
    await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-1',
      slot: 1,
      status: 'in_progress',
    });
    const ref = { projectId, key: 'PAY-1', slot: 1 };
    const before = new Date();

    // when
    await tickets.changeOwn(developer, ref, { status: 'needs_human' });
    const asked = await waitingSinceOf('PAY-1');
    await tickets.changeOwn(developer, ref, { notes: 'asked which fee applies' });

    // then
    expect(asked?.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(await waitingSinceOf('PAY-1')).toEqual(asked);
  });

  test('Given a ticket waiting for an answer, when any write sets another status, then the moment is cleared', async () => {
    // given
    const created = await tickets.create({
      owner: developer,
      projectId,
      key: 'PAY-2',
      slot: 1,
      status: 'needs_human',
    });
    const id = created?.id ?? '';
    const cleared: (Date | null)[] = [await waitingSinceOf('PAY-2')];

    // when: the resolver, the dashboard, the pull request sync, each from needs_human
    await tickets.changeOwn(
      developer,
      { projectId, key: 'PAY-2', slot: 1 },
      { status: 'in_progress' },
    );
    cleared.push(await waitingSinceOf('PAY-2'));
    await tickets.change(developer, id, { status: 'needs_human' });
    await tickets.change(developer, id, { status: 'pushed' });
    cleared.push(await waitingSinceOf('PAY-2'));
    await tickets.change(developer, id, { status: 'needs_human' });
    await followed.recordPullRequest(
      developer,
      { id, claimedAt: created?.claimedAt ?? new Date(), status: 'needs_human' },
      { pullRequestId: 7, status: 'pr_open' },
    );
    cleared.push(await waitingSinceOf('PAY-2'));

    // then
    expect(cleared[0]).toBeInstanceOf(Date);
    expect(cleared.slice(1)).toEqual([null, null, null]);
  });
});
