#!/usr/bin/env node
/**
 * The Developer Certificate of Origin's check of a pull request (CONTRIBUTING.md): every commit
 * between the base and the head, merges aside, signed off by its author (dco.mjs).
 *
 *   node scripts/check-dco.mjs <base> <head>   run by .github/workflows/dco.yml; on a machine,
 *                                              `node scripts/check-dco.mjs origin/main HEAD`
 *
 * It reads the repository of the directory it runs in, as git does: dco.yml runs the base branch's
 * copy of this script, so that a pull request cannot rewrite the check that reads it.
 */
import { execFileSync } from 'node:child_process';
import { commitsOf, dcoReportOf, LOG_FORMAT } from './dco.mjs';

const base = process.argv[2];
const head = process.argv[3];
if (!base || !head) {
  console.error('Usage: node scripts/check-dco.mjs <base> <head>');
  process.exit(1);
}

const log = execFileSync(
  'git',
  ['log', '--no-merges', `--format=${LOG_FORMAT}`, `${base}..${head}`],
  { encoding: 'utf8' },
);
const commits = commitsOf(log);
const report = dcoReportOf(commits, base);
if (report !== null) {
  console.error(report);
  process.exit(1);
}
console.log(`${commits.length} commits, each signed off by its author.`);
