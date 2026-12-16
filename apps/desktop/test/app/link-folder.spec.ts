import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { LinkFolderUtils } from '../../src/app/machine/utils/link-folder.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';

// The folder a refused link leads to, read when its person allows it (D206), over real links: where it
// leads now, followed whole; nothing to allow when it leads to no folder, or to one a dialog could not
// show.
const links = new LinkFolderUtils(new FileFailureUtils());
let base: string;

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'link-folder-')));
});

afterEach(() => rm(base, { recursive: true, force: true }));

const linkTo = async (target: string): Promise<string> => {
  const link = join(base, 'shared');
  await symlink(target, link);
  return link;
};

describe('the folder of a refused link', () => {
  test('Given a link to a folder through another link, then the folder it ends in is the one allowed', async () => {
    const folder = join(base, 'design-system');
    await mkdir(folder);
    await symlink(folder, join(base, 'between'));

    const link = await linkTo(join(base, 'between'));

    expect(await links.named({ kind: 'allow_link_folder', link })).toEqual({
      kind: 'allow_link',
      path: folder,
    });
  });

  test('Given a link gone, one that leads nowhere, one to a file, and one to a folder whose name hides a character, then there is nothing to allow', async () => {
    const file = join(base, 'notes.md');
    const hiding = join(base, 'safe\u202Egnp');
    await writeFile(file, '');
    await mkdir(hiding);
    await symlink(file, join(base, 'to-file'));
    await symlink(join(base, 'nowhere'), join(base, 'dangling'));
    await symlink(hiding, join(base, 'to-hiding'));

    const named = await Promise.all(
      ['gone', 'dangling', 'to-file', 'to-hiding'].map((name) =>
        links.named({ kind: 'allow_link_folder', link: join(base, name) }),
      ),
    );

    expect(named).toEqual([null, null, null, null]);
  });

  test('Given any other change, then it is as it was asked', async () => {
    const change = { kind: 'add_cache' as const, path: '/opt/acme' };
    expect(await links.named(change)).toBe(change);
  });
});
