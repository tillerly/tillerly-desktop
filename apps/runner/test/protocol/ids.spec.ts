import { describe, expect, test } from 'vitest';
import { idSchema } from '../../src/protocol/common/common.validators';

// idSchema, the ids the Runner makes a folder of (D176): one folder's name is accepted; empty, a
// path, a climb, a dot or a dash first, a capital, a space, a dot inside or over 64 characters is
// refused.
//
// An id the Runner makes a folder of (D176): a run's, a plan's, a project's.
describe('idSchema: an id that names a folder of the Runner machine', () => {
  test.each(['run-1', 'cmi8u3x2k0000abcd1234efgh', 'p1', 'plan_7', 'a'.repeat(64)])(
    'Given %s, then it is an id',
    (id) => {
      expect(idSchema.safeParse(id).success).toBe(true);
    },
  );

  test.each([
    ['empty', ''],
    ['the folder above', '..'],
    ['a dot first', '.hidden'],
    ['a path', 'runs/run-1'],
    ['an absolute path', '/etc'],
    ['a climb', '../run-1'],
    ['a capital', 'Run-1'],
    ['a dash first', '-run'],
    ['a space', 'run 1'],
    ['a dot inside', 'run.1'],
    ['too long', 'a'.repeat(65)],
  ])('Given %s, then it is refused', (_what, id) => {
    expect(idSchema.safeParse(id).success).toBe(false);
  });
});
