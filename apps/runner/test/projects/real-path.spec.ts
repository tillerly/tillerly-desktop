import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';

// `RealPathUtils` on a temporary disk, each rule once: whether a path is below a folder; what a
// clone is (a `.git` folder); a folder it may not enter rejected, never read as none or as missing;
// a ticket's repository whole, not one whose worktree is a link; the folders of a folder, no dotted
// one, no file, no link.
const paths = new RealPathUtils(new FileFailureUtils());
let base: string;

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'atw-real-path-')));
});

afterEach(async () => {
  // A folder a test shut is opened again, so that it is removed.
  await chmod(join(base, 'shut'), 0o755).catch(() => undefined);
  await rm(base, { recursive: true, force: true });
});

describe('RealPathUtils: what the Runner reads of the paths on its disk, each rule once', () => {
  test('Given paths in, at and out of a folder, when it is asked whether each is below it, then only `..` out of it and another root are not', () => {
    expect(paths.isBelow('/clones', '/clones/bitbucket.org/acme/checkout')).toBe(true);
    expect(paths.isBelow('/clones', '/clones')).toBe(true);
    expect(paths.isBelow('/clones', '/clones/../etc')).toBe(false);
    expect(paths.isBelow('/clones', '/elsewhere')).toBe(false);
  });

  test('Given a folder with a `.git` folder, one with a `.git` file and one with none, when each is asked whether it is a clone, then the first only is', async () => {
    await mkdir(join(base, 'clone', '.git'), { recursive: true });
    await mkdir(join(base, 'worktree'));
    await writeFile(join(base, 'worktree', '.git'), 'gitdir: /elsewhere\n');
    await mkdir(join(base, 'plain'));

    expect(await paths.isClone(join(base, 'clone'))).toBe(true);
    expect(await paths.isClone(join(base, 'worktree'))).toBe(false);
    expect(await paths.isClone(join(base, 'plain'))).toBe(false);
  });

  test("Given a folder it may not enter, when it is asked whether it is a clone and what its `.git`'s identity is, then both are rejected, never read as none; a folder not there is no clone and has none", async () => {
    // given
    const shut = join(base, 'shut');
    await mkdir(join(shut, '.git'), { recursive: true });
    await chmod(shut, 0o000);

    // when
    const [clone, identity] = await Promise.allSettled([
      paths.isClone(shut),
      paths.identityOf(join(shut, '.git')),
    ]);

    // then
    expect(clone).toMatchObject({ status: 'rejected', reason: { code: 'EACCES' } });
    expect(identity).toMatchObject({ status: 'rejected', reason: { code: 'EACCES' } });
    expect(await paths.isClone(join(base, 'gone'))).toBe(false);
    expect(await paths.identityOf(join(base, 'gone'))).toBeNull();
  });

  test('Given a path below a folder it may not enter, when it is asked whether the path is inside its root, then it is rejected: a part it cannot read is never a part missing, which passes', async () => {
    // given
    const shut = join(base, 'shut');
    await mkdir(join(shut, 'worktree'), { recursive: true });
    await chmod(shut, 0o000);

    // when
    const inside = paths.isInside(base, join(shut, 'worktree'));

    // then
    await expect(inside).rejects.toMatchObject({ code: 'EACCES' });
    await expect(paths.isFolder(join(shut, 'worktree'))).rejects.toMatchObject({ code: 'EACCES' });
    expect(await paths.isInside(base, join(base, 'gone', 'worktree'))).toBe(true);
  });

  test('Given a ticket’s repository whole, and one whose worktree is a link, when each is asked whether it is whole, then the first only is', async () => {
    const whole = {
      clone: base,
      worktree: join(base, 'PAY-1'),
      gitData: join(base, '.git-data', 'PAY-1'),
      partial: join(base, '.partial', 'PAY-1'),
    };
    await mkdir(whole.worktree);
    await writeFile(join(whole.worktree, '.git'), `gitdir: ${whole.gitData}\n`);
    await mkdir(whole.gitData, { recursive: true });
    await writeFile(join(whole.gitData, 'HEAD'), 'ref: refs/heads/fix/PAY-1\n');
    const linked = { ...whole, worktree: join(base, 'PAY-2') };
    await symlink(whole.worktree, linked.worktree);

    expect(await paths.isTicketRepository(whole)).toBe(true);
    expect(await paths.isTicketRepository(linked)).toBe(false);
  });

  test('Given a folder of folders, a dotted folder, a file and a link, when its folders are asked, then they are the folders only; a folder that cannot be read rejects', async () => {
    await mkdir(join(base, 'checkout'));
    await mkdir(join(base, '.git-data'));
    await writeFile(join(base, 'notes.txt'), '');
    await symlink(join(base, 'checkout'), join(base, 'linked'));

    expect(await paths.foldersIn(base)).toStrictEqual([join(base, 'checkout')]);
    await expect(paths.foldersIn(join(base, 'nothing'))).rejects.toThrow();
  });
});
