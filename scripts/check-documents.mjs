#!/usr/bin/env node
/**
 * Keeps `documents/` honest, and the links of `guides/`.
 *
 * The graph is only worth reading if it is true, and a document nobody is forced to update goes
 * stale in one commit — at which point it is worse than no document, because it is believed. So the
 * same gate that runs the types and the tests checks this.
 *
 *   node scripts/check-documents.mjs            structure: nodes, edges, links (the guides' too),
 *                                               every guide in their index, whether every source
 *                                               file has an owning node, and what the code and the
 *                                               graph declare (D190): no generated file behind what
 *                                               it is made from, no file of a node with no row, no
 *                                               script with no sentence
 *
 *   node scripts/check-documents.mjs --changed  alignment, too: every source file changed in the
 *                                               working tree — and in a pull request's CI, since
 *                                               TILLERLY_CHANGES_BASE (changed-paths.mjs) — has at
 *                                               least one owning node, or its generated file,
 *                                               changed with it; of a package.json whose
 *                                               dependencies' versions alone moved, only a node
 *                                               that names a version it left (version-bumps.mjs);
 *                                               of a source whose comments alone moved, none
 *                                               (comment-changes.mjs)
 *
 * It runs from any directory: paths are resolved from the repository root.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedPathsFrom, contentBeforeFrom } from './changed-paths.mjs';
import { movesCommentsAlone } from './comment-changes.mjs';
import { GENERATED, GRAPH_FILE, generatedDocuments, generatedOf } from './documents/generated.mjs';
import { matchersOf, ownersIn } from './documents/globs.mjs';
import { generatorInput, isIgnored, isNotPublic } from './documents/repository.mjs';
import { namesOneOf, versionsLeftBy } from './version-bumps.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const DOCS = 'documents';
const GRAPH_JSON = join(DOCS, 'graph.json');
const GRAPH_MD = join(DOCS, 'GRAPH.md');
/** The most files with no row a failure lists; `npm run docs:write -- --list` gives them all. */
const MISSING_SHOWN = 20;
/** The guides: how the tool works, flow by flow, for the people who decide the product. */
const GUIDES = 'guides';
const GUIDES_INDEX = join(GUIDES, 'README.md');
/** Not nodes: the graph's own entry points. */
const NOT_A_NODE = new Set(['README.md', 'GRAPH.md']);
/** Every file under these belongs to some node. */
const COVERED = [
  'apps/api/src',
  'apps/api/test',
  'apps/api/prisma',
  'apps/api/prompts',
  'apps/runner/src',
  'apps/runner/test',
  'apps/desktop/src',
  'apps/desktop/test',
  'apps/desktop/window/src',
  'apps/web/src',
  'apps/admin/src',
  'packages/ui/src',
  'e2e',
];
const problems = [];
const fail = (message) => problems.push(message);

const graph = JSON.parse(readFileSync(GRAPH_JSON, 'utf8'));
const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
const matchers = matchersOf(graph);

/** Every node whose `code` claims this path. A file may have more than one. */
const ownersOf = (path) => ownersIn(matchers, path);

/* ------------------------------------------------------- structure checks */

const checkNodes = () => {
  for (const node of graph.nodes) {
    if (!existsSync(node.path)) {
      fail(`graph.json: node "${node.id}" points at a missing ${node.path}`);
    }
    for (const code of node.code ?? []) {
      // A glob is satisfied by anything; a literal path has to be there.
      if (!code.includes('*') && !existsSync(code) && !isNotPublic(code)) {
        fail(`graph.json: node "${node.id}" lists code "${code}", which does not exist`);
      }
    }
  }

  const documented = new Set(graph.nodes.map((node) => node.path));
  for (const file of readdirSync(DOCS)) {
    if (file.endsWith('.md') && !NOT_A_NODE.has(file) && !documented.has(join(DOCS, file))) {
      fail(`${join(DOCS, file)} is not a node in graph.json — add it or delete it`);
    }
  }
};

const checkEdges = () => {
  for (const { from, to } of graph.edges) {
    if (!nodesById.has(from)) fail(`graph.json: edge from unknown node "${from}"`);
    if (!nodesById.has(to)) fail(`graph.json: edge to unknown node "${to}"`);
  }
};

