import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import type { FileDenial } from '../../src/harnesses/harnesses.interface';
import { NO_READ_NAMES, WALK_DEPTH } from '../../src/sessions/sessions.constants';
import {
  AllowedLinkInCache,
  LinkToOutsideFolder,
  LinkToUnreadFile,
  UnlistedWorkingFolder,
} from '../../src/sessions/sessions.errors';
import { BoundedWalkUtils } from '../../src/sessions/utils/bounded-walk.utils';
import { CaselessGlobUtils } from '../../src/sessions/utils/caseless-glob.utils';
import { WorkingFolderLinksUtils } from '../../src/sessions/utils/working-folder-links.utils';

// `WorkingFolderLinksUtils` (D176), on real folders: a link of a session's working folders to a
// `.env`, a variant or a folder no session reads refused naming the link, wherever it lands; a link
// to a readable file passing; a folder it cannot list refused naming it; a link to a folder outside
// the working folders refused, a harmless file outside or a worktree's link into its clone passing;
// Bazel's links into its output user root and a folder the machine allows passing, unless a cache
// the sessions write holds them; `node_modules` and what is deeper than eight folders out of scope
// by design; a dangling link and a loop failing nothing.

const links = new WorkingFolderLinksUtils(
  new BoundedWalkUtils(new OptionalUtils()),
  new PathContainmentUtils(),
  new FileFailureUtils(),
);
const caseless = new CaselessGlobUtils();

let base: string;
let clone: string;
let denied: string;
let localSecret: string;

// The rows of a session's table it may not read, as RunSandboxUtils writes them: a folder of
// credentials and a local secret of the clone by their paths, the names blind to case; and a row it
// may not write, which a link may land on.
const denials = (): FileDenial[] => {
  const paths: FileDenial[] = [
    { access: 'read', scope: 'path', target: denied },
    { access: 'read', scope: 'path', target: localSecret },
    { access: 'write', scope: 'path', target: join(base, 'unwritable') },
  ];
  return paths.concat(
    NO_READ_NAMES.map((name) => ({ access: 'read', scope: 'name', target: caseless.of(name) })),
  );
};

const file = async (path: string, text = 'decoy'): Promise<string> => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
  return path;
};

// A link at a path of the clone to a target.
const link = async (target: string, at: string): Promise<string> => {
  const path = join(clone, at);
  await mkdir(dirname(path), { recursive: true });
  await symlink(target, path);
  return path;
};

// The check of these working folders, on the machine of a user `acme` whose home is base/home, and
// the folders its settings let a link land on.
const refusalIn = (
  roots: readonly string[],
  machineLinkAllow: readonly string[] = [],
  writableCaches: readonly string[] = [],
) =>
  links.refusalOf({
    roots,
    denials: denials(),
    owner: { home: join(base, 'home'), user: 'acme' },
    machineLinkAllow,
    writableCaches,
  });

const refusalOf = () => refusalIn([clone]);

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-links-'));
  clone = join(base, 'clone');
  denied = join(base, 'home', '.aws');
  localSecret = join(clone, 'config', 'creds.json');
  await file(join(clone, 'CLAUDE.md'), '@docs/setup.md');
  await file(join(denied, 'credentials'));
  await file(localSecret);
});

afterEach(async () => {
  // A folder made unlistable by a test is opened again, so that it is removed.
  await chmod(join(clone, 'docs', 'h'), 0o755).catch(() => undefined);
  await chmod(join(base, 'shut'), 0o755).catch(() => undefined);
  await rm(base, { recursive: true, force: true });
});

