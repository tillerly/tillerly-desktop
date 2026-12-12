import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { BuilderTicketRef } from '../../src/builder/builder.interface';
import type { BuilderService } from '../../src/builder/builder.service';
import type { ProjectRecord } from '../../src/projects/projects.interface';
import type { ProjectQueriesService } from '../../src/projects/project-queries.service';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { presenceOver, runnerOwnersOver, userOfMember } from '../runners/runner-owners-fixtures';
import type { PairedRunnerRef, RunnerAsk } from '../../src/runners/runners.interface';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';
import type { PlanWorkRun } from '../../src/runs/runs.interface';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import type { TicketRecord } from '../../src/work/work.interface';
import { WorktreeMapper } from '../../src/worktrees/worktree.mapper';
import { WorktreesService } from '../../src/worktrees/worktrees.service';
import type {
  ListedWorktree,
  RunnerWorktreesBody,
} from '@tillerly/runner/protocol/worktrees/worktrees.types';
import { WorktreesStateUtils } from '../../src/worktrees/utils/worktrees-state.utils';
import { WorktreeUseUtils } from '../../src/worktrees/utils/worktree-use.utils';

// WorktreesService over the real presence and answers (D84, D175): a worktree's project by its
// clone's remote in another form or by its folder, and what keeps it, each refusal with its code;
// Delete and Refresh awaited on their rows through listings that are not their answer; one
// machine's worktrees in every tenant of its person.
//
// What keeps a worktree: its slot (the folder's before the ticket's), its ticket, another project,
// a planner's slot number, an old layout's ticket's slot, the second of two projects of one
// repository, any session for a worktree of no project. The Builder ticket of a worktree's folder
// by its id, none for a folder of no Builder ticket. Delete refused (not listed, offline) asking
// nothing; two deletions awaited through a listing that is not their answer, then one failed on its
// row and the other gone; a late answer to an older deletion; Refresh, a failed listing keeping the
// last one and its time; a first listing failed; another Runner's report starting over.

const BEA: OwnerRef = { tenantId: 'organization-1', memberId: 'member-bea' };
// Bea in her own tenant (D174): the same person, the same machine, its worktrees the same.
const BEA_ALONE: OwnerRef = { tenantId: 'personal-bea', memberId: 'member-bea-alone' };
const RUNNER: PairedRunnerRef = { runnerId: 'runner-bea', userId: userOfMember(BEA), name: 'mac' };
const NOW = new Date('2026-10-21T10:00:00.000Z');

const CHECKOUT = {
  id: 'project-checkout',
  name: 'checkout',
  path: null,
  remoteUrl: 'git@bitbucket.org:acme/checkout.git',
} as ProjectRecord;

const listed = (folder: string, overrides: Partial<ListedWorktree> = {}): ListedWorktree => ({
  id: `${folder
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '0')
    .padEnd(16, '0')}`.slice(0, 16),
  layout: 'slot',
  path: `/Users/bea/repos/checkout.tickets/slot-1/${folder}`,
  folder,
  slot: 1,
  clone: '/Users/bea/repos/checkout',
  repository: 'checkout',
  // The clone's remote in another form than the project's: one repository all the same.
  remoteUrl: 'https://bitbucket.org/acme/checkout.git',
  branch: `fix/${folder}`,
  changedAt: '2026-10-20T10:00:00.000Z',
  uncommitted: false,
  notPushed: 0,
  unread: null,
  ...overrides,
});

const report = (body: Partial<RunnerWorktreesBody>): RunnerWorktreesBody => ({
  askedAt: body.askedAt ?? null,
  tenantId: body.tenantId ?? null,
  worktrees: body.worktrees === undefined ? [] : body.worktrees,
  failure: body.failure ?? null,
  removal: body.removal ?? null,
});

