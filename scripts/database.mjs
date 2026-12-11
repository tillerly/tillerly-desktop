#!/usr/bin/env node
/**
 * The development database (compose.yaml, D113): `up` starts it and waits until it answers, nothing
 * when it runs already — `npm run dev` and `npm run verify` begin with it —; `down` stops it, its
 * volume kept. When Docker does not run, it stops at once and says to open it, rather than letting the
 * migrations fail on a refused connection.
 *
 * Compose gets TILLERLY_DATABASE_PASSWORD alone, from the shell or else from apps/api/.env, the file README
 * has you write by hand — in a worktree, the main checkout's (api-env.mjs) — never the file itself
 * (--env-file), whose malformed line Compose would print, the password with it. It runs from any
 * directory: paths are resolved from the repository root; compose.yaml names its project, so a worktree
 * starts the same database.
 *
 * `up` first refuses when the disk is nearly full (disk-space.mjs).
 */
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiEnvValueOf } from './api-env.mjs';
import { diskRefusalOf, freeBytesAt } from './disk-space.mjs';

const COMMANDS = {
  up: ['up', '--detach', '--wait'],
  down: ['down'],
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const command = COMMANDS[process.argv[2]];
if (!command) {
  console.error(`Usage: node scripts/database.mjs ${Object.keys(COMMANDS).join('|')}`);
  process.exit(1);
}

// Before Docker: a disk nearly full wedges Docker's backend rather than failing (disk-space.mjs).
const diskRefusal = command === COMMANDS.up ? diskRefusalOf(freeBytesAt(root), process.env) : null;
if (diskRefusal) {
  console.error(diskRefusal);
  process.exit(1);
}

const dockerRuns = spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0;
if (!dockerRuns) {
  console.error(
    'Docker is not running: open Docker Desktop (or start the Docker daemon), then run again.',
  );
  process.exit(1);
}

const password = apiEnvValueOf(root, 'TILLERLY_DATABASE_PASSWORD');
// The shell's environment, with the password Compose interpolates added when it was found.
const env = Object.fromEntries(
  Object.entries(process.env).concat(
    password === undefined ? [] : [['TILLERLY_DATABASE_PASSWORD', password]],
  ),
);

const compose = spawnSync('docker', ['compose'].concat(command), {
  cwd: root,
  stdio: 'inherit',
  env,
});
process.exit(compose.status ?? 1);