/** Every node links what is generated of it (D190): its header, its files and its tests. */
const checkGeneratedLinks = () => {
  for (const node of graph.nodes.filter((each) => existsSync(each.path))) {
    if (!readFileSync(node.path, 'utf8').includes(`](generated/${node.id}.md)`)) {
      fail(`${node.path} never links ${generatedOf(node.id)}: what it owns, its files and tests`);
    }
  }
};

/** GRAPH.md keeps the prose; the counts, the diagram and the table of the nodes are generated. */
const checkGraphFile = () => {
  if (!readFileSync(GRAPH_MD, 'utf8').includes('](generated/graph.md)')) {
    fail(`${GRAPH_MD} never links ${GRAPH_FILE}: the nodes are unreachable from the map`);
  }
};

/** What the code and the graph declare (D190): written by docs:write, never behind, never partial. */
const checkGenerated = () => {
  const generated = generatedDocuments(generatorInput(root));
  const behind = Array.from(generated.documents)
    .filter(([path, text]) => !existsSync(path) || readFileSync(path, 'utf8') !== text)
    .map(([path]) => path);
  const stale = existsSync(GENERATED)
    ? readdirSync(GENERATED)
        .map((file) => join(GENERATED, file))
        .filter((path) => !generated.documents.has(path))
    : [];
  if (behind.length + stale.length > 0) {
    fail(
      [`${GENERATED}/ is behind the code and the graph — run \`npm run docs:write\`:`]
        .concat(behind.concat(stale).map((path) => `    ${path}`))
        .join('\n'),
    );
  }
  if (generated.missing.length > 0) {
    const shown = generated.missing
      .slice(0, MISSING_SHOWN)
      .map((each) => `    ${each.path}: ${each.reason}`);
    const more = generated.missing.length - shown.length;
    fail(
      [
        `${generated.missing.length} files of a node have no row (D190): write the comment it is read from.`,
      ]
        .concat(shown, more > 0 ? [`    … and ${more} more: npm run docs:write -- --list`] : [])
        .join('\n'),
    );
  }
  generated.commandProblems.forEach((problem) => fail(problem));
};

/** A broken link in a document is how a reader stops trusting all of them. */
const checkLinks = () => {
  const headingSlug = (line) =>
    line
      .replace(/^#+\s*/, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/ /g, '-');

  const anchorsOf = (file) =>
    new Set(
      readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line.startsWith('#'))
        .map(headingSlug),
    );

  const sources = [DOCS, GENERATED, GUIDES]
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => readdirSync(dir).map((file) => join(dir, file)))
    .filter((file) => file.endsWith('.md'));

  // What is wrong with a link, its first row that holds: where it points, and why it may not.
  const LINK_REFUSALS = [
    {
      refuses: (link) => link.inRepository.startsWith('..'),
      says: () => 'points outside the repository',
    },
    {
      refuses: (link) => isNotPublic(link.inRepository),
      says: () => 'links to what is never public: name it as text',
    },
    {
      refuses: (link) => !existsSync(link.resolved),
      says: (link) => `points at a missing ${link.resolved}`,
    },
    {
      refuses: (link) =>
        Boolean(link.anchor) &&
        link.resolved.endsWith('.md') &&
        !anchorsOf(link.resolved).has(link.anchor),
      says: () => 'points at a heading that does not exist',
    },
  ];

  const linkOf = (source, target) => {
    const [path, anchor] = target.split('#');
    const resolved = path === '' ? source : normalize(join(dirname(source), path));
    return { resolved, anchor, inRepository: relative(root, resolve(resolved)) };
  };

  // A link to a page outside, or to a heading of its own document, is not followed.
  const isFollowed = (target) => !/^[a-z]+:/.test(target) && !target.startsWith('#');

  for (const source of sources) {
    // Code blocks show examples, not links to follow.
    const text = readFileSync(source, 'utf8').replace(/```[\s\S]*?```/g, '');

    for (const [, label, target] of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
      if (!isFollowed(target)) continue;
      const link = linkOf(source, target);
      const refusal = LINK_REFUSALS.find((row) => row.refuses(link));
      if (refusal !== undefined) fail(`${source}: [${label}](${target}) ${refusal.says(link)}`);
    }
  }
};

