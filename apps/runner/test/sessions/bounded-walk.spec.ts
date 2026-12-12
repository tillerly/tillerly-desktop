import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import {
  WALK_DEPTH,
  WALK_SKIPPED,
  WORKING_FOLDER_SKIPPED,
} from '../../src/sessions/sessions.constants';
import { BoundedWalkUtils } from '../../src/sessions/utils/bounded-walk.utils';

// `BoundedWalkUtils` (D113), on real folders: eight folders down and no deeper, the home's skipped
// folders and the working folders' (`node_modules` and `.git` only), never through a link to a
// folder, a link kept as an entry when the caller keeps links; a folder it may enter but not list
// reported, never passed over in silence, and a root that does not exist neither reported nor
// failing.

const walk = new BoundedWalkUtils(new OptionalUtils());
let root: string;

const file = async (path: string): Promise<string> => {
  const at = join(root, path);
  await mkdir(dirname(at), { recursive: true });
  await writeFile(at, 'decoy');
  return at;
};

// The folders d0/d1/… of a depth.
const foldersOf = (depth: number): string =>
  Array.from({ length: depth }, (_value, index) => `d${index}`).join('/');

// An entry of a folder, as far as its name.
interface NamedEntry {
  name: string;
}

const keptNamed =
  (name: string) =>
  (entry: NamedEntry): boolean =>
    entry.name === name;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'atw-walk-'));
});

afterEach(async () => {
  // A folder made unlistable by a test is opened again, so that it is removed.
  await chmod(join(root, 'hidden'), 0o755).catch(() => undefined);
  await rm(root, { recursive: true, force: true });
});

describe('BoundedWalkUtils: the one bounded walk of a session’s start (D113)', () => {
  test('Given a tree with what the walk skips and what it goes too deep for, when it walks the home for the files named keep.md, then it finds those it may reach, each once though two roots hold them', async () => {
    // given
    const found = [await file('keep.md'), await file(`${foldersOf(WALK_DEPTH)}/keep.md`)];
    await file(`${foldersOf(WALK_DEPTH + 1)}/keep.md`);
    await file('node_modules/pkg/keep.md');
    await file('.git/keep.md');
    await file('.cache/keep.md');
    await file('skipped/keep.md');
    await symlink(join(root, 'd0'), join(root, 'link-to-d0'));

    // when
    const walked = await walk.below({
      roots: [root, root],
      skippedNames: WALK_SKIPPED,
      skipped: [join(root, 'skipped')],
      keeps: keptNamed('keep.md'),
    });

    // then: never through the link to a folder
    expect({ kept: walked.kept.toSorted(), unlisted: walked.unlisted }).toEqual({
      kept: found.toSorted(),
      unlisted: [],
    });
  });

  test("Given a home's folder names in a working folder, when the walk skips the working folders' names, then it looks in them all but node_modules and .git", async () => {
    const found = [
      await file('.cache/keep.md'),
      await file('.local/keep.md'),
      await file('Library/keep.md'),
    ];
    await file('node_modules/pkg/keep.md');
    await file('.git/keep.md');

    const walked = await walk.below({
      roots: [root],
      skippedNames: WORKING_FOLDER_SKIPPED,
      skipped: [],
      keeps: keptNamed('keep.md'),
    });

    expect(walked.kept.toSorted()).toEqual(found.toSorted());
  });

  test('Given a folder it may enter but not list, when it walks, then the folder is reported unlisted, never passed over in silence; a root that does not exist is neither', async () => {
    // given
    await file('hidden/keep.md');
    await chmod(join(root, 'hidden'), 0o111);

    // when
    const walked = await walk.below({
      roots: [root, join(root, 'vanished')],
      skippedNames: WORKING_FOLDER_SKIPPED,
      skipped: [],
      keeps: keptNamed('keep.md'),
    });

    // then
    expect(walked).toEqual({ kept: [], unlisted: [join(root, 'hidden')] });
  });

  test('Given a link to a folder, when the walk keeps the links, then the link itself is kept', async () => {
    await mkdir(join(root, 'folder'));
    await symlink(join(root, 'folder'), join(root, 'link'));

    expect(
      await walk.below({
        roots: [root],
        skippedNames: WORKING_FOLDER_SKIPPED,
        skipped: [],
        keeps: (entry) => entry.isSymbolicLink(),
      }),
    ).toEqual({ kept: [join(root, 'link')], unlisted: [] });
  });
});
