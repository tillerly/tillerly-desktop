import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  CHANGES_BASE,
  changedPathsFrom,
  changedPathsOf,
  contentBeforeFrom,
  contentBeforeOf,
} from '../../../../scripts/changed-paths.mjs';

// The paths docs:changed and e2e:changed follow (scripts/changed-paths.mjs): on a machine the working
// tree against HEAD and the untracked files; in a pull request's CI, the commits since the base branch
// too. What a file held before the change is read where the change starts, the same way.

const ROOT = realpathSync(mkdtempSync(join(tmpdir(), 'tillerly-changed-paths-')));
const REPOSITORY = join(ROOT, 'repository');
const EMPTY = join(ROOT, 'empty');

const git = (checkout: string, args: string[]): void => {
  execFileSync(
    'git',
    [
      '-C',
      checkout,
      '-c',
      'user.name=Acme',
      '-c',
      'user.email=dev@acme.test',
      '-c',
      'commit.gpgsign=false',
    ].concat(args),
    { stdio: 'ignore' },
  );
};

const write = (checkout: string, file: string): void => {
  writeFileSync(join(checkout, file), file);
};

const commit = (file: string): void => {
  write(REPOSITORY, file);
  git(REPOSITORY, ['add', file]);
  git(REPOSITORY, ['commit', '--quiet', '-m', file]);
};

describe('The paths a change moved', () => {
  beforeAll(() => {
    execFileSync('git', ['init', '--quiet', '--initial-branch=main', REPOSITORY]);
    commit('base.txt');
    commit('kept.txt');
    git(REPOSITORY, ['checkout', '--quiet', '-b', 'change']);
    commit('committed.txt');
    // The base branch moves on after the branch left it: its commits are not the change's.
    git(REPOSITORY, ['checkout', '--quiet', 'main']);
    commit('later-on-main.txt');
    git(REPOSITORY, ['checkout', '--quiet', 'change']);
    write(REPOSITORY, 'kept.txt.edit');
    writeFileSync(join(REPOSITORY, 'kept.txt'), 'edited');
    git(REPOSITORY, ['rm', '--quiet', 'base.txt']);
    execFileSync('git', ['init', '--quiet', EMPTY]);
    write(EMPTY, 'first.txt');
  });

  afterAll(() => {
    rmSync(ROOT, { recursive: true, force: true });
  });

  test('Given no base, when the paths are read, then they are the working tree against HEAD and the untracked files, a deleted one included', () => {
    expect(changedPathsOf(REPOSITORY, undefined).sort()).toEqual(
      ['base.txt', 'kept.txt', 'kept.txt.edit'].sort(),
    );
  });

  test("Given the base branch, when the paths are read, then the branch's commits since it are added, and not the base's own", () => {
    expect(changedPathsOf(REPOSITORY, 'main').sort()).toEqual(
      ['base.txt', 'committed.txt', 'kept.txt', 'kept.txt.edit'].sort(),
    );
  });

  test(`Given ${CHANGES_BASE} in the environment, when the paths are read, then it is the base`, () => {
    expect(changedPathsFrom(REPOSITORY, { [CHANGES_BASE]: 'main' })).toContain('committed.txt');
    expect(changedPathsFrom(REPOSITORY, {})).not.toContain('committed.txt');
  });

  test('Given a file the change edited, when what it held before is read, then it is what HEAD holds, or where the branch left its base', () => {
    expect(contentBeforeOf(REPOSITORY, 'kept.txt', undefined)).toBe('kept.txt');
    expect(contentBeforeOf(REPOSITORY, 'committed.txt', undefined)).toBe('committed.txt');
    expect(contentBeforeOf(REPOSITORY, 'committed.txt', 'main')).toBeNull();
    expect(contentBeforeFrom(REPOSITORY, 'committed.txt', { [CHANGES_BASE]: 'main' })).toBeNull();
  });

  test('Given a file the change added, or a repository with no commit yet, when what it held before is read, then there is nothing', () => {
    expect(contentBeforeOf(REPOSITORY, 'kept.txt.edit', undefined)).toBeNull();
    expect(contentBeforeOf(EMPTY, 'first.txt', undefined)).toBeNull();
  });

  test('Given a repository with no commit yet, when the paths are read, then every file is untracked and listed', () => {
    expect(changedPathsOf(EMPTY, undefined)).toEqual(['first.txt']);
  });
});
