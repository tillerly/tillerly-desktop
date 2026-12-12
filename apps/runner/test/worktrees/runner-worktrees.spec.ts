import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import { RunnerWorktreesService } from '../../src/worktrees/runner-worktrees.service';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';
import type { WorktreeListingService } from '../../src/worktrees/worktree-listing.service';
import { WorktreeGone } from '../../src/worktrees/worktrees.errors';
import type { ListedWorktreeAt } from '../../src/worktrees/worktrees.interface';
import type {
  ListedWorktree,
  RunnerWorktreesBody,
} from '../../src/protocol/worktrees/worktrees.types';
import { TextUtils } from '../../src/common/utils/text.utils';

// RunnerWorktreesService's queue (D84): a deletion sent with its own ask apart from the listing's;
// its refusal and a failed listing after it both said; a session's listing sent after the deletion
// running; a deletion waiting dropped by a revocation.

const LISTED_ASK = new Date('2026-10-21T10:00:00.000Z');
const REMOVAL_ASK = new Date('2026-10-21T10:00:05.000Z');
// The tenant whose page asked (D175): carried back with the listing and the deletion.
const TENANT = 'tenant-acme';

const row = (folder: string): ListedWorktreeAt =>
  ({ listed: { id: `${folder}`.padEnd(16, '0'), folder } as ListedWorktree }) as ListedWorktreeAt;

// The Runner's worktrees over a listing it controls: what it lists each time, and a deletion that
// waits until `release` is called — so that a listing asked meanwhile is seen to wait its turn.
const worktreesOver = ({
  listings,
  removal = () => Promise.resolve(),
}: {
  listings: (() => Promise<ListedWorktreeAt[]>)[];
  removal?: () => Promise<void>;
}) => {
  const sent: RunnerWorktreesBody[] = [];
  const removed: string[] = [];
  const service = new RunnerWorktreesService(
    {
      configuration: () => Promise.resolve({ repositoriesFolder: '/repos' }),
      worktrees: (body: RunnerWorktreesBody) => {
        sent.push(body);
        return Promise.resolve();
      },
    } as unknown as ControlPlane,
    {
      listed: () => (listings.shift() ?? (() => Promise.resolve([])))(),
      remove: async (rows: readonly ListedWorktreeAt[], id: string) => {
        await removal();
        removed.push(id);
        return rows.some((each) => each.listed.id === id)
          ? undefined
          : Promise.reject(new WorktreeGone());
      },
      sendable: (rows: readonly ListedWorktreeAt[]) => rows.map((each) => each.listed),
    } as unknown as WorktreeListingService,
    new RunningSessionsService(),
    new ErrorUtils(),
    new TextUtils(),
    new CoalesceUtils(),
  );
  return { service, sent, removed };
};

describe("RunnerWorktreesService: the Runner's worktrees, listed and deleted (D84)", () => {
  test('Given a deletion asked, when it is done, then the listing after it is sent with that deletion and its own ask — the last listing asked is answered apart from it', async () => {
    const { service, sent, removed } = worktreesOver({
      listings: [
        () => Promise.resolve([row('pay1'), row('pay2')]),
        () => Promise.resolve([row('pay2')]),
      ],
    });
    service.heard({ askedAt: LISTED_ASK, tenantId: TENANT });

    await service.remove(row('pay1').listed.id, { askedAt: REMOVAL_ASK, tenantId: TENANT });

    expect(removed).toEqual([row('pay1').listed.id]);
    expect(sent).toEqual([
      {
        askedAt: LISTED_ASK,
        tenantId: TENANT,
        worktrees: [row('pay2').listed],
        failure: null,
        removal: { worktree: row('pay1').listed.id, askedAt: REMOVAL_ASK, failure: null },
      },
    ]);
  });

  test('Given a deletion refused and the listing after it failing, when it is sent, then both say why', async () => {
    const { service, sent } = worktreesOver({
      listings: [() => Promise.resolve([]), () => Promise.reject(new Error('disk gone'))],
    });

    await service.remove(row('pay1').listed.id, { askedAt: REMOVAL_ASK, tenantId: TENANT });

    expect(sent).toEqual([
      {
        askedAt: null,
        tenantId: TENANT,
        worktrees: null,
        failure: 'disk gone',
        removal: {
          worktree: row('pay1').listed.id,
          askedAt: REMOVAL_ASK,
          failure: 'This worktree is no longer on this machine',
        },
      },
    ]);
  });

  test('Given a session that ends while a deletion runs, when its listing is asked, then it is sent after the deletion’s: the API receives them in the order they were made', async () => {
    let release: () => void = () => undefined;
    const { service, sent } = worktreesOver({
      listings: [() => Promise.resolve([row('pay1')]), () => Promise.resolve([])],
      removal: () => new Promise<void>((resolve) => (release = resolve)),
    });

    const deleting = service.remove(row('pay1').listed.id, {
      askedAt: REMOVAL_ASK,
      tenantId: TENANT,
    });
    const listing = service.send();
    await new Promise((resolve) => setTimeout(resolve, 10));
    release();
    await Promise.all([deleting, listing]);

    expect(sent.map((body) => body.removal?.worktree ?? 'listing')).toEqual([
      row('pay1').listed.id,
      'listing',
    ]);
  });

  test('Given the Runner revoked while a deletion waits its turn, when its turn comes, then it never runs and nothing is sent of it', async () => {
    let release: () => void = () => undefined;
    const { service, sent, removed } = worktreesOver({
      listings: [() => new Promise((resolve) => (release = () => resolve([row('pay1')])))],
    });

    const listing = service.send();
    const deleting = service.remove(row('pay1').listed.id, {
      askedAt: REMOVAL_ASK,
      tenantId: TENANT,
    });
    service.forget();
    release();
    await Promise.all([listing, deleting]);

    expect(removed).toEqual([]);
    expect(sent.every((body) => body.removal === null)).toBe(true);
  });
});
