import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { BoundedWalkUtils } from '../../src/sessions/utils/bounded-walk.utils';
import { NamedFilesUtils } from '../../src/sessions/utils/named-files.utils';

// `NamedFilesUtils` (D113), on real folders: on Linux, the service's `.env` and a project's
// variants below the home found, each once, never `.env.example`, nor in `node_modules`, the data
// directory or a `.git`, nor through a link to a folder — a link named `.env` is named —, and every
// `.git` for the confined commands' writes; on macOS nothing looked for; a root that does not exist
// finding nothing and failing nothing.
//
// Seen failing with only the `.env` names looked for, with the found `.git` left out of the
// sandbox, with the depth at nine, and with macOS read by path.

const namedFiles = new NamedFilesUtils(new BoundedWalkUtils(new OptionalUtils()));
let home: string;

const file = async (path: string): Promise<string> => {
  const at = join(home, path);
  await mkdir(dirname(at), { recursive: true });
  await writeFile(at, 'TOKEN=1');
  return at;
};

const folder = async (path: string): Promise<string> => {
  const at = join(home, path);
  await mkdir(at, { recursive: true });
  return at;
};

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'atw-named-files-'));
});

afterEach(() => rm(home, { recursive: true, force: true }));

describe('NamedFilesUtils (D113): the .env files and the .git a sandbox that does not read their names gets by path', () => {
  test("Given a home with the service's checkout and a project, when a session on Linux starts, then their .env files and their .git are found, and none of what holds no secret or is never looked in", async () => {
    // given
    const noRead = [
      await file('projects/tillerly/apps/api/.env'),
      await file('shop/.env.local'),
      await file('shop/.envrc'),
      await file('a/b/c/d/e/f/g/h/.env.production'),
    ];
    const noWrite = [await folder('projects/tillerly/.git'), await file('shop/worktree/.git')];
    await file('projects/tillerly/.git/hooks/.env');
    await file('shop/.env.example');
    await file('shop/node_modules/pkg/.env');
    await file('.tillerly/.env');
    await file('a/b/c/d/e/f/g/h/i/.env');
    await symlink(join(home, 'shop'), join(home, 'link-to-shop'));

    // when
    const found = await namedFiles.of({
      platform: 'linux',
      roots: [home, join(home, 'projects/tillerly/apps/api')],
      skipped: [join(home, '.tillerly')],
    });

    // then: each once, though the service's API is a root of its own too; a .git is never looked in
    expect({ noRead: found.noRead.toSorted(), noWrite: found.noWrite.toSorted() }).toEqual({
      noRead: noRead.toSorted(),
      noWrite: noWrite.toSorted(),
    });
  });

  test('Given a link named .env, when a session on Linux starts, then the link is named: reading it reads its target', async () => {
    const target = await file('secrets/service.conf');
    await symlink(target, join(home, '.env'));

    expect(await namedFiles.of({ platform: 'linux', roots: [home], skipped: [] })).toEqual({
      noRead: [join(home, '.env')],
      noWrite: [],
    });
  });

  test('Given a home with a .env and a .git, when a session on macOS starts, then nothing is looked for: its sandbox reads the names', async () => {
    await file('shop/.env');
    await folder('shop/.git');

    expect(await namedFiles.of({ platform: 'darwin', roots: [home], skipped: [] })).toEqual({
      noRead: [],
      noWrite: [],
    });
  });

  test('Given a root that does not exist, when a session on Linux starts, then nothing is found and nothing fails', async () => {
    expect(
      await namedFiles.of({ platform: 'linux', roots: [join(home, 'none')], skipped: [] }),
    ).toEqual({ noRead: [], noWrite: [] });
  });
});