const session = (run: Partial<PlanWorkRun>): PlanWorkRun => ({
  id: 'run-1',
  status: 'running',
  actorType: 'resolver',
  slot: 1,
  projectId: CHECKOUT.id,
  ticketKey: null,
  ...run,
});

const ticket = (key: string, slot: number, projectId = CHECKOUT.id): TicketRecord =>
  ({ key, slot, projectId, owner: BEA }) as TicketRecord;

// The service over the real presence and answers, Bea a member of an organization and of her own
// tenant (D175), the member's projects, sessions, tickets and Builder tickets as their modules answer
// them — the organization's unless a test gives her own tenant's.
const worktreesOf = ({
  active = [],
  tickets = [],
  projects = [CHECKOUT],
  builderTickets = [],
  activeAlone = [],
}: {
  active?: PlanWorkRun[];
  tickets?: TicketRecord[];
  projects?: ProjectRecord[];
  builderTickets?: BuilderTicketRef[];
  // The sessions of her own tenant.
  activeAlone?: PlanWorkRun[];
} = {}) => {
  const owners = runnerOwnersOver([
    { owner: BEA, userId: RUNNER.userId },
    { owner: BEA_ALONE, userId: RUNNER.userId },
  ]);
  const presence = presenceOver(undefined, owners);
  const asked: RunnerAsk[] = [];
  presence.asks.subscribe((ask) => asked.push(ask));
  const answers = new RunnerAnswerUtils();
  const activeIn: Record<string, PlanWorkRun[]> = {
    [BEA.tenantId]: active,
    [BEA_ALONE.tenantId]: activeAlone,
  };
  const service = new WorktreesService(
    presence,
    owners,
    answers,
    { allRecords: () => Promise.resolve(projects) } as unknown as ProjectQueriesService,
    { byKeys: () => Promise.resolve(tickets) } as unknown as TicketQueriesService,
    {
      activeOf: (owner: OwnerRef) => Promise.resolve(activeIn[owner.tenantId] ?? []),
    } as unknown as RunQueriesService,
    { refsOf: () => Promise.resolve(builderTickets) } as unknown as BuilderService,
    new WorktreeUseUtils(new RepositoryUrlUtils()),
    new WorktreesStateUtils(answers),
    new WorktreeMapper(),
  );
  return { service, presence, asked };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => vi.useRealTimers());

