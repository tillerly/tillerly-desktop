import { createHash } from 'node:crypto';
import ts from 'typescript';

// What the public repository's text may not say (D187), as text in and findings out: the check of
// verify (check-public-text.mjs) lists them. The documentation is public with the code, and speaks
// only of Tillerly: never an ID of the private plans, the author by role, a file of the plans, a
// date, a private word, or an address someone receives mail at. D-numbers stay: they are the
// decision records of CONTEXT.md.
//
// What is read of a file depends on its kind: a document whole; of code, its comments and the titles
// of its tests; of anything else, only its words, for the private ones. A file's words and its
// addresses are read whole, whatever its kind.
//
// The rules, in the order the report gives them.
export const PLAN_ID = 'plan-id';
export const THE_DEVELOPER = 'the-developer';
export const PLAN_FILE = 'plan-file';
export const DATE = 'date';
export const PRIVATE_WORD = 'private-word';
export const ADDRESS = 'address';
export const RULES = [PLAN_ID, THE_DEVELOPER, PLAN_FILE, DATE, PRIVATE_WORD, ADDRESS];

// The private plans: their IDs and the private words are read there, and nowhere else.
export const PLANS = 'documents/plans';
// The hashes of the private words, one SHA-256 of each lower-cased word or `a/b` pair: the words
// themselves are never written in a repository.
export const PRIVATE_WORDS = `${PLANS}/private-words.json`;

// What the maintainer keeps on their machine and never publishes: the plans, and the two skills
// that are not engineering. The public repository's .gitignore lists them.
export const KEPT_PRIVATE = [
  PLANS,
  '.claude/skills/animated-brand',
  '.claude/skills/product-thinking',
];
// What never goes public, so is never read: what is kept private, and the hosted deployment.
export const NOT_PUBLIC = KEPT_PRIVATE.concat([
  '.gitlab-ci.yml',
  'scripts/start-server.sh',
  'scripts/missing-migrations.mjs',
]);
// Public, and only its words and addresses read: a committed migration is never edited, so its
// comments could not be fixed; a private word in one must still never leave.
export const WORDS_ONLY = ['apps/api/prisma/migrations'];

// The plans' IDs that are not one: a decision record (D…), and T1, the glossary's word for a plan's
// first ticket.
const KEPT_ID = /^(D\d+|T1)$/;
// An ID a plan defines: the first cell of one of its tables' rows, struck through or bold.
const DEFINED_ID = /^\|\s*[~*]*([A-Z]{1,4}\d+[a-z]?)\b/gm;

