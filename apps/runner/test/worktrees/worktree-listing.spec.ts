import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { chmod, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { TicketPlace } from '../../src/projects/projects.interface';
import { CloneTurnsService } from '../../src/projects/clone-turns.service';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { RepositoryScannerUtils } from '../../src/projects/utils/repository-scanner.utils';
import { ServedClonesUtils } from '../../src/projects/utils/served-clones.utils';
import { WorktreeFoldersUtils } from '../../src/projects/utils/worktree-folders.utils';
import { WorktreeListingService } from '../../src/worktrees/worktree-listing.service';
import { TicketWorktreeStrategy } from '../../src/worktrees/ticket-worktree.strategy';
import { AutoResolverWorktreeStrategy } from '../../src/worktrees/auto-resolver-worktree.strategy';
import { WorktreeGitUtils } from '../../src/worktrees/utils/worktree-git.utils';
import { WorktreePlacesUtils } from '../../src/worktrees/utils/worktree-places.utils';
import type { ListedWorktreeAt } from '../../src/worktrees/worktrees.interface';
import type { ListedWorktree } from '../../src/protocol/worktrees/worktrees.types';
import {
  type CodeHostOnDisk,
  codeHostOnDisk,
  git,
  TicketRepositoriesOnDisk,
} from '../projects/code-host-on-disk';
import { gitUtils, processUtils } from '../common/runner-utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// WorktreeListingService with its two strategies over a real code host on disk, the member's clone
// and a ticket's repository of each layout (D84): what is listed, what a session put there never
// run nor followed, and a deletion by id.
//
// Each worktree listed with its git state, a worktree the member made not; a clone nested in groups
// under the clones' folder; a slot a session runs in not read, its path spelled through a link; a
// configuration a session wrote rewritten and its hooks emptied before git reads it; a submodule's
// filter and the filter of git data a session pointed a `.git` at never run; links a session put as
// `.git-data` and in a git data's place neither listed nor followed, nothing out of the folder
// written or deleted; a repository git cannot read said, the others listed; a folder it may not
// list passed over; a stopped listing stops; a deletion by id removes a repository whole and a git
// worktree, locked or not, with its local branch — not the base branch —, the others left; refused
// when a session starts in the slot after the listing, or for an id not listed; `sendable` leaves
// out a row the API refuses and cuts to a body it takes.

let base: string;
let host: CodeHostOnDisk;
let repos: string;
const signal = new AbortController().signal;
const processes = processUtils();
const tickets = new TicketRepositoriesOnDisk(processes);
// No session runs, or one runs in these slots' folders.
const idle = () => new Set<string>();
const busyIn = (dir: string) => () => new Set([dir]);

// The Runner's listing over a real member's folder and its own folder of clones, with the strategy of
// each layout as WorktreesModule builds them.
const listing = () => {
  const git = gitUtils(processes);
  const scanner = new RepositoryScannerUtils(
    git,
    new RealPathUtils(new FileFailureUtils()),
    new OptionalUtils(),
  );
  const folders = new WorktreeFoldersUtils();
  const worktreeGit = new WorktreeGitUtils(git);
  const places = new WorktreePlacesUtils(new RealPathUtils(new FileFailureUtils()));
  return new WorktreeListingService(
    new ServedClonesUtils(
      { clonesDir: join(base, 'clones') } as RunnerConfig,
      scanner,
      folders,
      new RealPathUtils(new FileFailureUtils()),
      new OptionalUtils(),
      new FileFailureUtils(),
    ),
    new CloneTurnsService(),
    new RealPathUtils(new FileFailureUtils()),
    new TicketWorktreeStrategy(
      folders,
      new RealPathUtils(new FileFailureUtils()),
      tickets,
      worktreeGit,
      places,
    ),
    new AutoResolverWorktreeStrategy(
      folders,
      new RealPathUtils(new FileFailureUtils()),
      scanner,
      worktreeGit,
      places,
    ),
  );
};

// A ticket's repository of the morning's layout, before the slots' folders: directly in
// <repository>.tickets.
const morningPlaceOf = (key: string, branch: string): TicketPlace => {
  const dir = join(repos, 'checkout.tickets');
  return {
    ...host.placeOf(key, branch),
    worktree: join(dir, key),
    gitData: join(dir, '.git-data', key),
    partial: join(dir, '.partial', key),
  };
};

const byFolder = (rows: ListedWorktreeAt[]) =>
  Object.fromEntries(rows.map((row) => [row.listed.folder, row.listed]));

const idOf = (rows: ListedWorktreeAt[], folder: string) =>
  rows.find((row) => row.listed.folder === folder)?.listed.id ?? '';

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'atw-worktrees-')));
  host = codeHostOnDisk(base);
  repos = join(base, 'repos');
  // PAY-1 in slot 1, with a commit not pushed and a change not committed.
  const pay1 = host.placeOf('PAY-1', 'fix/PAY-1');
  await tickets.ready(pay1, signal);
  writeFileSync(join(pay1.worktree, 'cart.txt'), 'two');
  git(['-C', pay1.worktree, 'commit', '-q', '-am', 'two']);
  writeFileSync(join(pay1.worktree, 'cart.txt'), 'three');
  // PAY-2 of the morning's layout, clean.
  await tickets.ready(morningPlaceOf('PAY-2', 'fix/PAY-2'), signal);
  // PAY-3 a git worktree of the clone, of the former layout; and one the member made.
  git([
    '-C',
    host.clone,
    'worktree',
    'add',
    '-q',
    '-b',
    'fix/PAY-3',
    join(repos, 'checkout.auto-resolver', 'PAY-3'),
    'origin/develop',
  ]);
  git([
    '-C',
    host.clone,
    'worktree',
    'add',
    '-q',
    '-b',
    'mine',
    join(base, 'elsewhere', 'mine'),
    'origin/develop',
  ]);
});

