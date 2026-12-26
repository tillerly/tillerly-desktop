import { extname } from 'node:path';
import ts from 'typescript';

// Whether a change of a source file moved its comments alone, for the documents' check
// (check-documents.mjs --changed): a comment corrected says nothing new of what a node describes. A
// change of the code, its layout included, is a change like any other.
//
// Two readings must both agree. The code the compiler reads, printed without its comments, is the
// same: a line of code commented out, or a comment opened over code, is a change of the code. And
// every line that is neither blank nor a comment line is kept, in its order: a formatting pass is
// a change. A line of code that ends with a comment is a line of code.
//
// The kinds of source the compiler reads, by extension: any other file is never comments alone.
const SCRIPT_KINDS = new Map([
  ['.ts', ts.ScriptKind.TS],
  ['.mts', ts.ScriptKind.TS],
  ['.cts', ts.ScriptKind.TS],
  ['.tsx', ts.ScriptKind.TSX],
  ['.js', ts.ScriptKind.JS],
  ['.mjs', ts.ScriptKind.JS],
  ['.cjs', ts.ScriptKind.JS],
  ['.jsx', ts.ScriptKind.JSX],
]);

// A line that is a comment, or a line of one: `//`, `/*`, or the `*` a block's lines start with.
const COMMENT_LINE = /^(\/\/|\/\*|\*(\s|\/|$))/;

const printer = ts.createPrinter({ removeComments: true });

// What the compiler reads of a source, its comments and its layout aside.
const codeOf = (path, text, kind) =>
  printer.printFile(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, kind));

// The lines of a source that are neither blank nor a comment line, trimmed, in their order.
const codeLinesOf = (text) =>
  JSON.stringify(
    text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '' && !COMMENT_LINE.test(line)),
  );

/**
 * Whether a change of the source at `path` moved its comments alone: false when the file is new
 * (`before` null), is no source the compiler reads, or changed anything else.
 */
export function movesCommentsAlone(path, before, after) {
  const kind = SCRIPT_KINDS.get(extname(path));
  if (before === null || kind === undefined) return false;
  return (
    codeLinesOf(before) === codeLinesOf(after) &&
    codeOf(path, before, kind) === codeOf(path, after, kind)
  );
}