// A step of a plan, one of its IDs by another name: the word step, singular or plural, and its
// number, with its parts, a letter and a range.
const PLAN_STEP = /\b[Ss]teps? \d+(?:\.\d+)*[a-z]?(?:-\d+)?\b/g;
const PATTERNS = {
  // The Developer Certificate of Origin, a contribution's sign-off (CONTRIBUTING.md), names nobody.
  [THE_DEVELOPER]: /\bthe(?:\s|[*/#>])+developer\b(?!(?:\s|[*/#>])+certificate\b)/gi,
  // A file of the plans, by any path or link: the folder alone may be named.
  [PLAN_FILE]: /(?<![\w-])plans\/[\w.-]+\.md\b/g,
  [DATE]: /\b(?:19|20)\d\d-[01]\d-[0-3]\d\b/g,
};
// A date written as a value, in quotes or backticks, is an example: a format, a fixture's day.
const QUOTES = new Set(['`', "'", '"']);
const WORD = /[a-z0-9]+/g;
const PATH = /[a-z0-9]+(?:\/[a-z0-9]+)+/g;

// An email address, anywhere in a file's text.
const EMAIL = /[\w.%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?![\w-])/gi;
// The addresses admitted by name: where conduct is reported (CODE_OF_CONDUCT.md), an npm package's
// author, which the lock carries, and the placeholder of the design's sign-in, kept as delivered.
const ADMITTED_ADDRESSES = new Set(['writeme.tillerly@proton.me', 'i@izs.me', 'name@company.com']);
// The labels of the domains no one receives mail at: the reserved ones' (RFC 2606, RFC 6761) and the
// examples' company.
const EXAMPLE_LABELS = new Set(['example', 'acme']);
const RESERVED_TOP_LEVELS = new Set(['example', 'test', 'invalid', 'localhost']);
// `git@host`: the user of an SSH remote, never a mailbox.
const SSH_USER = 'git';
// `token@bitbucket.org`: the user of a clone URL on a code host, which receives no mail — the hosts
// themselves and their SSH hosts only: a person's address lives under one (`users.noreply.github.com`).
const CODE_HOSTS = new Set([
  'github.com',
  'bitbucket.org',
  'gitlab.com',
  'ssh.github.com',
  'ssh.bitbucket.org',
]);
// `name@2x.png`: an image at a scale, not an address.
const SCALED_IMAGE = /^\d+x\.[a-z]+$/;
// What admits an address, its parts lower-cased: any row that holds.
const ADDRESS_ADMISSIONS = [
  (address) => ADMITTED_ADDRESSES.has(address.whole),
  (address) => address.local === SSH_USER,
  (address) => CODE_HOSTS.has(address.domain),
  (address) => SCALED_IMAGE.test(address.domain),
  (address) => address.labels.some((label) => EXAMPLE_LABELS.has(label)),
  (address) => RESERVED_TOP_LEVELS.has(address.labels.at(-1)),
];

const isUnder = (path, folders) =>
  folders.some((folder) => path === folder || path.startsWith(`${folder}/`));

// Whether a file of this repository is public, and so read.
export const isRead = (path) => !isUnder(path, NOT_PUBLIC);

export const sha256Of = (word) => createHash('sha256').update(word).digest('hex');

const SHA256_HEX = /^[0-9a-f]{64}$/;

// The private words' hashes, read from their file: a list of SHA-256s, not empty, or the reader
// stops — a list it cannot read, or an empty one, would let every private word through unseen.
export const privateHashesOf = (text) => {
  const hashes = JSON.parse(text);
  if (
    !Array.isArray(hashes) ||
    hashes.length === 0 ||
    !hashes.every((hash) => SHA256_HEX.test(hash))
  ) {
    throw new Error(
      `${PRIVATE_WORDS}: expected a list of SHA-256s, lower-case hexadecimal, not empty`,
    );
  }
  return hashes;
};

// The IDs the plans define, but the ones kept.
export const planIdsOf = (planTexts) =>
  Array.from(
    new Set(
      planTexts.flatMap((text) => Array.from(text.matchAll(DEFINED_ID), (match) => match[1])),
    ),
  )
    .filter((id) => !KEPT_ID.test(id))
    .sort();

// What the rules need of the private plans: their IDs as one pattern, and the private words' hashes.
// Without the plans (in the public repository), neither is looked for.
export const contextOf = (planIds, privateHashes) => ({
  planIds:
    planIds.length === 0
      ? null
      : new RegExp(
          `(?<![\\w-])(?:${planIds
            .slice()
            .sort((a, b) => b.length - a.length)
            .join('|')})[a-z]?(?![\\w-])`,
          'g',
        ),
  privateHashes: new Set(privateHashes),
});

// ---- What is read of a file, as segments of its text: { start, text } ----

const whole = (text) => [{ start: 0, text }];

// The comments of a language whose comments a regular expression finds.
const commentsBy = (pattern) => (text) =>
  Array.from(text.matchAll(pattern), (match) => ({ start: match.index, text: match[0] }));

const HASH_COMMENT = /(?<=^|\s)#.*$/gm;
const SLASH_COMMENT = /\/\/.*$/gm;
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;

const SCRIPT_KIND = {
  ts: ts.ScriptKind.TS,
  mts: ts.ScriptKind.TS,
  cts: ts.ScriptKind.TS,
  tsx: ts.ScriptKind.TSX,
  js: ts.ScriptKind.JS,
  mjs: ts.ScriptKind.JS,
  cjs: ts.ScriptKind.JS,
  jsx: ts.ScriptKind.JSX,
};
const TEST_FILE = /\.(spec|test)\.[cm]?[jt]sx?$/;
// The calls whose first argument is a test's title: describe, test and it, with what they chain
// (`test.describe`, `describe.each(rows)`, `it.skip`).
const TEST_CALLS = new Set(['describe', 'test', 'it']);
const TITLE_KINDS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateExpression,
]);

const extensionOf = (path) => path.slice(path.lastIndexOf('.') + 1);
const fileNameOf = (path) => path.slice(path.lastIndexOf('/') + 1);

const sourceOf = (path, text) =>
  ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, SCRIPT_KIND[extensionOf(path)]);

const isJsDoc = (node) =>
  node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode;

// The comments of a script, read off its syntax tree: those before and after each of its tokens.
// The scanner alone would read JSX text and a template's text after a substitution as code — the
// apostrophe of `<p>Don't</p>` opening a string, the `//` of `${host}//x` a comment —, so a range
// that starts inside JSX text is none, and a JSDoc block is read once, whole.
const scriptComments = (source, text) => {
  const comments = new Map();
  const jsxTexts = [];
  const keep = (range) =>
    comments.set(range.pos, { start: range.pos, text: text.slice(range.pos, range.end) });
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) jsxTexts.push(node);
    (ts.getLeadingCommentRanges(text, node.pos) ?? []).forEach(keep);
    (ts.getTrailingCommentRanges(text, node.end) ?? []).forEach(keep);
    node
      .getChildren(source)
      .filter((child) => !isJsDoc(child))
      .forEach(visit);
  };
  visit(source);
  return Array.from(comments.values()).filter(
    (comment) => !jsxTexts.some((node) => comment.start >= node.pos && comment.start < node.end),
  );
};

