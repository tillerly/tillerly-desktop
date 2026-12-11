#!/usr/bin/env node
/**
 * The public text's check (D187): what the public repository's documents, skills, comments and test
 * titles may not say — an ID of the private plans, the author by role, a file of the plans, a date
 * not written as a value, a private word, an address someone receives mail at (public-text.mjs).
 *
 *   npm run public-text [-- [--list] [<path>…]]
 *
 * It reads every file of the working tree git tracks or would add, but what is never public
 * (NOT_PUBLIC); with paths, only the files under them. The plans' IDs and the private words come from
 * the private plans (documents/plans/), and are not looked for without them.
 *
 * It answers the counts by area and rule, or with --list every finding, one a line, and refuses: it
 * exits 1 on any finding, and with the plans but not their private words.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  contextOf,
  findingsOf,
  isRead,
  listOf,
  PLANS,
  planIdsOf,
  PRIVATE_WORDS,
  privateHashesOf,
  summaryOf,
} from './public-text.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const BINARY = '\0';
const MARKDOWN = '.md';
const MAX_BUFFER = 64 * 1024 * 1024;

const { values, positionals } = parseArgs({
  options: {
    list: { type: 'boolean', default: false },
  },
  allowPositionals: true,
});

const git = (args) =>
  execFileSync('git', ['-C', ROOT].concat(args), { encoding: 'utf8', maxBuffer: MAX_BUFFER })
    .split('\n')
    .filter((line) => line !== '');

const isAsked = (path) =>
  positionals.length === 0 ||
  positionals.some((asked) => {
    const folder = asked.replace(/\/+$/, '');
    return path === folder || path.startsWith(`${folder}/`);
  });

const files = Array.from(new Set(git(['ls-files', '--cached', '--others', '--exclude-standard'])))
  .filter((path) => isRead(path) && isAsked(path) && existsSync(join(ROOT, path)))
  .sort();

const plansFolder = join(ROOT, PLANS);
const hasPlans = existsSync(plansFolder);
const planTexts = hasPlans
  ? readdirSync(plansFolder)
      .filter((name) => name.endsWith(MARKDOWN))
      .map((name) => readFileSync(join(plansFolder, name), 'utf8'))
  : [];
const privateWordsFile = join(ROOT, PRIVATE_WORDS);
const hasPrivateWords = existsSync(privateWordsFile);
const privateHashes = hasPrivateWords
  ? privateHashesOf(readFileSync(privateWordsFile, 'utf8'))
  : [];
// With the plans and without their private words, the check stops: it would pass them unseen.
const missesPrivateWords = hasPlans && !hasPrivateWords;
const context = contextOf(planIdsOf(planTexts), privateHashes);

const findings = files.flatMap((path) => {
  const text = readFileSync(join(ROOT, path), 'utf8');
  return text.includes(BINARY) ? [] : findingsOf(path, text, context);
});

console.log(`The public text (D187): ${files.length} files read.`);
if (!hasPlans) {
  console.log(`No ${PLANS}/: the plans' IDs and the private words are not looked for.`);
}
if (missesPrivateWords) {
  console.log(`No ${PRIVATE_WORDS}: the private words are not looked for.`);
}
console.log(values.list ? listOf(findings) : summaryOf(findings));
if (!values.list && findings.length > 0) {
  console.log('\nEvery finding: npm run public-text -- --list [<path>…]');
}
if (findings.length > 0 || missesPrivateWords) {
  process.exitCode = 1;
}
