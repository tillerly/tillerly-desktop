import { describe, expect, test } from 'vitest';
import { listsFolderAfter, sourceBodyOf } from './source';

// The body of a choice of where the member's projects come from, nothing for the toggle unchosen,
// and whether the folder is listed at once after it: only for the folder, with a folder set and a
// Runner that can be asked.
describe("Where the member's projects come from", () => {
  test('Given the folder chosen with a folder set, then its Runner lists it at once when it can be asked; with none, for the code host, or with the Runner not to be asked, it is not', () => {
    const folder = { projectsSource: 'folder', reposRoot: '/Users/you/projects' } as const;
    expect(listsFolderAfter(folder, true)).toBe(true);
    expect(listsFolderAfter(folder, false)).toBe(false);
    expect(listsFolderAfter({ ...folder, reposRoot: null }, true)).toBe(false);
    expect(listsFolderAfter({ ...folder, projectsSource: 'code_host' }, true)).toBe(false);
  });

  test('Given the toggle unchosen, then nothing is sent', () => {
    expect(sourceBodyOf('code_host')).toEqual({ source: 'code_host' });
    expect(sourceBodyOf('')).toBeNull();
  });
});
