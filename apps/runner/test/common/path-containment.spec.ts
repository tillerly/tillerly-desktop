import { describe, expect, test } from 'vitest';
import { FolderNotUnderRoot } from '../../src/common/common.errors';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';

// PathContainmentUtils (D176): a folder a job names is the folder one segment under its root; the
// root itself, a climb, an absolute path or two segments refused, naming the name and the root.

const paths = new PathContainmentUtils();
const ROOT = '/home/dev/.tillerly/runs';

// A folder a job names, held to one folder under its root (D176), whatever the protocol let
// through.
describe('PathContainmentUtils: a folder one segment under its root', () => {
  test('Given a name, then it is the folder of that name under the root', () => {
    expect(paths.childOf(ROOT, 'run-1')).toBe(`${ROOT}/run-1`);
  });

  test.each([
    ['the root itself', ''],
    ['the root itself, by a dot', '.'],
    ['the folder above', '..'],
    ['a climb', '../plans'],
    ['a climb to the home', '../../..'],
    ['an absolute path', '/etc'],
    ['two segments', 'run-1/files'],
    ['a climb back inside, two segments in all', 'run-1/../run-2/x'],
  ])('Given %s, then it is refused, naming the name and the root', (_what, name) => {
    expect(() => paths.childOf(ROOT, name)).toThrow(FolderNotUnderRoot);
    expect(paths.refusalOf(ROOT, name)?.message).toBe(
      `${JSON.stringify(name)} is not the name of one folder under ${ROOT}: refused`,
    );
  });
});