/** A guide its index does not list is one nobody finds. */
const checkGuides = () => {
  if (!existsSync(GUIDES)) return;
  if (!existsSync(GUIDES_INDEX)) {
    fail(`${GUIDES_INDEX} is missing: it lists the guides`);
    return;
  }
  const index = readFileSync(GUIDES_INDEX, 'utf8');
  for (const file of readdirSync(GUIDES)) {
    if (file.endsWith('.md') && file !== 'README.md' && !index.includes(`](${file})`)) {
      fail(`${GUIDES_INDEX}: the guide "${file}" is never linked — nobody finds it`);
    }
  }
};

/** A file no node claims is a part of the app nobody has written down. */
const checkCoverage = () => {
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? walk(path) : [path];
    });

  for (const file of COVERED.filter((dir) => existsSync(dir)).flatMap(walk)) {
    if (!isIgnored(file) && ownersOf(file).length === 0) {
      fail(`"${file}" belongs to no node. Add it to a node's "code" in graph.json.`);
    }
  }
};

/* -------------------------------------------------------- alignment check */

// The files changed (changed-paths.mjs: the working tree, and in a pull request's CI the commits
// since its base branch) that still exist: a deleted file has no owner to move.
const changedPaths = () =>
  changedPathsFrom(root, process.env).filter((path) => existsSync(path) && statSync(path).isFile());

// Which of its owners a changed file asks to move: all of them, but of a package.json whose
// dependencies' versions alone moved, those that name a version it left.
const askedOf = (path, owners) => {
  const left =
    basename(path) === 'package.json'
      ? versionsLeftBy(contentBeforeFrom(root, path, process.env), readFileSync(path, 'utf8'))
      : null;
  if (left === null) return owners;
  return owners.filter((id) => namesOneOf(readFileSync(nodesById.get(id).path, 'utf8'), left));
};

// Whether a changed source moved its comments alone (comment-changes.mjs): it asks no node to move.
const commentsAloneMoved = (path) =>
  movesCommentsAlone(path, contentBeforeFrom(root, path, process.env), readFileSync(path, 'utf8'));

const checkAlignment = () => {
  const changed = changedPaths();
  // A node moved with its code when its prose did, or what is generated of it (D190).
  const touchedDocs = new Set(
    changed
      .filter((path) => path.startsWith(`${DOCS}/`))
      .map(
        (path) =>
          graph.nodes.find((node) => node.path === path || generatedOf(node.id) === path)?.id,
      )
      .filter(Boolean),
  );

  const stale = new Map();
  for (const path of changed) {
    if (path.startsWith(`${DOCS}/`) || isIgnored(path)) continue;
    const owners = ownersOf(path);
    if (owners.length === 0 || owners.some((id) => touchedDocs.has(id))) continue;
    if (commentsAloneMoved(path)) continue;
    for (const id of askedOf(path, owners)) {
      stale.set(id, (stale.get(id) ?? []).concat(path));
    }
  }

  if (stale.size === 0) return;

  const lines = ['Code changed, and the nodes that describe it did not:', ''];
  for (const [id, files] of Array.from(stale).sort()) {
    lines.push(`  ${nodesById.get(id).path}`);
    for (const file of files.slice(0, 6)) lines.push(`      ${file}`);
    if (files.length > 6) lines.push(`      … and ${files.length - 6} more`);
  }
  lines.push(
    '',
    'Read each node, and bring it back in line with what the code now does —',
    'its "Where it lives" table, its gotchas and "Against the standards" especially.',
    'If the change truly altered no behaviour the node describes, say so in your reply and move on.',
  );
  fail(lines.join('\n'));
};

/* -------------------------------------------------------------------- run */

const wantsAlignment = process.argv.includes('--changed');

checkNodes();
checkEdges();
checkGeneratedLinks();
checkGraphFile();
checkLinks();
checkGuides();
checkCoverage();
checkGenerated();
if (wantsAlignment) checkAlignment();

if (problems.length > 0) {
  console.error(`\ndocuments/ is out of line (${problems.length}):\n`);
  for (const problem of problems) console.error(`• ${problem}\n`);
  process.exit(1);
}

const what = wantsAlignment ? 'consistent, and aligned with the working tree' : 'consistent';
console.log(`documents/: ${graph.nodes.length} nodes, ${graph.edges.length} edges — ${what}.`);