describe("WorktreesService: the worktrees of a member's Runner (D84)", () => {
  test("Given the Runner's listing, when the page reads it, then each worktree is of the member's project of its clone — by its remote, or by its folder when the project has no remote —; one of another repository of none", async () => {
    const cart = {
      id: 'project-cart',
      name: 'cart',
      path: '/Users/bea/repos/cart',
      remoteUrl: null,
    };
    const { service } = worktreesOf({ projects: [CHECKOUT, cart as ProjectRecord] });
    await service.reported(
      RUNNER,
      report({
        worktrees: [
          listed('PAY-1'),
          listed('CART-1', { clone: '/Users/bea/repos/cart', remoteUrl: null }),
          listed('OPS-9', {
            remoteUrl: 'git@bitbucket.org:acme/ops.git',
            layout: 'auto_resolver',
            slot: null,
          }),
        ],
      }),
    );

    const view = await service.view(BEA);

    expect(view).toMatchObject({ answer: 'none', listedAt: NOW.toISOString(), failure: null });
    expect(view.worktrees).toMatchObject([
      { ticket: 'PAY-1', project: { id: CHECKOUT.id }, oldLayout: false, removal: null },
      { ticket: 'CART-1', project: { id: 'project-cart', name: 'cart' } },
      { ticket: 'OPS-9', project: null, oldLayout: true, inUse: false },
    ]);
  });

  test('Given a worktree whose folder is the key of a Builder ticket, when the page reads it, then it names that ticket, to open it; one of no Builder ticket names none', async () => {
    const { service } = worktreesOf({
      builderTickets: [{ id: 'builder-ticket-pay-1', key: 'PAY-1' }],
    });
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1'), listed('PAY-2')] }));

    const view = await service.view(BEA);

    expect(view.worktrees).toMatchObject([
      { ticket: 'PAY-1', builderTicketId: 'builder-ticket-pay-1' },
      { ticket: 'PAY-2', builderTicketId: null },
    ]);
  });

  test('Given a worktree whose clone was made on its code host’s SSH endpoint, when the page reads it, then it is its project’s, and a session of another project on its slot does not keep it (D164)', async () => {
    const { service } = worktreesOf({ active: [session({ projectId: 'project-other' })] });
    await service.reported(
      RUNNER,
      report({
        worktrees: [
          listed('PAY-1', { remoteUrl: 'ssh://git@altssh.bitbucket.org:443/acme/checkout.git' }),
        ],
      }),
    );

    expect((await service.view(BEA)).worktrees).toMatchObject([
      { ticket: 'PAY-1', project: { id: CHECKOUT.id }, inUse: false },
    ]);
  });

  test.each([
    ['a resolver session on its slot', { active: [session({ slot: 1 })] }, 'PAY-1', true],
    ['a resolver session on another slot', { active: [session({ slot: 2 })] }, 'PAY-1', false],
    [
      "a resolver session on the slot of its ticket's row, not its folder's",
      { active: [session({ slot: 2 })], tickets: [ticket('PAY-1', 2)] },
      'PAY-1',
      false,
    ],
    [
      'a session following up its ticket, from another slot',
      { active: [session({ slot: 2, ticketKey: 'PAY-1' })] },
      'PAY-1',
      true,
    ],
    [
      "a session on its ticket's key of another project",
      { active: [session({ slot: 2, ticketKey: 'PAY-1', projectId: 'project-other' })] },
      'PAY-1',
      false,
    ],
    [
      'a session on its slot of another project',
      { active: [session({ projectId: 'project-other' })] },
      'PAY-1',
      false,
    ],
    [
      'a planner on its slot number',
      { active: [session({ actorType: 'planner', slot: 1 })] },
      'PAY-1',
      false,
    ],
    [
      "a session on the slot of its ticket, for one of a layout before the slots' folders",
      { active: [session({ slot: 3 })], tickets: [ticket('PAY-7', 3)] },
      'PAY-7',
      true,
    ],
    [
      'a session on the second of two projects of its repository',
      {
        active: [session({ projectId: 'project-twin' })],
        projects: [
          CHECKOUT,
          {
            id: 'project-twin',
            name: CHECKOUT.name,
            path: CHECKOUT.path,
            remoteUrl: CHECKOUT.remoteUrl,
          } as ProjectRecord,
        ],
      },
      'PAY-1',
      true,
    ],
    [
      'any session, for a worktree of no project of the member',
      { active: [session({ projectId: 'project-other', slot: 4 })], projects: [] },
      'PAY-1',
      true,
    ],
    ['no session, for a worktree of no project of the member', { projects: [] }, 'PAY-1', false],
  ])(
    'Given %s, when the page reads the worktree, then whether a session keeps it says so',
    async (_, setup, folder, inUse) => {
      const { service } = worktreesOf(setup);
      const old = folder === 'PAY-7' ? { layout: 'tickets' as const, slot: null } : {};
      await service.reported(RUNNER, report({ worktrees: [listed(folder, old)] }));

      expect((await service.view(BEA)).worktrees[0]?.inUse).toBe(inUse);
    },
  );

  test.each([
    [
      'a session on its ticket',
      { active: [session({ slot: 2, ticketKey: 'PAY-1' })] },
      'WORKTREE_IN_USE',
    ],
    ['a resolver session on its slot', { active: [session({ slot: 1 })] }, 'WORKTREE_SLOT_IN_USE'],
    [
      'a session, for a worktree of no project',
      { active: [session({ projectId: 'project-other' })], projects: [] },
      'WORKTREE_OF_NO_PROJECT_IN_USE',
    ],
  ])(
    'Given %s, when its deletion is asked, then it is refused saying why, and the Runner is asked nothing',
    async (_, setup, code) => {
      const { service, presence, asked } = worktreesOf(setup);
      await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));
      presence.arrived(RUNNER);

      await expect(service.remove(BEA, listed('PAY-1').id)).rejects.toMatchObject({ code });
      expect(asked).toEqual([]);
      presence.left(RUNNER);
    },
  );

  test('Given a worktree not in the last listing, or a Runner not connected, when its deletion is asked, then it is refused and the Runner is asked nothing', async () => {
    const { service, presence, asked } = worktreesOf();
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));
    presence.arrived(RUNNER);

    await expect(service.remove(BEA, 'ffffffffffffffff')).rejects.toMatchObject({
      code: 'WORKTREE_NOT_LISTED',
    });
    presence.left(RUNNER);
    await expect(service.remove(BEA, listed('PAY-1').id)).rejects.toMatchObject({
      code: 'RUNNER_OFFLINE',
    });
    expect(asked).toEqual([]);
  });

  test("Given two deletions asked, when a listing that is not their answer arrives — a session ended —, then both are still awaited, each on its row; when each one's own answer arrives, the one that failed says why on its row, the other is gone", async () => {
    const { service, presence, asked } = worktreesOf();
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1'), listed('PAY-2')] }));
    presence.arrived(RUNNER);

    await service.remove(BEA, listed('PAY-1').id);
    await service.remove(BEA, listed('PAY-2').id);
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1'), listed('PAY-2')] }));

    expect(asked.map((ask) => [ask.request, ask.worktree])).toEqual([
      ['removeWorktree', listed('PAY-1').id],
      ['removeWorktree', listed('PAY-2').id],
    ]);
    expect((await service.view(BEA)).worktrees.map((row) => row.removal)).toEqual([
      { answer: 'waiting', failure: null },
      { answer: 'waiting', failure: null },
    ]);

    await service.reported(
      RUNNER,
      report({
        worktrees: [listed('PAY-1'), listed('PAY-2')],
        removal: {
          worktree: listed('PAY-1').id,
          askedAt: asked[0]?.askedAt ?? NOW,
          failure: 'A session runs in the folder of slot 1: delete this worktree once it ends',
        },
      }),
    );
    await service.reported(
      RUNNER,
      report({
        worktrees: [listed('PAY-1')],
        removal: { worktree: listed('PAY-2').id, askedAt: asked[1]?.askedAt ?? NOW, failure: null },
      }),
    );

    expect(await service.view(BEA)).toMatchObject({
      answer: 'none',
      failure: null,
      worktrees: [
        {
          ticket: 'PAY-1',
          removal: {
            answer: 'none',
            failure: 'A session runs in the folder of slot 1: delete this worktree once it ends',
          },
        },
      ],
    });
    presence.left(RUNNER);
  });

  test('Given a deletion asked again, when the answer to the one before arrives late, then the one asked last is still awaited', async () => {
    const { service, presence } = worktreesOf();
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));
    presence.arrived(RUNNER);
    const first = new Date(NOW);
    await service.remove(BEA, listed('PAY-1').id);
    vi.setSystemTime(new Date(NOW.getTime() + 1000));
    await service.remove(BEA, listed('PAY-1').id);

    await service.reported(
      RUNNER,
      report({
        worktrees: [listed('PAY-1')],
        removal: { worktree: listed('PAY-1').id, askedAt: first, failure: 'gone' },
      }),
    );

    expect((await service.view(BEA)).worktrees[0]?.removal).toEqual({
      answer: 'waiting',
      failure: null,
    });
    presence.left(RUNNER);
  });

  test('Given a connected Runner, when Refresh is pressed, then it is asked to list its worktrees again and the answer awaited; when the listing fails, the last one is kept with the time it was listed, and why is said', async () => {
    const { service, presence, asked } = worktreesOf();
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));
    presence.arrived(RUNNER);
    vi.setSystemTime(new Date(NOW.getTime() + 60_000));

    await service.refresh(BEA);

    expect(asked.map((ask) => [ask.request, ask.worktree])).toEqual([['worktrees', null]]);
    expect((await service.view(BEA)).answer).toBe('waiting');

    await service.reported(
      RUNNER,
      report({
        askedAt: asked[0]?.askedAt ?? null,
        worktrees: null,
        failure: 'The API answered 500',
      }),
    );

    expect(await service.view(BEA)).toMatchObject({
      answer: 'none',
      listedAt: NOW.toISOString(),
      failure: 'The API answered 500',
      worktrees: [{ ticket: 'PAY-1' }],
    });
    presence.left(RUNNER);
  });

  test('Given a first listing that failed, when the page reads it, then nothing was ever listed: no time is said', async () => {
    const { service } = worktreesOf();
    await service.reported(RUNNER, report({ worktrees: null, failure: 'no folder' }));

    expect(await service.view(BEA)).toMatchObject({ listedAt: null, worktrees: [] });
  });

  test("Given the member paired another Runner, when its first report arrives, then the last one's worktrees are no longer shown", async () => {
    const { service } = worktreesOf();
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));

    await service.reported(
      { runnerId: 'runner-bea-2', userId: RUNNER.userId, name: RUNNER.name },
      report({ worktrees: null, failure: 'no folder' }),
    );

    expect(await service.view(BEA)).toMatchObject({ listedAt: null, worktrees: [] });
  });
});

