import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { relinkedProtocolImports } from './protocol-imports.mjs';

// The repository, from wherever the tests run in it, asked when a version is first read — never at
// import, so that loading the tests needs no git: no import.meta, as Playwright reads this file as
// CommonJS.
const repositoryOf = () =>
  execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const DESKTOP_TAGS = 'desktop-v*';
const API_SOURCE = 'apps/api/src';
const PROTOCOL_SOURCE = 'apps/runner/src/protocol';
const ANSWERS_FILE = `${API_SOURCE}/answers.constants.ts`;
const ARCHIVE_FILE = 'contracts.tar';

const git = (args) =>
  execFileSync('git', args, { cwd: repositoryOf(), stdio: ['ignore', 'pipe', 'ignore'] });

const sourcesUnder = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourcesUnder(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });

// The contracts of each published version of Tillerly Desktop (D173, D177): what a dashboard
// installed reads of the API, as its tag `desktop-v*` holds them. The API's integration tests
// (apps/api/test/compatibility/answers.ts) and the end-to-end tests (e2e/tests/support/answers.ts)
// parse what the API answers with today's schemas and with each version's: a field removed or
// changed while a version reads it fails them (addition only, D173).
//
// A version's contracts are taken out of its tag whole — the API's sources and the Runner's protocol,
// the contracts' imports of the protocol read beside them — and its table of answers
// (apps/api/src/answers.constants.ts) is what that version reads. Shaped as the published Runners'
// check is (apps/api/test/compatibility/published-runners.ts). Every tag `desktop-v*` is a version
// the API supports until the minimum version is built. A clone with no such tag checks today's
// schemas only, and says so by its count.
//
// Every published version of Tillerly Desktop, by its tag: none where git has none.
export const publishedDesktops = () =>
  git(['tag', '--list', DESKTOP_TAGS])
    .toString()
    .split('\n')
    .filter((tag) => tag.length > 0);

// Takes a version's contracts out of its tag into <folder>/<tag>, each import of the protocol read in
// the protocol of the same tag; answers the path of its table of answers, or null for a version
// older than the table.
export const answersFileOf = (tag, folder) => {
  const root = join(folder, tag);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  // Through a file: the API's sources are more than a pipe's buffer holds (ENOBUFS).
  const archive = join(root, ARCHIVE_FILE);
  git(['archive', `--output=${archive}`, tag, API_SOURCE, PROTOCOL_SOURCE]);
  execFileSync('tar', ['-x', '-f', archive, '-C', root]);
  rmSync(archive);
  const protocol = join(root, PROTOCOL_SOURCE);
  sourcesUnder(join(root, API_SOURCE)).forEach((file) => {
    const text = readFileSync(file, 'utf8');
    const relinked = relinkedProtocolImports(text, dirname(file), protocol);
    if (relinked !== text) writeFileSync(file, relinked);
  });
  return answersPathOf(tag, folder);
};

// The table of answers of a version already taken out into <folder>/<tag>, by a run's setup before
// its workers start: read by each worker, taken out by none — workers taking one tag out into one
// folder at once remove and write each other's files ("File exists"). Null for a version older than
// the table.
export const answersPathOf = (tag, folder) => {
  const answers = join(folder, tag, ANSWERS_FILE);
  return existsSync(answers) ? answers : null;
};
