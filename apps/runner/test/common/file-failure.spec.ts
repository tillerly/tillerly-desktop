import { describe, expect, test } from 'vitest';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';

// FileFailureUtils.absentOr: a failure of the file system read for what it says — a path not there,
// or a code the caller names as nothing there, is the absence the caller gave; any other failure is
// rejected as it came.

const failures = new FileFailureUtils();

// A failure of the file system, as Node gives one: an error with its code.
class FileSystemFailure extends Error {
  constructor(readonly code: string) {
    super(`${code}: a reading failed`);
  }
}
const failureOf = (code: string) => new FileSystemFailure(code);

describe('FileFailureUtils.absentOr: a failure read for what it says', () => {
  test('Given a path that is not there (ENOENT), when its failure is read, then it is the absence the caller gave', async () => {
    await expect(failures.absentOr(failureOf('ENOENT'), [])).resolves.toEqual([]);
  });

  test('Given the codes a caller names as nothing there (a link that loops), when a failure of one is read, then it is the absence; one of no code named is rejected', async () => {
    const nowhere = ['ENOENT', 'ELOOP'];

    await expect(failures.absentOr(failureOf('ELOOP'), [], nowhere)).resolves.toEqual([]);
    await expect(failures.absentOr(failureOf('EACCES'), [], nowhere)).rejects.toMatchObject({
      code: 'EACCES',
    });
  });

  test.each([
    ['a path it may not read', failureOf('EACCES')],
    ['a path that is no folder', failureOf('ENOTDIR')],
    ['a failure with no code', new Error('no code')],
    ['a value that is no error', 'thrown text'],
  ])(
    'Given %s, when its failure is read, then it is rejected as it came, never read as none',
    async (_what, failure) => {
      await expect(failures.absentOr(failure, null)).rejects.toBe(failure);
    },
  );
});
