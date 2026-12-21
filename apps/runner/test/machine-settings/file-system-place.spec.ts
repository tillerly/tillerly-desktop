import { chmod, mkdir, mkdtemp, realpath, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { FileSystemPlaceUtils } from '../../src/machine-settings/utils/file-system-place.utils';

// The place a check of the sandbox's folders compares (D227): every spelling of one folder is one place —
// `..` and `.`, its case, macOS's firmlink of the data volume, a link —; a part not there yet is kept as
// written; a folder the Runner may not read rejects the check, never read as absent.

const places = new FileSystemPlaceUtils(new FileFailureUtils());
let root: string;
let real: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'place-'));
  await mkdir(join(root, 'Folder'));
  real = (await realpath(join(root, 'Folder'))).toLowerCase();
});

afterEach(async () => {
  await chmod(root, 0o700);
  await rm(root, { recursive: true, force: true });
});

describe('FileSystemPlaceUtils.placeOf (D227)', () => {
  test.each([
    ['as written', () => join(root, 'Folder')],
    ['with a dot', () => `${join(root, 'Folder')}/.`],
    ['through a folder and back', () => `${join(root, 'Folder')}/x/..`],
    ['with doubled separators', () => `${root}//Folder`],
    ['in another case', () => join(root, 'Folder').toUpperCase()],
    ["through macOS's data volume", () => `/System/Volumes/Data${join(root, 'Folder')}`],
    [
      "through macOS's data volume after a folder and back",
      () => `/tmp/../System/Volumes/Data${join(root, 'Folder')}`,
    ],
  ])('Given a folder %s, then its place is the folder', async (_how, path) => {
    expect(await places.placeOf(path())).toBe(real);
  });

  test('Given a link to the folder, then its place is the folder', async () => {
    await symlink(join(root, 'Folder'), join(root, 'link'));

    expect(await places.placeOf(join(root, 'link'))).toBe(real);
  });

  // The data volume holds the folder on macOS alone: elsewhere the link would lead nowhere.
  test.runIf(process.platform === 'darwin')(
    "Given a link to the folder written through macOS's data volume, then its place is the folder",
    async () => {
      const target = `/System/Volumes/Data${await realpath(join(root, 'Folder'))}`;
      await symlink(target, join(root, 'link'));

      expect(await places.placeOf(join(root, 'link'))).toBe(real);
    },
  );

  test('Given a part not there yet below a link, then the link is followed and the rest kept as written', async () => {
    await symlink(join(root, 'Folder'), join(root, 'link'));

    expect(await places.placeOf(join(root, 'link', 'New', 'cache'))).toBe(`${real}/new/cache`);
  });

  test('Given the root written through the data volume, then its place is the root', async () => {
    expect(await places.placeOf('/System/Volumes/Data')).toBe('/');
  });

  test('Given a folder the Runner may not read, then the check is rejected, never read as absent', async () => {
    await chmod(root, 0o000);

    await expect(places.placeOf(join(root, 'Folder', 'cache'))).rejects.toMatchObject({
      code: 'EACCES',
    });
  });
});