afterEach(() => rm(base, { recursive: true, force: true }));

describe("WorktreeListingService: the Runner's worktrees, on its machine (D84)", () => {
  test("Given a clone of the member's folder with tickets' repositories of each layout, when they are listed, then each is, with its git state; a worktree the member made is not", async () => {
    const rows = byFolder(await listing().listed(repos, idle, signal));

    expect(Object.keys(rows).sort()).toEqual(['PAY-1', 'PAY-2', 'PAY-3']);
    expect(rows['PAY-1']).toMatchObject({
      layout: 'slot',
      slot: 1,
      clone: host.clone,
      repository: 'checkout',
      remoteUrl: host.remote,
      branch: 'fix/PAY-1',
      uncommitted: true,
      notPushed: 1,
      unread: null,
      changedAt: expect.any(String),
    });
    expect(rows['PAY-2']).toMatchObject({
      layout: 'tickets',
      slot: null,
      branch: 'fix/PAY-2',
      uncommitted: false,
      notPushed: 0,
    });
    expect(rows['PAY-3']).toMatchObject({
      layout: 'auto_resolver',
      branch: 'fix/PAY-3',
      uncommitted: false,
      notPushed: 0,
    });
  });

  test("Given a clone of the code host nested in groups under the Runner's folder of clones, when the worktrees are listed, then its tickets' repositories are", async () => {
    const nested = join(base, 'clones', 'gitlab.example', 'acme', 'payments', 'checkout');
    git(['clone', '-q', host.remote, nested]);
    await tickets.ready(
      {
        ...host.placeOf('PAY-9', 'fix/PAY-9'),
        clone: nested,
        worktree: join(`${nested}.tickets`, 'slot-2', 'PAY-9'),
        gitData: join(`${nested}.tickets`, 'slot-2', '.git-data', 'PAY-9'),
        partial: join(`${nested}.tickets`, 'slot-2', '.partial', 'PAY-9'),
      },
      signal,
    );

    const rows = byFolder(await listing().listed(repos, idle, signal));

    expect(rows['PAY-9']).toMatchObject({ layout: 'slot', slot: 2, clone: nested });
  });

  test("Given a session running in slot 1's folder — however its path is spelled —, when the worktrees are listed, then git runs in none of its tickets' repositories: their state is not read, and says why", async () => {
    symlinkSync(repos, join(base, 'alias'));

    const rows = byFolder(
      await listing().listed(
        repos,
        busyIn(join(base, 'alias', 'checkout.tickets', 'slot-1')),
        signal,
      ),
    );

    expect(rows['PAY-1']).toMatchObject({
      branch: null,
      uncommitted: null,
      notPushed: null,
      unread: 'session',
    });
    expect(rows['PAY-2']).toMatchObject({ uncommitted: false, unread: null });
  });

  test("Given a ticket's configuration a session wrote, when its repository is listed, then git reads it only once it is the Runner's again (D86)", async () => {
    const config = join(host.slotDir, '.git-data', 'PAY-1', 'config');
    writeFileSync(
      config,
      `${readFileSync(config, 'utf8')}[alias]\n\tinjected = !touch ${join(base, 'ran')}\n`,
    );
    mkdirSync(join(host.slotDir, '.git-data', 'PAY-1', 'hooks'), { recursive: true });
    writeFileSync(
      join(host.slotDir, '.git-data', 'PAY-1', 'hooks', 'post-index-change'),
      '#!/bin/sh\ntouch ran\n',
    );

    await listing().listed(repos, idle, signal);

    expect(readFileSync(config, 'utf8')).not.toContain('injected');
    expect(existsSync(join(host.slotDir, '.git-data', 'PAY-1', 'hooks', 'post-index-change'))).toBe(
      false,
    );
  });

  test("Given a submodule a session committed in a ticket's repository, with a filter of its own, when the worktrees are listed, then git never enters it: its filter never runs", async () => {
    const worktree = join(host.slotDir, 'PAY-1');
    const sub = join(worktree, 'sub');
    git(['init', '-q', sub]);
    writeFileSync(join(sub, 'file.txt'), 'one');
    git(['-C', sub, 'add', '.']);
    git(['-C', sub, 'commit', '-q', '-m', 'one']);
    git(['-C', worktree, 'add', 'sub']);
    git(['-C', worktree, 'commit', '-q', '-m', 'sub']);
    git(['-C', sub, 'config', 'filter.x.clean', `touch ${join(base, 'ran')}; cat`]);
    writeFileSync(join(sub, '.gitattributes'), '* filter=x\n');
    writeFileSync(join(sub, 'file.txt'), 'two');

    const rows = byFolder(await listing().listed(repos, idle, signal));

    expect(existsSync(join(base, 'ran'))).toBe(false);
    expect(rows['PAY-1']).toMatchObject({ uncommitted: true });
  });

  test("Given a git worktree of the clone whose `.git` a session pointed at git data of its own, with a filter, when the worktrees are listed, then git reads it through the clone's git data: the filter never runs", async () => {
    const worktree = join(repos, 'checkout.auto-resolver', 'PAY-3');
    const evil = join(base, 'evil.git');
    git(['init', '-q', '--bare', evil]);
    git(['--git-dir', evil, 'config', 'filter.x.clean', `touch ${join(base, 'ran')}; cat`]);
    writeFileSync(join(worktree, '.git'), `gitdir: ${evil}\n`);
    writeFileSync(join(worktree, '.gitattributes'), '* filter=x\n');
    writeFileSync(join(worktree, 'cart.txt'), 'changed');

    const rows = byFolder(await listing().listed(repos, idle, signal));

    expect(existsSync(join(base, 'ran'))).toBe(false);
    expect(rows['PAY-3']).toMatchObject({ branch: 'fix/PAY-3', uncommitted: true });
  });

  test('Given links a session put in <repository>.tickets — its git data at another repository, the folder of the git data at the home with a folder named as one of the home —, when the worktrees are listed and deleted, then neither is listed, and nothing out of it is written nor deleted', async () => {
    const tickets = join(repos, 'checkout.tickets');
    const victim = join(base, 'victim');
    git(['init', '-q', victim]);
    writeFileSync(join(victim, '.git', 'hooks', 'kept'), 'x');
    const victimConfig = readFileSync(join(victim, '.git', 'config'), 'utf8');
    // PAY-2's git data, a link to the victim's.
    await rm(join(tickets, '.git-data', 'PAY-2'), { recursive: true });
    symlinkSync(join(victim, '.git'), join(tickets, '.git-data', 'PAY-2'));
    // The folder of slot 1's git data, a link to a home with a Documents folder, and a Documents
    // folder beside the tickets.
    const home = join(base, 'home');
    mkdirSync(join(home, 'Documents'), { recursive: true });
    mkdirSync(join(home, 'PAY-1'), { recursive: true });
    renameSync(join(host.slotDir, '.git-data'), join(base, 'moved-git-data'));
    symlinkSync(home, join(host.slotDir, '.git-data'));
    mkdirSync(join(host.slotDir, 'Documents'));

    const utils = listing();
    const rows = await utils.listed(repos, idle, signal);

    expect(Object.keys(byFolder(rows)).sort()).toEqual(['PAY-3']);
    expect(readFileSync(join(victim, '.git', 'config'), 'utf8')).toBe(victimConfig);
    expect(existsSync(join(victim, '.git', 'hooks', 'kept'))).toBe(true);
    expect(existsSync(join(home, 'Documents'))).toBe(true);
    expect(existsSync(join(home, 'PAY-1'))).toBe(true);
  });

  test("Given a link a session put in a listed worktree's path after the listing, when it is deleted, then it is refused as gone and nothing out of it is deleted", async () => {
    const utils = listing();
    const rows = await utils.listed(repos, idle, signal);
    const home = join(base, 'home');
    // A folder of the home that looks like git data.
    mkdirSync(join(home, 'PAY-1'), { recursive: true });
    writeFileSync(join(home, 'PAY-1', 'HEAD'), 'ref: refs/heads/main\n');
    renameSync(join(host.slotDir, '.git-data'), join(base, 'moved-git-data'));
    symlinkSync(home, join(host.slotDir, '.git-data'));

    await expect(utils.remove(rows, idOf(rows, 'PAY-1'), idle, signal)).rejects.toMatchObject({
      code: 'WORKTREE_GONE',
    });
    expect(existsSync(join(home, 'PAY-1'))).toBe(true);
    expect(existsSync(join(host.slotDir, 'PAY-1'))).toBe(true);
  });

  test("Given a ticket's repository git cannot read, when the worktrees are listed, then that one says git could not, and the others are listed all the same", async () => {
    const config = join(host.slotDir, '.git-data', 'PAY-1', 'config');
    await rm(config);
    mkdirSync(config);

    const rows = byFolder(await listing().listed(repos, idle, signal));

    expect(rows['PAY-1']).toMatchObject({ unread: 'git', uncommitted: null });
    expect(rows['PAY-2']).toMatchObject({ uncommitted: false });
  });

  test("Given a folder of the Runner's clones it may enter but not list, when the worktrees are listed, then the listing passes over it and lists the others: only a session's denials refuse on it", async () => {
    // given
    const unlisted = join(base, 'clones', 'gitlab.example');
    mkdirSync(unlisted, { recursive: true });
    await chmod(unlisted, 0o111);

    // when
    const rows = await listing()
      .listed(repos, idle, signal)
      .finally(() => chmod(unlisted, 0o755));

    // then
    expect(Object.keys(byFolder(rows)).sort()).toEqual(['PAY-1', 'PAY-2', 'PAY-3']);
  });

  test("Given a worktree listed, then a part of its path it may not read (its git data's folder shut), when it is deleted, then the deletion stops on the failure and deletes nothing; the listing passes it over", async () => {
    // given
    const utils = listing();
    const rows = await utils.listed(repos, idle, signal);
    const gitData = join(host.slotDir, '.git-data');
    await chmod(gitData, 0o000);

    // when
    const removal = utils.remove(rows, idOf(rows, 'PAY-1'), idle, signal);
    const settled = await Promise.allSettled([removal, utils.listed(repos, idle, signal)]);
    await chmod(gitData, 0o755);

    // then
    expect(settled[0]).toMatchObject({ status: 'rejected', reason: { code: 'EACCES' } });
    expect(existsSync(join(host.slotDir, 'PAY-1'))).toBe(true);
    expect(settled[1]).toMatchObject({ status: 'fulfilled' });
    const relisted = settled[1].status === 'fulfilled' ? settled[1].value : [];
    expect(Object.keys(byFolder(relisted)).sort()).toEqual(['PAY-2', 'PAY-3']);
  });

  test('Given a listing stopped (the Runner revoked), when it is listed, then it stops', async () => {
    const stopped = new AbortController();
    stopped.abort();

    await expect(listing().listed(repos, idle, stopped.signal)).rejects.toThrow();
  });

  test('Given a worktree listed, when it is deleted by its id, then it is gone whole — its git data too, and the local branch of a git worktree of the clone, locked or not —, and the others stay', async () => {
    git(['-C', host.clone, 'worktree', 'lock', join(repos, 'checkout.auto-resolver', 'PAY-3')]);
    const utils = listing();
    const rows = await utils.listed(repos, idle, signal);

    await utils.remove(rows, idOf(rows, 'PAY-1'), idle, signal);
    await utils.remove(rows, idOf(rows, 'PAY-3'), idle, signal);

    expect(existsSync(join(host.slotDir, 'PAY-1'))).toBe(false);
    expect(existsSync(join(host.slotDir, '.git-data', 'PAY-1'))).toBe(false);
    expect(existsSync(join(repos, 'checkout.auto-resolver', 'PAY-3'))).toBe(false);
    expect(git(['-C', host.clone, 'branch', '--list', 'fix/PAY-3'])).toBe('');
    expect(Object.keys(byFolder(await utils.listed(repos, idle, signal)))).toEqual(['PAY-2']);
    expect(existsSync(join(base, 'elsewhere', 'mine'))).toBe(true);
  });

  test("Given a git worktree of the clone on the branch the clone's work starts from, when it is deleted, then that branch stays", async () => {
    git(['-C', host.clone, 'checkout', '-q', '-b', 'other']);
    git([
      '-C',
      host.clone,
      'worktree',
      'add',
      '-q',
      join(repos, 'checkout.auto-resolver', 'PAY-4'),
      'develop',
    ]);
    const utils = listing();
    const rows = await utils.listed(repos, idle, signal);

    await utils.remove(rows, idOf(rows, 'PAY-4'), idle, signal);

    expect(existsSync(join(repos, 'checkout.auto-resolver', 'PAY-4'))).toBe(false);
    expect(git(['-C', host.clone, 'branch', '--list', 'develop']).trim()).toBe('develop');
  });

  test('Given a session that starts in the slot after the listing, or a worktree not in it, when it is to be deleted, then it is refused and nothing is', async () => {
    const utils = listing();
    const rows = await utils.listed(repos, idle, signal);

    await expect(
      utils.remove(rows, idOf(rows, 'PAY-1'), busyIn(host.slotDir), signal),
    ).rejects.toMatchObject({ code: 'WORKTREE_SLOT_BUSY' });
    await expect(utils.remove(rows, '0123456789abcdef', idle, signal)).rejects.toMatchObject({
      code: 'WORKTREE_GONE',
    });
    expect(existsSync(join(host.slotDir, 'PAY-1'))).toBe(true);
  });
});

