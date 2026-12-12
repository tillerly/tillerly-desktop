import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ClaudeBinaryUtils } from '../../src/harnesses/claude/utils/claude-binary.utils';

// `ClaudeBinaryUtils.resolve`, the Claude Code this machine runs (D176): with none named, PATH's,
// never one in an editor's extension, however newer; a path the machine names run when it is
// executable, none found when it is not.
const binaries = new ClaudeBinaryUtils();
const saved = { HOME: process.env.HOME, PATH: process.env.PATH };
let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'claude-binary-'));
});

afterEach(async () => {
  process.env.HOME = saved.HOME;
  process.env.PATH = saved.PATH;
  await rm(base, { recursive: true, force: true });
});

const executableAt = async (path: string): Promise<string> => {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path, '#!/bin/sh\n');
  await chmod(path, 0o755);
  return path;
};

describe('ClaudeBinaryUtils.resolve: the Claude Code this machine runs (D176)', () => {
  test("Given a newer Claude Code in an editor's extension and one in PATH, when none is named, then PATH's is run: an extension's folder is never searched", async () => {
    process.env.HOME = join(base, 'home');
    await executableAt(
      join(
        base,
        'home',
        '.vscode',
        'extensions',
        'anthropic.claude-code-99.0.0-darwin-arm64',
        'resources',
        'native-binary',
        'claude',
      ),
    );
    const inPath = await executableAt(join(base, 'bin', 'claude'));
    process.env.PATH = join(base, 'bin');

    expect(binaries.resolve(null)).toBe(inPath);
  });

  test('Given a path the machine names, then it is run when it is executable, and none is found when it is not', async () => {
    const named = await executableAt(join(base, 'tools', 'claude'));

    expect(binaries.resolve(named)).toBe(named);
    expect(binaries.resolve(join(base, 'tools', 'missing'))).toBeNull();
  });
});
