import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { RepositoryScannerUtils } from '../../src/projects/utils/repository-scanner.utils';
import { gitUtils } from '../common/runner-utils';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// `RepositoryScannerUtils.listed`'s refusals: a folder unset refused `REPOS_ROOT_NOT_SET`, one not
// there `REPOS_ROOT_NOT_A_FOLDER`, each in its words. The rest of the listing is driven through the
// API's `project-scan.spec.ts` and `runner-scan.spec.ts`.
const scanner = new RepositoryScannerUtils(
  gitUtils(),
  new RealPathUtils(new FileFailureUtils()),
  new OptionalUtils(),
);
let folders: string;

beforeAll(async () => {
  folders = await mkdtemp(join(tmpdir(), 'atw-scanner-'));
});

afterAll(() => rm(folders, { recursive: true, force: true }));

describe('RepositoryScannerUtils.listed: a folder the Runner cannot list', () => {
  test.each([
    ['no folder set', null, 'REPOS_ROOT_NOT_SET'],
    ['a folder that is not there', 'nowhere', 'REPOS_ROOT_NOT_A_FOLDER'],
  ])(
    'Given %s, when the Runner lists it, then it is refused in words saying so',
    async (_, name, code) => {
      await expect(
        scanner.listed(name === null ? null : join(folders, name), []),
      ).rejects.toMatchObject({ code });
    },
  );
});