describe('WorkingFolderLinksUtils (D176): the links of a session’s working folders into what it may not read', () => {
  test.each([
    ['its .env', '.env'],
    ['its .ENV, the disk being blind to case', '.ENV'],
    ['its .env.local', '.env.local'],
  ])(
    'Given a clone whose docs/setup.md is a link to %s, when its session starts, then it is refused naming the link',
    async (_name, secret) => {
      // given
      const target = await file(join(clone, secret));
      const at = await link(target, 'docs/setup.md');

      // when
      const refusal = await refusalOf();

      // then
      expect(refusal).toBeInstanceOf(LinkToUnreadFile);
      expect(refusal?.message).toContain(at);
      expect(refusal?.message).not.toContain(target);
    },
  );

  test('Given a link to a file of a folder no session reads, or to the folder itself, when its session starts, then it is refused', async () => {
    await link(join(denied, 'credentials'), 'docs/setup.md');
    expect(await refusalOf()).toBeInstanceOf(LinkToUnreadFile);

    await rm(join(clone, 'docs'), { recursive: true });
    await link(denied, 'aws');
    expect(await refusalOf()).toBeInstanceOf(LinkToUnreadFile);
  });

  test('Given a relative link to a .env of another folder, when its session starts, then it is refused: what counts is where it lands', async () => {
    await file(join(base, 'other', '.env'));
    await link('../../other/.env', 'docs/setup.md');

    expect(await refusalOf()).toBeInstanceOf(LinkToUnreadFile);
  });

  test('Given links to files it may read — a README, the .env.example, a file it may only not write —, when its session starts, then none refuses it', async () => {
    await link(await file(join(clone, 'README.md')), 'docs/readme.md');
    await link(await file(join(clone, '.env.example')), 'docs/env.md');
    await link(await file(join(base, 'unwritable', 'notes.md')), 'docs/notes.md');

    expect(await refusalOf()).toBeNull();
  });

  test.each([
    ['shared → config, which holds a local secret', () => 'config', 'shared'],
    ['docs → the home, which holds its folder of credentials', () => join(base, 'home'), 'docs'],
    ['up → .., which holds both', () => '..', 'up'],
  ])(
    'Given a link to a folder holding a path it may not read, %s, when its session starts, then it is refused naming the link: an import through it reaches the file',
    async (_name, target, at) => {
      const path = await link(target(), at);

      const refusal = await refusalOf();

      expect(refusal).toBeInstanceOf(LinkToUnreadFile);
      expect(refusal?.message).toContain(path);
    },
  );

  test('Given a link to a folder holding nothing it may not read, when its session starts, then it starts', async () => {
    await file(join(clone, 'src', 'index.ts'));
    await link('src', 'lib');

    expect(await refusalOf()).toBeNull();
  });

  test("Given a link to a .env in a folder named as a home's cache (.cache, .local, Library), when its session starts, then it is found and refused: the working folders skip node_modules and .git only", async () => {
    const secret = await file(join(clone, '.env'));
    await link(secret, '.cache/notes.md');

    expect(await refusalOf()).toBeInstanceOf(LinkToUnreadFile);
  });

  test('Given a folder it may enter but not list, holding a link to a .env, when its session starts, then it is refused naming the folder: the check never passes it over in silence', async () => {
    // given
    const secret = await file(join(clone, '.env'));
    await link(secret, 'docs/h/setup.md');
    await chmod(join(clone, 'docs', 'h'), 0o111);

    // when
    const refusal = await refusalOf();

    // then
    expect(refusal).toBeInstanceOf(UnlistedWorkingFolder);
    expect(refusal?.message).toContain(join(clone, 'docs', 'h'));
  });

  test('Given a link into node_modules, and one deeper than the walk goes, to a .env, when its session starts, then neither is found: the walk is bounded by design (WORKING_FOLDER_SKIPPED, WALK_DEPTH)', async () => {
    // given
    const secret = await file(join(clone, '.env'));
    const deep = Array.from({ length: WALK_DEPTH + 1 }, (_value, index) => `d${index}`).join('/');
    await link(secret, 'node_modules/pkg/setup.md');
    await link(secret, `${deep}/setup.md`);

    // then: out of scope
    expect(await refusalOf()).toBeNull();

    // and one at the deepest the walk goes is found
    const deepest = Array.from({ length: WALK_DEPTH }, (_value, index) => `d${index}`).join('/');
    await link(secret, `${deepest}/setup.md`);
    expect(await refusalOf()).toBeInstanceOf(LinkToUnreadFile);
  });

  test('Given a link to a cache outside the working folders holding a link to credentials, when its session starts, then it is refused naming the first link: the walk never goes through it, so a folder outside is refused whatever it holds', async () => {
    // given: a cache a confined session writes, kept between sessions
    const cache = join(base, 'home', '.cache', 'yarn');
    await mkdir(cache, { recursive: true });
    await symlink(join(denied, 'credentials'), join(cache, 'c'));
    const at = await link(cache, 'shared');

    // when
    const refusal = await refusalOf();

    // then
    expect(refusal).toBeInstanceOf(LinkToOutsideFolder);
    expect(refusal?.message).toContain(at);
    expect(refusal?.message).not.toContain(cache);
  });

  test('Given a link to an empty folder outside the working folders, when its session starts, then it is refused all the same: what it holds may change', async () => {
    await mkdir(join(base, 'elsewhere'));
    await link(join(base, 'elsewhere'), 'elsewhere');

    expect(await refusalOf()).toBeInstanceOf(LinkToOutsideFolder);
  });

  test('Given a link to a harmless file outside the working folders, and one from a worktree to a folder of its clone, when its session starts, then neither refuses it', async () => {
    // given
    const worktree = join(base, 'worktree');
    await mkdir(worktree);
    await file(join(clone, 'src', 'index.ts'));
    await symlink(join(clone, 'src'), join(worktree, 'src'));
    await link(await file(join(base, 'shared', 'README.md')), 'docs/readme.md');

    // when
    const refusal = await refusalIn([clone, worktree]);

    // then
    expect(refusal).toBeNull();
  });

  test('Given a dangling link and a loop of links, when its session starts, then nothing fails and neither refuses it', async () => {
    await link(join(clone, 'missing', '.env'), 'docs/dangling.md');
    await link(join(clone, 'loop-b'), 'loop-a');
    await link(join(clone, 'loop-a'), 'loop-b');

    expect(await refusalOf()).toBeNull();
  });

  test('Given a link whose target lies in a folder it may not enter, when its session starts, then it is refused, the failure as it came: a link it cannot resolve is never passed over as one landing nowhere (the silent-catch rule)', async () => {
    // given
    const notes = await file(join(base, 'shut', 'notes.md'));
    await link(notes, 'docs/notes.md');
    await chmod(join(base, 'shut'), 0o000);

    // when
    const refusal = refusalOf();

    // then
    await expect(refusal).rejects.toMatchObject({ code: 'EACCES' });
  });

  test("Given Bazel's links into its output user root, when its session starts, then they pass; a bazel-x landing elsewhere, and a result outside nix's store, are refused", async () => {
    // given: Bazel's output user root on Linux, under the user's home
    const execroot = join(
      base,
      'home',
      '.cache',
      'bazel',
      '_bazel_acme',
      'f00',
      'execroot',
      '_main',
    );
    await mkdir(join(execroot, 'bazel-out'), { recursive: true });
    await link(execroot, 'bazel-checkout');
    await link(join(execroot, 'bazel-out'), 'bazel-out');

    // then
    expect(await refusalOf()).toBeNull();

    // and a link named as Bazel's that lands elsewhere is refused
    await mkdir(join(base, 'elsewhere'));
    await link(join(base, 'elsewhere'), 'bazel-x');
    expect(await refusalOf()).toBeInstanceOf(LinkToOutsideFolder);

    // and so is a result outside nix's store
    await rm(join(clone, 'bazel-x'));
    await link(join(base, 'elsewhere'), 'result');
    expect(await refusalOf()).toBeInstanceOf(LinkToOutsideFolder);
  });

  test("Given a link to a folder outside that the machine's settings allow, when its session starts, then it passes, whatever its name; one they do not allow is refused", async () => {
    await mkdir(join(base, 'shared-builds', 'web'), { recursive: true });
    await link(join(base, 'shared-builds', 'web'), 'dist');

    expect(await refusalIn([clone], [join(base, 'shared-builds')])).toBeNull();
    expect(await refusalIn([clone], [join(base, 'other')])).toBeInstanceOf(LinkToOutsideFolder);
  });

  test("Given Bazel's links into its output user root, which the machine added to its caches, when its session starts, then they are refused saying why: an agent could leave a link there", async () => {
    // given
    const bazel = join(base, 'home', '.cache', 'bazel');
    const execroot = join(bazel, '_bazel_acme', 'f00', 'execroot');
    await mkdir(execroot, { recursive: true });
    await link(execroot, 'bazel-checkout');

    // then: allowed while no cache holds it
    expect(await refusalIn([clone])).toBeNull();

    // when
    const refusal = await refusalIn([clone], [], [bazel]);

    // then
    expect(refusal).toBeInstanceOf(AllowedLinkInCache);
    expect(refusal?.message).toContain('cache its sessions write');
  });

  test('Given a link to a folder the machine allows, inside one of its caches, when its session starts, then it is refused', async () => {
    const cache = join(base, 'home', '.cache');
    await mkdir(join(cache, 'shared-builds', 'web'), { recursive: true });
    await link(join(cache, 'shared-builds', 'web'), 'dist');

    expect(await refusalIn([clone], [join(cache, 'shared-builds')])).toBeNull();
    expect(await refusalIn([clone], [join(cache, 'shared-builds')], [cache])).toBeInstanceOf(
      AllowedLinkInCache,
    );
  });

  test('Given working folders that do not exist, when its session starts, then nothing is found and nothing fails', async () => {
    expect(await refusalIn([join(base, 'none')])).toBeNull();
  });
});
