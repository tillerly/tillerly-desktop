import type { Stats } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { FolderNotPrivate } from '../../src/common/common.errors';
import { PrivateFolderUtils } from '../../src/common/utils/private-folder.utils';

// PrivateFolderUtils.isPrivate (D176): a folder of the user's that no one else enters is private;
// a link, a file, another user's folder, one others may enter or write, and nothing there are not,
// the refusal naming the path.

const folders = new PrivateFolderUtils();
const UID = 501;

// What lstat says of a path, as the rule reads it.
const statsOf = (kind: 'folder' | 'link' | 'file', uid: number, mode: number): Stats =>
  ({
    isDirectory: () => kind === 'folder',
    isSymbolicLink: () => kind === 'link',
    uid,
    mode,
  }) as Stats;

describe("PrivateFolderUtils.isPrivate: a folder of the user's alone (D176)", () => {
  test("Given a folder of the user's that no one else enters, then it is private", () => {
    expect(folders.isPrivate(statsOf('folder', UID, 0o40700), UID)).toBe(true);
  });

  test.each([
    ['a link', statsOf('link', UID, 0o120700)],
    ['a file', statsOf('file', UID, 0o100600)],
    ["another user's folder", statsOf('folder', 0, 0o40700)],
    ['a folder others may enter', statsOf('folder', UID, 0o40755)],
    ['a folder others may write', statsOf('folder', UID, 0o40777)],
  ])('Given %s, then it is not', (_what, stats) => {
    expect(folders.isPrivate(stats, UID)).toBe(false);
  });

  test('Given nothing there, then it is not, and its refusal names the path', () => {
    expect(folders.isPrivate(null, UID)).toBe(false);
    expect(folders.refusalOf('/tmp/tillerly-run-1', null, UID)).toStrictEqual(
      new FolderNotPrivate('/tmp/tillerly-run-1'),
    );
  });
});