describe("WorktreesService: one machine's worktrees in every tenant of its person (D175)", () => {
  test("Given a listing that Bea's organization asked, when it arrives, then it answers that tenant's ask, and her own tenant's list is the same listing while its ask still waits", async () => {
    const { service, presence, asked } = worktreesOf();
    presence.arrived(RUNNER);
    await service.refresh(BEA);
    await service.refresh(BEA_ALONE);
    const ofOrganization = asked.at(0);

    await service.reported(
      RUNNER,
      report({
        askedAt: ofOrganization?.askedAt ?? null,
        tenantId: BEA.tenantId,
        worktrees: [listed('PAY-1')],
      }),
    );

    expect(asked.map((ask) => ask.tenantId)).toEqual([BEA.tenantId, BEA_ALONE.tenantId]);
    expect(await service.view(BEA)).toMatchObject({
      answer: 'none',
      worktrees: [{ ticket: 'PAY-1' }],
    });
    expect(await service.view(BEA_ALONE)).toMatchObject({
      answer: 'waiting',
      worktrees: [{ ticket: 'PAY-1' }],
    });
    presence.left(RUNNER);
  });

  test('Given a listing nobody asked — at a hello, a session ended —, when it arrives, then every tenant of the person lists it', async () => {
    const { service } = worktreesOf();

    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));

    expect((await service.view(BEA)).worktrees).toMatchObject([{ ticket: 'PAY-1' }]);
    expect((await service.view(BEA_ALONE)).worktrees).toMatchObject([{ ticket: 'PAY-1' }]);
  });

  test("Given a resolver of Bea's organization running on a worktree's slot, when her own tenant asks to delete it, then it is refused: a session of the person, in any tenant, keeps it", async () => {
    const { service, presence, asked } = worktreesOf({ active: [session({ slot: 1 })] });
    await service.reported(RUNNER, report({ worktrees: [listed('PAY-1')] }));
    presence.arrived(RUNNER);

    await expect(service.remove(BEA_ALONE, listed('PAY-1').id)).rejects.toMatchObject({
      code: 'WORKTREE_SLOT_IN_USE',
    });
    expect(asked).toEqual([]);
    presence.left(RUNNER);
  });
});
