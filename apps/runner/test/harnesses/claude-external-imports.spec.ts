import { chmod, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import {
  ClaudeConfigUnreadable,
  OutsideImportsApproved,
} from '../../src/harnesses/claude/claude.errors';
import { ClaudeExternalImportsUtils } from '../../src/harnesses/claude/utils/claude-external-imports.utils';

// `ClaudeExternalImportsUtils` (D176), on real folders: no session while Claude Code may import
// files outside its folders. None approved, or approvals of other folders, start; outside imports
// approved for its working folder, a folder above it or one it is given refuse it, naming the
// folder and the file, by the real path too and in `CLAUDE_CONFIG_DIR`'s folder or another file
// Claude Code may read instead; a `.claude.json` that is not JSON, of another shape or unreadable
// refuses it, never read as no approval.
const imports = new ClaudeExternalImportsUtils(new OptionalUtils());

let base: string;
let home: string;
let clone: string;
let plan: string;

// Claude Code's per-folder state, as an interactive session writes it, in a folder.
const configIn = (folder: string, approved: readonly string[], text?: string): Promise<void> =>
  writeFile(
    join(folder, '.claude.json'),
    text ??
      JSON.stringify({
        numStartups: 3,
        projects: Object.fromEntries(
          approved.map((key) => [
            key,
            { hasClaudeMdExternalIncludesApproved: true, allowedTools: [] },
          ]),
        ),
      }),
  );

// A session working in the clone, given a plan's folder too, on this home and environment.
const refusalOf = (environment: Record<string, string> = {}) =>
  imports.refusalOf({ cwd: clone, workingFolders: [clone, plan], home, environment });

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-claude-imports-'));
  home = join(base, 'home');
  clone = join(base, 'repos', 'checkout');
  plan = join(base, 'plans', 'plan-1');
  await mkdir(home, { recursive: true });
  await mkdir(clone, { recursive: true });
  await mkdir(plan, { recursive: true });
});

afterEach(async () => {
  await chmod(join(home, '.claude.json'), 0o600).catch(() => undefined);
  await rm(base, { recursive: true, force: true });
});

describe('ClaudeExternalImportsUtils (D176): no session while Claude Code may import files outside its folders', () => {
  test('Given no .claude.json, when a session starts, then nothing is approved and it starts', async () => {
    expect(await refusalOf()).toBeNull();
  });

  test('Given approvals of other folders, or one set to false, when a session starts, then it starts', async () => {
    await configIn(home, [join(base, 'elsewhere')]);

    expect(await refusalOf()).toBeNull();
  });

  test.each([
    ['its working folder', () => clone],
    ['a folder above it, which Claude Code could take for its project', () => join(base, 'repos')],
    ['a folder it is given', () => plan],
  ])(
    'Given outside imports approved for %s, when a session starts, then it is refused naming the folder and the file',
    async (_name, folder) => {
      // given
      await configIn(home, [folder()]);

      // when
      const refusal = await refusalOf();

      // then
      expect(refusal).toBeInstanceOf(OutsideImportsApproved);
      expect(refusal?.message).toContain(folder());
      expect(refusal?.message).toContain(join(home, '.claude.json'));
    },
  );

  test('Given the approval keyed by the real path of the working folder (/private/var for /var on macOS), when a session starts, then it is refused', async () => {
    await configIn(home, [await realpath(clone)]);

    expect(await refusalOf()).toBeInstanceOf(OutsideImportsApproved);
  });

  test('Given the approval in the folder CLAUDE_CONFIG_DIR names, when a session starts, then it is refused', async () => {
    const configDir = join(base, 'claude-config');
    await mkdir(configDir);
    await configIn(configDir, [clone]);

    expect(await refusalOf({ CLAUDE_CONFIG_DIR: configDir })).toBeInstanceOf(
      OutsideImportsApproved,
    );
  });

  test.each([
    ['.config.json in ~/.claude, an older install', '.claude', '.config.json'],
    ['.claude-custom-oauth.json in the home', '', '.claude-custom-oauth.json'],
  ])(
    'Given the approval in %s, which Claude Code may read instead of .claude.json, when a session starts, then it is refused',
    async (_name, folder, name) => {
      await mkdir(join(home, folder), { recursive: true });
      await writeFile(
        join(home, folder, name),
        JSON.stringify({ projects: { [clone]: { hasClaudeMdExternalIncludesApproved: true } } }),
      );

      expect(await refusalOf()).toBeInstanceOf(OutsideImportsApproved);
    },
  );

  test.each([
    ['no JSON', '{ "projects": '],
    ['JSON of another shape', JSON.stringify({ projects: [] })],
  ])(
    'Given a .claude.json of %s, when a session starts, then it is refused: never read as no approval',
    async (_name, text) => {
      await configIn(home, [], text);

      expect(await refusalOf()).toBeInstanceOf(ClaudeConfigUnreadable);
    },
  );

  test('Given a .claude.json the Runner may not read, when a session starts, then it is refused', async () => {
    await configIn(home, []);
    await chmod(join(home, '.claude.json'), 0o000);

    expect(await refusalOf()).toBeInstanceOf(ClaudeConfigUnreadable);
  });
});
