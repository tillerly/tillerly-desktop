/**
 * The free space a start needs. `npm run dev`, `npm run verify` and
 * `npm run e2e` all begin with `db:up` (scripts/database.mjs), which asks this module first: below
 * MIN_FREE_BYTES on the disk that holds the repository it refuses, saying what is free and what
 * usually fills it. A run on a nearly full disk fails on ENOSPC and can wedge Docker's backend until
 * it is force-stopped — a hung Postgres is worse than a refusal.
 *
 * SKIP_DISK_CHECK set to "1" goes ahead anyway: the person decides, knowing.
 */
import { statfsSync } from 'node:fs';

// Bytes in a gigabyte, as the refusal says them (decimal, as a disk's maker counts).
export const GIGABYTE = 1_000_000_000;

// What a start needs free: an end-to-end run, Docker's Postgres and a worktree, with room to spare.
export const MIN_FREE_BYTES = 5 * GIGABYTE;

// The environment variable that goes ahead below MIN_FREE_BYTES, and the value that means it.
export const SKIP_DISK_CHECK = 'TILLERLY_SKIP_DISK_CHECK';
export const SKIP_VALUE = '1';

/** The bytes an unprivileged process may still write on the disk holding `path`. */
export function freeBytesAt(path) {
  const disk = statfsSync(path);
  return disk.bavail * disk.bsize;
}

/** A figure of bytes as the refusal says it: gigabytes, one decimal. */
export function gigabytesOf(bytes) {
  return `${(bytes / GIGABYTE).toFixed(1)} GB`;
}

/**
 * The refusal of a start with `freeBytes` free, or null when it may go on: enough is free, or the
 * person set SKIP_DISK_CHECK.
 */
export function diskRefusalOf(freeBytes, env) {
  const skipped = env[SKIP_DISK_CHECK] === SKIP_VALUE;
  const enough = freeBytes >= MIN_FREE_BYTES;
  if (skipped || enough) return null;
  return [
    `Only ${gigabytesOf(freeBytes)} free on this disk, and ${gigabytesOf(MIN_FREE_BYTES)} are needed:`,
    "Docker's database and the end-to-end stack stop when it fills.",
    'What usually fills it: the worktrees under .claude/worktrees/ (about 1 GB each),',
    "e2e/.stack/, and Docker's images and volumes (docker system df).",
    `Free some space and run again, or set ${SKIP_DISK_CHECK}=${SKIP_VALUE} to go ahead anyway.`,
  ].join('\n');
}
