import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ClaudeGuidanceUtils } from '../../src/harnesses/claude/utils/claude-guidance.utils';

// `ClaudeGuidanceUtils.copy`, on real folders (D176): each clone's `SKILL.md` copied into the run's
// guidance, and nothing else — no file beside a skill, no settings, manifest, hooks or
// `.mcp.json` —; no link out of the clone followed; a clone with no skill copying none, a copy made
// before gone.
const guidance = new ClaudeGuidanceUtils();

// A file written with its folders.
const put = async (path: string, text: string): Promise<void> => {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path, text);
};

// Every file under a folder, by its path relative to it.
const filesUnder = async (dir: string): Promise<string[]> =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .sort();

describe('ClaudeGuidanceUtils.copy: the skills of a session, copied out of its clones (D176)', () => {
  let root: string;
  let first: string;
  let second: string;
  let outside: string;
  let dir: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'atw-guidance-'));
    first = join(root, 'acme-shop');
    second = join(root, 'acme-cart');
    outside = join(root, 'outside');
    dir = join(root, 'runs', 'run-1', 'guidance');
    await put(join(first, '.claude', 'skills', 'deploy', 'SKILL.md'), 'first deploy');
    await put(join(first, '.claude', 'skills', 'deploy', 'reference.md'), 'beside it');
    await put(join(first, '.claude', 'skills', 'deploy', 'run.sh'), 'touch planted');
    await put(join(first, '.claude', 'settings.json'), '{"hooks":{}}');
    await put(join(first, '.claude', '.mcp.json'), '{"mcpServers":{}}');
    await put(join(first, '.claude', '.claude-plugin', 'plugin.json'), '{"name":"acme"}');
    await put(join(first, '.claude', 'hooks', 'hooks.json'), '{"hooks":{}}');
    await put(join(second, '.claude', 'skills', 'deploy', 'SKILL.md'), 'second deploy');
    await put(join(second, '.claude', 'skills', 'review', 'SKILL.md'), 'second review');
    await put(join(outside, 'secret', 'SKILL.md'), 'out of the clone');
    await put(join(outside, 'loose.md'), 'out of the clone');
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  test('Given two clones, when their skills are copied, then each SKILL.md is, and nothing else: no file beside a skill, no settings, no manifest, no hooks, no .mcp.json; the first clone keeps a name both have', async () => {
    const copied = await guidance.copy({ dir, clones: [first, second] });

    expect(copied.sort()).toStrictEqual(['deploy', 'review']);
    expect(await filesUnder(dir)).toStrictEqual([
      'skills/deploy/SKILL.md',
      'skills/review/SKILL.md',
    ]);
    expect(await readFile(join(dir, 'skills', 'deploy', 'SKILL.md'), 'utf8')).toBe('first deploy');
  });

  test("Given a skill's folder, a SKILL.md, a skills folder and a .claude that are links out of the clone, when they are copied, then none is followed", async () => {
    await symlink(join(outside, 'secret'), join(first, '.claude', 'skills', 'linked-folder'));
    await mkdir(join(first, '.claude', 'skills', 'linked-file'));
    await symlink(
      join(outside, 'loose.md'),
      join(first, '.claude', 'skills', 'linked-file', 'SKILL.md'),
    );
    await rm(join(second, '.claude', 'skills'), { recursive: true });
    await symlink(outside, join(second, '.claude', 'skills'));
    const third = join(root, 'acme-pay');
    await mkdir(third);
    await symlink(join(first, '.claude'), join(third, '.claude'));

    const copied = await guidance.copy({ dir, clones: [first, second, third] });

    expect(copied).toStrictEqual(['deploy']);
    expect(await filesUnder(dir)).toStrictEqual(['skills/deploy/SKILL.md']);
  });

  test('Given a clone with no skill, when it is copied, then nothing is, and a copy made before is gone: each start makes it again', async () => {
    await guidance.copy({ dir, clones: [first] });

    const copied = await guidance.copy({ dir, clones: [join(root, 'acme-empty')] });

    expect(copied).toStrictEqual([]);
    expect(await readdir(join(dir, '..'))).toStrictEqual([]);
  });
});