// The root name of a call's callee: `test` of `test.describe.only(…)`, `describe` of
// `describe.each(rows)(…)`.
const calleeRootOf = (expression) =>
  ts.isPropertyAccessExpression(expression) || ts.isCallExpression(expression)
    ? calleeRootOf(expression.expression)
    : expression;

const isTestCall = (node) => {
  const root = calleeRootOf(node.expression);
  return ts.isIdentifier(root) && TEST_CALLS.has(root.text);
};

const testTitles = (source, text) => {
  const titles = [];
  const visit = (node) => {
    const title = ts.isCallExpression(node) && isTestCall(node) ? node.arguments[0] : undefined;
    if (title !== undefined && TITLE_KINDS.has(title.kind)) {
      const start = title.getStart(source) + 1;
      titles.push({ start, text: text.slice(start, title.getEnd() - 1) });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return titles;
};

const scriptSegments = (path, text) => {
  const source = sourceOf(path, text);
  const comments = scriptComments(source, text);
  return TEST_FILE.test(path) ? comments.concat(testTitles(source, text)) : comments;
};

// Whether only blanks separate a segment from the next, which starts after it.
const isNextTo = (segment, next, text) => {
  const end = segment.start + segment.text.length;
  return next.start >= end && text.slice(end, next.start).trim() === '';
};

// Consecutive comments with nothing but blanks between them made one segment, so that a phrase
// wrapped from a comment to the next is read as one.
const joined = (segments, text) => {
  const sorted = segments.slice().sort((a, b) => a.start - b.start);
  const kept = [];
  for (const segment of sorted) {
    const last = kept.at(-1);
    if (last !== undefined && isNextTo(last, segment, text)) {
      kept[kept.length - 1] = {
        start: last.start,
        text: text.slice(last.start, segment.start + segment.text.length),
      };
    } else {
      kept.push(segment);
    }
  }
  return kept;
};

// The kinds of file, by what is read of them.
const DOCUMENT = 'document';
const SCRIPT = 'script';
const HASH = 'hash';
const SLASH = 'slash';
const BLOCK = 'block';
const MARKUP = 'markup';
const DATA = 'data';

// What is read of a file, by its kind.
const READERS = {
  [DOCUMENT]: (path, text) => whole(text),
  [SCRIPT]: (path, text) => joined(scriptSegments(path, text), text),
  [HASH]: (path, text) => joined(commentsBy(HASH_COMMENT)(text), text),
  [SLASH]: (path, text) => joined(commentsBy(SLASH_COMMENT)(text), text),
  [BLOCK]: (path, text) => commentsBy(BLOCK_COMMENT)(text),
  [MARKUP]: (path, text) => commentsBy(MARKUP_COMMENT)(text),
  // Product text: the agents' prompts, the tests' fixtures, data. Only its words are read.
  [DATA]: () => [],
};

const KIND_BY_EXTENSION = {
  ts: SCRIPT,
  tsx: SCRIPT,
  mts: SCRIPT,
  cts: SCRIPT,
  js: SCRIPT,
  jsx: SCRIPT,
  mjs: SCRIPT,
  cjs: SCRIPT,
  yml: HASH,
  yaml: HASH,
  sh: HASH,
  toml: HASH,
  prisma: SLASH,
  css: BLOCK,
  html: MARKUP,
};
const KIND_BY_NAME = { '.gitignore': HASH, '.prettierignore': HASH, '.env.example': HASH };
// The documents that are not Markdown.
const DOCUMENT_FILES = ['.claude/settings.json', 'documents/graph.json'];
// The folders whose Markdown is the product's text, not its documentation: prompts, fixtures.
const PRODUCT_FOLDERS = ['apps', 'packages'];

// Whether a file is documentation, read whole: Markdown outside the product's folders, and the
// documents that are not Markdown.
const isDocument = (path) =>
  (extensionOf(path) === 'md' && !isUnder(path, PRODUCT_FOLDERS)) || DOCUMENT_FILES.includes(path);

const kindByNameOf = (path) =>
  KIND_BY_NAME[fileNameOf(path)] ?? KIND_BY_EXTENSION[extensionOf(path)] ?? DATA;

export const kindOf = (path) => {
  if (isUnder(path, WORDS_ONLY)) return DATA;
  return isDocument(path) ? DOCUMENT : kindByNameOf(path);
};

// ---- The findings ----

const lineOf = (text, offset) => text.slice(0, offset).split('\n').length;

const matchesOf = (pattern, segment) =>
  pattern === null
    ? []
    : Array.from(segment.text.matchAll(pattern), (match) => ({
        offset: segment.start + match.index,
        excerpt: match[0],
        before: segment.text[match.index - 1],
      }));

const isQuoted = (match) => QUOTES.has(match.before);

const segmentFindings = (segment, context) =>
  [
    { rule: PLAN_ID, matches: matchesOf(context.planIds, segment) },
    { rule: PLAN_ID, matches: matchesOf(PLAN_STEP, segment) },
    { rule: THE_DEVELOPER, matches: matchesOf(PATTERNS[THE_DEVELOPER], segment) },
    { rule: PLAN_FILE, matches: matchesOf(PATTERNS[PLAN_FILE], segment) },
    { rule: DATE, matches: matchesOf(PATTERNS[DATE], segment).filter((match) => !isQuoted(match)) },
  ].flatMap(({ rule, matches }) =>
    matches.map((match) => ({ rule, offset: match.offset, excerpt: match.excerpt })),
  );

// Each pair of a path's consecutive parts: `a/b` and `b/c` of `a/b/c`.
const pathPairsOf = (match) => {
  const parts = match[0].split('/');
  return parts
    .slice(1)
    .map((part, index) => ({ offset: match.index, word: `${parts[index]}/${part}` }));
};

// The words of a text, each a lower-cased word or a pair of a path's parts, with its offset.
const wordsOf = (text) => {
  const lower = text.toLowerCase();
  const words = Array.from(lower.matchAll(WORD), (match) => ({
    offset: match.index,
    word: match[0],
  }));
  return words.concat(Array.from(lower.matchAll(PATH), pathPairsOf).flat());
};

// A private word is never shown: the finding says where, never what.
const privateFindings = (text, context) =>
  context.privateHashes.size === 0
    ? []
    : wordsOf(text)
        .filter(({ word }) => context.privateHashes.has(sha256Of(word)))
        .map(({ offset }) => ({ rule: PRIVATE_WORD, offset, excerpt: 'a private word' }));

const addressOf = (text) => {
  const whole = text.toLowerCase();
  const [local, domain] = whole.split('@');
  return { whole, local, domain, labels: domain.split('.') };
};

export const isAdmittedAddress = (text) => {
  const address = addressOf(text);
  return ADDRESS_ADMISSIONS.some((admits) => admits(address));
};

// An address is shown: it is what is to be taken out, and the text already holds it.
const addressFindings = (text) =>
  Array.from(text.matchAll(EMAIL))
    .filter((match) => !isAdmittedAddress(match[0]))
    .map((match) => ({ rule: ADDRESS, offset: match.index, excerpt: match[0] }));

// Every finding of a file: { path, line, rule, excerpt }, in the order of the text.
export const findingsOf = (path, text, context) =>
  READERS[kindOf(path)](path, text)
    .flatMap((segment) => segmentFindings(segment, context))
    .concat(privateFindings(text, context), addressFindings(text))
    .sort((a, b) => a.offset - b.offset)
    .map((finding) => ({
      path,
      line: lineOf(text, finding.offset),
      rule: finding.rule,
      excerpt: finding.excerpt.replace(/\s+/g, ' '),
    }));

// ---- The report ----

const ROOT_AREA = '(root)';
const TWO_PART_AREAS = ['apps', 'packages', '.claude/skills'];

// The area a file is counted in: a package or a skill by its folder, the rest by its top folder, a
// file at the root in the root's.
export const areaOf = (path) => {
  const folder = TWO_PART_AREAS.find((area) => path.startsWith(`${area}/`));
  if (folder !== undefined) return `${folder}/${path.slice(folder.length + 1).split('/')[0]}`;
  return path.includes('/') ? path.split('/')[0] : ROOT_AREA;
};

const countsOf = (findings) =>
  RULES.map((rule) => findings.filter((finding) => finding.rule === rule).length);

const AREA_WIDTH = 34;
const COLUMN_GAP = 2;

const rowOf = (name, cells) =>
  name.padEnd(AREA_WIDTH) +
  cells.map((cell, index) => String(cell).padStart(RULES[index].length + COLUMN_GAP)).join('');

// The counts by area and rule, with the total.
export const summaryOf = (findings) => {
  const areas = Array.from(new Set(findings.map((finding) => areaOf(finding.path)))).sort();
  const files = new Set(findings.map((finding) => finding.path)).size;
  return [
    `${findings.length} findings in ${files} files.`,
    '',
    rowOf('', RULES),
    areas.map((area) =>
      rowOf(area, countsOf(findings.filter((finding) => areaOf(finding.path) === area))),
    ),
    rowOf('total', countsOf(findings)),
  ]
    .flat()
    .join('\n');
};

// Every finding, one a line: `path:line  rule  excerpt`.
export const listOf = (findings) =>
  findings
    .map((finding) => `${finding.path}:${finding.line}  ${finding.rule}  ${finding.excerpt}`)
    .join('\n');
