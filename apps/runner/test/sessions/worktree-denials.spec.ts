import { mkdirSync, symlinkSync } from 'node:fs';
import { chmod, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { RunnerConfig } from '../../src/config/config.interface';
import type { RepositoriesFolder } from '../../src/projects/repositories-folder.port';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { RepositoryScannerUtils } from '../../src/projects/utils/repository-scanner.utils';
import { ServedClonesUtils } from '../../src/projects/utils/served-clones.utils';
import { WorktreeFoldersUtils } from '../../src/projects/utils/worktree-folders.utils';
import { WorktreeDenialsUtils } from '../../src/sessions/utils/worktree-denials.utils';
import { gitUtils } from '../common/runner-utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// WorktreeDenialsUtils on real folders (D90): a resolver's sandbox denies the other clones' folders
// of worktrees (one nested in groups) and all of its own tickets' folder but its slot, its slot
// spelled through a link; a triage's denies every one; refused when the member's folder cannot be
// asked or a clone cannot be entered; a member's folder not there denies the Runner's clones'.

let base: string;
let repos: string;
let nested: string;
// The folders a test made unlistable (`chmod 111`), listable again before the folder is removed.
let locked: string[];

// The member's folder as the API says it: the test's, unless a test says otherwise.
const theirs = (): RepositoriesFolder => ({ path: () => Promise.resolve(repos) });

const denials = (folder: RepositoriesFolder = theirs()) =>
  new WorktreeDenialsUtils(
    folder,
    new ServedClonesUtils(
      { clonesDir: join(base, 'clones') } as RunnerConfig,
      new RepositoryScannerUtils(
        gitUtils(),
        new RealPathUtils(new FileFailureUtils()),
        new OptionalUtils(),
      ),
      new WorktreeFoldersUtils(),
      new RealPathUtils(new FileFailureUtils()),
      new OptionalUtils(),
      new FileFailureUtils(),
    ),
    new RealPathUtils(new FileFailureUtils()),
    new FileFailureUtils(),
  );

// A clone, as the scan tells one: a folder with a `.git` folder.
const clone = (path: string) => mkdirSync(join(path, '.git'), { recursive: true });

// A folder it may enter but not list.
const lock = async (path: string) => {
  await chmod(path, 0o111);
  locked = locked.concat(path);
};

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'atw-denials-')));
  locked = [];
  repos = join(base, 'repos');
  clone(join(repos, 'checkout'));
  clone(join(repos, 'cart'));
  nested = join(base, 'clones', 'gitlab.example', 'acme', 'payments', 'checkout');
  clone(nested);
  // checkout's tickets: slot 1 (the session's), slot 2, and one of the morning's layout.
  mkdirSync(join(repos, 'checkout.tickets', 'slot-1'), { recursive: true });
  mkdirSync(join(repos, 'checkout.tickets', 'slot-2'), { recursive: true });
  mkdirSync(join(repos, 'checkout.tickets', 'PAY-0'), { recursive: true });
});

afterEach(async () => {
  await Promise.all(locked.map((path) => chmod(path, 0o755)));
  await rm(base, { recursive: true, force: true });
});

describe("WorktreeDenialsUtils: the Runner's worktrees a session never writes (D90)", () => {
  test("Given a resolver session in checkout's slot 1, when its sandbox is built, then every folder of worktrees beside the other clones is denied, and of checkout's tickets everything but its slot's folder", async () => {
    const denied = await denials().of(join(repos, 'checkout.tickets', 'slot-1'));

    expect(denied.toSorted()).toEqual(
      [
        join(repos, 'cart.auto-resolver'),
        join(repos, 'cart.tickets'),
        join(repos, 'checkout.auto-resolver'),
        join(repos, 'checkout.tickets', '.git-data'),
        join(repos, 'checkout.tickets', '.partial'),
        join(repos, 'checkout.tickets', 'PAY-0'),
        join(repos, 'checkout.tickets', 'slot-2'),
        `${nested}.auto-resolver`,
        `${nested}.tickets`,
      ].sort(),
    );
  });

  test("Given its slot's folder spelled another way than the clone's — through a link —, when its sandbox is built, then the folder of its own tickets is not denied", async () => {
    symlinkSync(repos, join(base, 'alias'));

    const denied = await denials().of(join(base, 'alias', 'checkout.tickets', 'slot-1'));

    expect(denied).not.toContain(join(repos, 'checkout.tickets'));
  });

  test('Given a session with no slot (a triage), when its sandbox is built, then every folder of worktrees is denied', async () => {
    const denied = await denials().of(null);

    expect(denied).toContain(join(repos, 'checkout.tickets'));
    expect(denied).toContain(join(repos, 'cart.tickets'));
    expect(denied).toContain(`${nested}.tickets`);
  });

  test("Given the API that cannot be asked for the member's folder, when a session's sandbox is built, then it is refused, never built denying less", async () => {
    // given
    const unreachable: RepositoriesFolder = {
      path: () => Promise.reject(new Error('the API did not answer')),
    };

    // when
    const built = denials(unreachable).of(join(repos, 'checkout.tickets', 'slot-1'));

    // then
    await expect(built).rejects.toThrow('the API did not answer');
  });

  test("Given a clone of the member's folder it may not enter, when a session's sandbox is built, then it is refused: its `.git` unread, it would be no clone and its worktrees not denied", async () => {
    // given
    const cart = join(repos, 'cart');
    await chmod(cart, 0o000);
    locked = locked.concat(cart);

    // when
    const built = denials().of(join(repos, 'checkout.tickets', 'slot-1'));

    // then
    await expect(built).rejects.toMatchObject({ code: 'EACCES' });
  });

  test.each([
    ["the member's folder", () => repos],
    ["a folder of the Runner's clones", () => join(base, 'clones', 'gitlab.example')],
    ['the folder of its own tickets', () => join(repos, 'checkout.tickets')],
  ])(
    "Given %s it may enter but not list, when a session's sandbox is built, then it is refused, never passed over in silence",
    async (_what, folderOf) => {
      // given
      await lock(folderOf());

      // when
      const built = denials().of(join(repos, 'checkout.tickets', 'slot-1'));

      // then
      await expect(built).rejects.toMatchObject({ code: 'EACCES' });
    },
  );

  test("Given a member's folder that is not there, when a session's sandbox is built, then it is, denying the worktrees of the Runner's clones: a folder not there holds none", async () => {
    // given
    const gone: RepositoriesFolder = { path: () => Promise.resolve(join(base, 'gone')) };

    // when
    const denied = await denials(gone).of(null);

    // then
    expect(denied.toSorted()).toEqual([`${nested}.auto-resolver`, `${nested}.tickets`]);
  });
});
