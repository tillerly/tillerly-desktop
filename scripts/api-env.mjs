/**
 * One variable of the API's environment file (apps/api/.env, D113) for the gate's readers: `db:up` takes
 * the database's password, the API's tests and the end-to-end stack DATABASE_URL — that variable alone,
 * never printed. The shell's value wins over the file's.
 *
 * The file is the checkout's own, else the main checkout's: a git worktree (an agent's, under
 * .claude/worktrees/) has no .env, since git ignores it, and its gate would stop at `db:up`. The main
 * checkout is found by git's common directory, and its file read in place — never copied into the
 * worktree, never linked. The service itself reads its own checkout's file
 * alone (apps/api/src/config/paths.ts).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';

const envFileUnder = (checkout) => join(checkout, 'apps', 'api', '.env');

// The checkout whose .git a worktree shares; the checkout itself when it is the main one, or when git
// cannot say (a folder outside a repository).
export const mainCheckoutOf = (checkout) => {
  const found = spawnSync(
    'git',
    ['-C', checkout, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
    { encoding: 'utf8' },
  );
  return found.status === 0 ? dirname(found.stdout.trim()) : checkout;
};

// The environment file the gate reads: the checkout's own when it has one, else the main checkout's;
// the checkout's own path when neither exists, so that a reader's refusal names the file to write.
export const apiEnvFileOf = (checkout) => {
  const own = envFileUnder(checkout);
  const main = existsSync(own) ? own : envFileUnder(mainCheckoutOf(checkout));
  return existsSync(main) ? main : own;
};

// `name` from the shell, else from the environment file, else undefined.
export const apiEnvValueOf = (checkout, name) => {
  const file = apiEnvFileOf(checkout);
  const fromFile = existsSync(file) ? parseEnv(readFileSync(file, 'utf8'))[name] : undefined;
  return process.env[name] ?? fromFile;
};
