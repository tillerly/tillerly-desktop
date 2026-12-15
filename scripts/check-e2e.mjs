#!/usr/bin/env node
/**
 * Every change to the API, the dashboard, the control panel or the interface's package they install
 * writes or changes an end-to-end test (D131; the last two since D178): a file changed in the working
 * tree under the folders below — and in a pull request's CI, every file changed since the base branch
 * TILLERLY_CHANGES_BASE names (changed-paths.mjs) — needs a spec of e2e/tests/ changed or added beside
 * it.
 *
 *   node scripts/check-e2e.mjs   run by npm run e2e:changed, npm run verify and the Stop hook of
 *                                .claude/settings.json
 *
 * The Runner is not among the folders: the end-to-end stack starts none, so its tests are its own.
 * A test of a package (*.test.ts, *.test.tsx, the applications' test/ and mocks/, the .md files of
 * the prompt editor's spike-fixtures/) is no change of behaviour. There is no exception: a refactor
 * writes or strengthens the test of the flow it passes through. The check says whether a spec moved, not what it proves — that is the review's
 * (standards-review), and npm run e2e runs them.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedPathsFrom } from './changed-paths.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

// The code whose change an end-to-end test must follow.
const WATCHED = [
  'apps/api/src/',
  'apps/api/prisma/',
  'apps/web/src/',
  'apps/admin/src/',
  'apps/desktop/src/',
  'packages/ui/src/',
];
// What is under them and no behaviour: generated, or a package's own tests.
const NOT_BEHAVIOUR = [
  /^apps\/api\/src\/generated\//,
  /\.test\.tsx?$/,
  /^apps\/(web|admin)\/src\/(test|mocks)\//,
  // The prompt editor's regression set: Markdown documents only tests read — its `.md` files
  // only, so that code put beside them is still watched.
  /^apps\/web\/src\/features\/prompts\/spike-fixtures\/[^/]+\.md$/,
  /(^|\/)\.DS_Store$/,
];
const SPEC = /^e2e\/tests\/.+\.spec\.ts$/;

// Every path changed, added or deleted (changed-paths.mjs).
const changed = changedPathsFrom(root, process.env);
const code = changed.filter(
  (path) =>
    WATCHED.some((folder) => path.startsWith(folder)) &&
    !NOT_BEHAVIOUR.some((test) => test.test(path)),
);
const specs = changed.filter((path) => SPEC.test(path));

// The files named, up to eight, and how many more.
const NAMED_FILES = 8;
const namedOf = (paths) =>
  paths
    .slice(0, NAMED_FILES)
    .map((path) => `      ${path}`)
    .concat(paths.length > NAMED_FILES ? [`      … and ${paths.length - NAMED_FILES} more`] : []);

if (code.length > 0 && specs.length === 0) {
  const lines = [
    '',
    'The API, the dashboard, the control panel or the interface package changed, and no end-to-end',
    'test did (D131):',
    '',
  ].concat(namedOf(code), [
    '',
    'Write or change a spec of e2e/tests/ that drives the flow this change passes through, as the',
    'developer would in the browser — a refactor strengthens the test of the flow it touches —, then',
    'run it: npm run e2e -- tests/<spec>.spec.ts (documents/testing.md, "The end-to-end tests").',
    '',
  ]);
  console.error(lines.join('\n'));
  process.exit(1);
}

console.log(
  code.length === 0
    ? 'End-to-end: no change of the API or the dashboard.'
    : `End-to-end: ${specs.length} spec${specs.length === 1 ? '' : 's'} changed with the code.`,
);