describe('WorktreeListingService.sendable: what of a listing the API takes', () => {
  const row = (index: number, changes: Partial<ListedWorktree> = {}): ListedWorktreeAt =>
    ({
      listed: {
        id: index.toString(16).padStart(16, '0'),
        layout: 'slot',
        path: `/repos/checkout.tickets/slot-1/PAY-${index}${'x'.repeat(4000)}`,
        folder: `PAY-${index}`,
        slot: 1,
        clone: '/repos/checkout',
        repository: 'checkout',
        remoteUrl: null,
        branch: null,
        changedAt: null,
        uncommitted: false,
        notPushed: 0,
        unread: null,
        ...changes,
      },
    }) as ListedWorktreeAt;

  test("Given a row the API's schema refuses, when the listing is sent, then that row is left out and the others are", () => {
    expect(
      listing()
        .sendable([row(1), row(2, { slot: 120 })])
        .map((listed) => listed.folder),
    ).toEqual(['PAY-1']);
  });

  test('Given more rows than a body the API takes holds, when the listing is sent, then it is cut to fit', () => {
    const sent = listing().sendable(Array.from({ length: 300 }, (_, index) => row(index + 1)));

    expect(sent.length).toBeGreaterThan(50);
    expect(sent.length).toBeLessThan(300);
    expect(Buffer.byteLength(JSON.stringify(sent))).toBeLessThan(1_000_000);
  });
});
