import { describe, expect, test } from 'vitest';
import type { CheckoutRequestOf } from '../../src/protocol/projects/projects.types';
import { CheckoutPlaceholdersUtils } from '../../src/projects/utils/checkout-placeholders.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { CheckoutLayoutUtils } from '../../src/projects/utils/checkout-layout.utils';
import { WorktreeFoldersUtils } from '../../src/projects/utils/worktree-folders.utils';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import { FolderNotUnderRoot } from '../../src/common/common.errors';

// Where a session works, with no git: `CheckoutLayoutUtils` lays a resolver's worktrees out beside
// its clone, named after the clone's folder even for a project named otherwise (D86), and a plan in
// its folder under the plans, one climbing out of them refused before any folder is made (D176);
// `WorktreeFoldersUtils` names the folders beside a clone, a slot's folder and its number, and a
// ticket's git data and the folder it is made in.
const folders = new WorktreeFoldersUtils();
const layout = new CheckoutLayoutUtils(
  { plansDir: '/home/dev/.tillerly/plans' } as RunnerConfig,
  new CheckoutPlaceholdersUtils(),
  folders,
  new PathContainmentUtils(),
);

// A project whose name is not its clone's folder: the folder decides where the worktrees are.
const request: CheckoutRequestOf<'worktrees'> = {
  kind: 'worktrees',
  source: 'folder',
  project: {
    id: 'project-1',
    name: 'Checkout service',
    remoteUrl: null,
    cloneUrl: null,
    baseBranch: 'main',
    sshKeyPath: null,
  },
  slot: 2,
  tickets: [{ key: 'PAY-1', branch: 'fix/PAY-1' }],
};

describe('CheckoutLayoutUtils: where a resolver session works (D86)', () => {
  test("Given a project named otherwise than its clone's folder, when its worktrees are laid out, then they are beside the clone, in the folder the listing reads and the other sessions' sandbox denies", async () => {
    const { area } = await layout.areaOf(request, async () => '/repos/checkout');

    expect(area.paths).toStrictEqual({
      repoPath: '/repos/checkout',
      worktreesDir: '/repos/checkout.tickets/slot-2',
    });
    expect(area.tickets.map(({ worktree }) => worktree)).toStrictEqual([
      '/repos/checkout.tickets/slot-2/PAY-1',
    ]);
    expect(folders.allOf('/repos/checkout')).toContain(folders.ticketsDirOf('/repos/checkout'));
    expect(area.otherSlotsTickets).toContain('/repos/checkout.tickets/slot-1');
  });
});

describe('CheckoutLayoutUtils: where a plan works (D176)', () => {
  test('Given a plan, then it works in its folder under the plans', async () => {
    const { area } = await layout.areaOf(
      { kind: 'plan', source: 'folder', planId: 'plan-1', repositories: [] },
      async () => '/repos/checkout',
    );

    expect(area.cwd).toBe('/home/dev/.tillerly/plans/plan-1');
  });

  test('Given a plan whose id the protocol did not hold, when it climbs out of the plans, then its area is refused before any folder is made', async () => {
    await expect(
      layout.areaOf(
        { kind: 'plan', source: 'folder', planId: '..', repositories: [] },
        async () => '/repos/checkout',
      ),
    ).rejects.toThrow(FolderNotUnderRoot);
  });
});

describe('WorktreeFoldersUtils: the folders of worktrees beside a clone', () => {
  test('Given a clone named with a trailing separator, when its folders are asked, then they are beside it, never in it', () => {
    expect(folders.allOf('/repos/checkout/')).toStrictEqual([
      '/repos/checkout.tickets',
      '/repos/checkout.auto-resolver',
    ]);
  });
});

describe('WorktreeFoldersUtils: a slot’s folder and a ticket’s repository in a folder of tickets', () => {
  test('Given folders of <clone>.tickets, when the slot of each is asked, then a slot’s folder up to MAX_SLOT_FOLDER has its number, and any other none', () => {
    expect(folders.slotOf('/repos/checkout.tickets/slot-2')).toBe(2);
    expect(folders.slotOf('/repos/checkout.tickets/slot-99')).toBe(99);
    expect(folders.slotOf('/repos/checkout.tickets/slot-100')).toBeNull();
    expect(folders.slotOf('/repos/checkout.tickets/slot-0')).toBeNull();
    expect(folders.slotOf('/repos/checkout.tickets/PAY-1')).toBeNull();
  });

  test('Given a ticket’s worktree, when its git data and the folder it is made in are asked, then they are beside it, each in a folder of its own that the checkout makes', () => {
    expect(folders.ticketRepositoryOf('/repos/checkout.tickets/slot-2/PAY-1')).toStrictEqual({
      gitData: '/repos/checkout.tickets/slot-2/.git-data/PAY-1',
      partial: '/repos/checkout.tickets/slot-2/.partial/PAY-1',
    });
    expect(folders.ticketDataDirsOf('/repos/checkout.tickets/slot-2')).toStrictEqual([
      '/repos/checkout.tickets/slot-2/.git-data',
      '/repos/checkout.tickets/slot-2/.partial',
    ]);
  });
});
