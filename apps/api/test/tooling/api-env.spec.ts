import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { apiEnvFileOf, apiEnvValueOf, mainCheckoutOf } from '../../../../scripts/api-env.mjs';

// The environment file the gate reads (scripts/api-env.mjs): a checkout's
// own apps/api/.env, else — in a git worktree, which has none — the main checkout's, read in place,
// never copied into the worktree nor linked.

// A variable no shell sets, so that the file's value is the one read.
const VARIABLE = 'ACME_GATE_VALUE';

const ROOT = realpathSync(mkdtempSync(join(tmpdir(), 'tillerly-api-env-')));
const MAIN = join(ROOT, 'main');
const WORKTREE = join(ROOT, 'worktree');
const WRITTEN_WORKTREE = join(ROOT, 'worktree-with-env');
const OUTSIDE = join(ROOT, 'outside');

const envFileUnder = (checkout: string): string => join(checkout, 'apps', 'api', '.env');

const git = (args: string[]): void => {
  execFileSync(
    'git',
    ['-c', 'user.name=Acme', '-c', 'user.email=dev@acme.test', '-c', 'commit.gpgsign=false'].concat(
      args,
    ),
    { stdio: 'ignore' },
  );
};

const writeEnv = (checkout: string, value: string): void => {
  mkdirSync(join(checkout, 'apps', 'api'), { recursive: true });
  writeFileSync(envFileUnder(checkout), `${VARIABLE}=${value}\n`);
};

describe('The environment file the gate reads', () => {
  beforeAll(() => {
    git(['init', '--quiet', MAIN]);
    git(['-C', MAIN, 'commit', '--quiet', '--allow-empty', '-m', 'acme']);
    git(['-C', MAIN, 'worktree', 'add', '--quiet', '-b', 'acme-work', WORKTREE]);
    git(['-C', MAIN, 'worktree', 'add', '--quiet', '-b', 'acme-written', WRITTEN_WORKTREE]);
    writeEnv(WRITTEN_WORKTREE, 'the-worktree');
    mkdirSync(OUTSIDE);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(envFileUnder(MAIN), { force: true });
  });

  afterAll(() => rmSync(ROOT, { recursive: true, force: true }));

  test('Given a worktree, when its main checkout is asked, then it is the checkout whose .git it shares; a main checkout and a folder outside git are their own', () => {
    expect(mainCheckoutOf(WORKTREE)).toBe(MAIN);
    expect(mainCheckoutOf(MAIN)).toBe(MAIN);
    expect(mainCheckoutOf(OUTSIDE)).toBe(OUTSIDE);
  });

  test('Given a worktree with no .env and the main checkout with one, when the gate reads, then it reads the main checkout’s in place, and the worktree is left with none', () => {
    writeEnv(MAIN, 'the-main-checkout');

    expect(apiEnvFileOf(WORKTREE)).toBe(envFileUnder(MAIN));
    expect(apiEnvValueOf(WORKTREE, VARIABLE)).toBe('the-main-checkout');
    expect(existsSync(envFileUnder(WORKTREE))).toBe(false);
  });

  test('Given a worktree with a .env of its own, when the gate reads, then its own wins over the main checkout’s', () => {
    writeEnv(MAIN, 'the-main-checkout');

    expect(apiEnvFileOf(WRITTEN_WORKTREE)).toBe(envFileUnder(WRITTEN_WORKTREE));
    expect(apiEnvValueOf(WRITTEN_WORKTREE, VARIABLE)).toBe('the-worktree');
  });

  test('Given the main checkout with its .env, when the gate reads, then it reads its own', () => {
    writeEnv(MAIN, 'the-main-checkout');

    expect(apiEnvFileOf(MAIN)).toBe(envFileUnder(MAIN));
  });

  test('Given no .env anywhere, when the gate reads, then the path named is the checkout’s own, for the refusal to say, and the value is undefined', () => {
    expect(apiEnvFileOf(WORKTREE)).toBe(envFileUnder(WORKTREE));
    expect(apiEnvFileOf(OUTSIDE)).toBe(envFileUnder(OUTSIDE));
    expect(apiEnvValueOf(WORKTREE, VARIABLE)).toBeUndefined();
  });

  test('Given the variable in the shell, when the gate reads, then the shell’s value wins over the file’s', () => {
    writeEnv(MAIN, 'the-main-checkout');
    vi.stubEnv(VARIABLE, 'the-shell');

    expect(apiEnvValueOf(WORKTREE, VARIABLE)).toBe('the-shell');
  });
});
