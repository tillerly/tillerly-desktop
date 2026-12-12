import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NOT_PUBLIC } from '../public-text.mjs';
import { COMMANDS_JSON } from './generated.mjs';

// What the documents' generator reads of the repository: its files — those git tracks and those
// new and not ignored, never what the public repository does not have (NOT_PUBLIC, D187) nor what
// a machine writes —, the scripts of the root package.json and their sentences.
//
/** Generated or machine noise: nobody writes these, so no node owns them. */
export const IGNORED = [
  /^apps\/api\/src\/generated\//,
  /(^|\/)\.DS_Store$/,
  // What the end-to-end tests' stack builds and writes at each run (D131).
  /^e2e\/\.stack\//,
  /^e2e\/node_modules\//,
];

/** Whether a path names what never goes public (NOT_PUBLIC, D187). */
export const isNotPublic = (path) => {
  const bare = path.replace(/\/+$/, '');
  return NOT_PUBLIC.some((kept) => bare === kept || bare.startsWith(`${kept}/`));
};

export const isIgnored = (path) => IGNORED.some((test) => test.test(path));

/** The repository's files a document may tell of, sorted. */
export const repositoryFiles = (root) =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\n')
    .filter((path) => path !== '' && !isIgnored(path) && !isNotPublic(path))
    .filter((path) => existsSync(join(root, path)) && statSync(join(root, path)).isFile())
    .sort();

/** What the generator is given, read from the repository at `root`. */
export const generatorInput = (root) => ({
  graph: JSON.parse(readFileSync(join(root, 'documents/graph.json'), 'utf8')),
  files: repositoryFiles(root),
  readText: (path) => readFileSync(join(root, path), 'utf8'),
  scripts: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts,
  sentences: existsSync(join(root, COMMANDS_JSON))
    ? JSON.parse(readFileSync(join(root, COMMANDS_JSON), 'utf8'))
    : {},
});
