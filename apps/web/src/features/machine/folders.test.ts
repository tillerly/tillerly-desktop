import { describe, expect, test } from 'vitest';
import { folderCountsOf, FOLDER_LISTS, isMachinePath } from './folders';

// The sandbox's folders on Settings › This machine (D206): the paths the application takes, and the counts
// of the closed section's line.

describe('a folder of the sandbox', () => {
  test.each([
    ['/opt/acme/cache', true],
    ['~/.cargo', true],
    ['', false],
    ['.cargo', false],
    ['cache/acme', false],
  ])('Given %s typed, then it is one to add: %s', (path, taken) => {
    expect(isMachinePath(path)).toBe(taken);
  });

  test('Given the folders of each list, then each list is counted on its own', () => {
    const counts = folderCountsOf({
      harnessPaths: {},
      caches: ['/a', '/b'],
      noRead: ['/c'],
      linkAllow: [],
    });

    expect(counts).toEqual({ caches: 2, noRead: 1, linkAllow: 0 });
    expect(Object.keys(counts)).toEqual(FOLDER_LISTS);
  });
});
