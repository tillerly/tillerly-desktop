import ts from 'typescript';
import { cellOf, openingParagraph } from './file-rows.mjs';

// What the generated "Tests" of a node says of one spec (D190): the comment that opens it, which
// says what it proves, and its describes, each with its number of tests, read off its syntax tree.
// A test is a call of `test` or `it`, chained or not (`it.skip`, `test.fixme`, `it.each(rows)`,
// counted once); a describe is a call of `describe` or `test.describe`, chained or not.
//
/** Whether a path is a spec's. */
export const TEST_FILE = /\.(spec|test)\.[cm]?[jt]sx?$/;

/** What a spec with no opening comment is refused for. */
export const NO_LEAD = 'no comment opening it, before its first statement that is not an import';

/** What the chained name of a call may be on `test`, and still not be a test. */
const NOT_A_TEST = new Set([
  'describe',
  'beforeEach',
  'afterEach',
  'beforeAll',
  'afterAll',
  'use',
  'step',
  'extend',
  'info',
  'setTimeout',
  'slow',
  'skipIf',
  'runIf',
]);

const DIRECTIVE = /^(eslint|@ts-|prettier|@vitest-environment)/;

const SCRIPT_KIND = { tsx: ts.ScriptKind.TSX, jsx: ts.ScriptKind.JSX };

const sourceOf = (path, text) =>
  ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    SCRIPT_KIND[path.slice(path.lastIndexOf('.') + 1)] ?? ts.ScriptKind.TS,
  );

// The names of a callee from its root: `test.describe.serial` is test, describe, serial;
// `it.each(rows)` is it, each.
const chainOf = (expression) => {
  if (ts.isIdentifier(expression)) return [expression.text];
  if (ts.isPropertyAccessExpression(expression)) {
    return chainOf(expression.expression).concat(expression.name.text);
  }
  if (ts.isCallExpression(expression)) return chainOf(expression.expression);
  return [];
};

const titleOf = (call) => {
  const first = call.arguments[0];
  if (first === undefined) return '';
  if (ts.isStringLiteralLike(first)) return first.text;
  return first.getText();
};

// A describe or a test is handed its body: `test.skip(condition)` inside a test, and
// `test.describe.configure({ … })`, are neither.
const hasBody = (call) =>
  call.arguments.some(
    (argument) => ts.isArrowFunction(argument) || ts.isFunctionExpression(argument),
  );

const kindOf = (call) => {
  if (!hasBody(call)) return null;
  const chain = chainOf(call.expression);
  const isDescribe = chain[0] === 'describe' || (chain[0] === 'test' && chain[1] === 'describe');
  if (isDescribe) return 'describe';
  const isTest = (chain[0] === 'test' || chain[0] === 'it') && !NOT_A_TEST.has(chain[1]);
  return isTest ? 'test' : null;
};

// Every describe and test of a spec, in its order, each test with the describe it is in at the top.
const walk = (source) => {
  const describes = [];
  let loose = 0;
  const visit = (node, top) => {
    let inside = top;
    if (ts.isCallExpression(node)) {
      const kind = kindOf(node);
      if (kind === 'describe' && top === null) {
        inside = { title: cellOf(titleOf(node)), tests: 0 };
        describes.push(inside);
      }
      if (kind === 'test' && top === null) loose += 1;
      if (kind === 'test' && top !== null) top.tests += 1;
    }
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, null);
  return { describes, loose };
};

const linesOfComment = (comment) =>
  comment
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((line) => line.replace(/^\s*(\/\/+|\*(?!\/))?\s?/, ''));

// The first paragraph of the first block of comments before the first statement that is not an
// import: a spec's comment and a fixture's below it, a blank line apart, are two.
const leadOf = (source, text) => {
  const first = source.statements.find((statement) => !ts.isImportDeclaration(statement));
  const end = first === undefined ? text.length : first.getStart(source);
  const comments = [];
  for (const statement of source.statements) {
    const found = ts.getLeadingCommentRanges(text, statement.getFullStart()) ?? [];
    found
      .filter((range) => range.end <= end)
      .map((range) => ({ text: text.slice(range.pos, range.end), pos: range.pos, end: range.end }))
      .filter((comment) => !DIRECTIVE.test(linesOfComment(comment.text).join(' ').trim()))
      .forEach((comment) => comments.push(comment));
    if (statement === first) break;
  }
  return openingParagraph(text, comments);
};

/**
 * A spec as its node's Tests tells it: `{ lead, describes: [{ title, tests }], tests }`, `lead` ''
 * when it has none.
 */
export const specOf = (path, text) => {
  const source = sourceOf(path, text);
  const found = walk(source);
  const tests = found.describes.reduce((sum, describe) => sum + describe.tests, found.loose);
  return { lead: leadOf(source, text), describes: found.describes, tests };
};
