import { CUSTOM_PROMPT_MAX_LENGTH } from '@tillerly/contracts/custom-prompts/custom-prompts.constants';
import { describe, expect, test } from 'vitest';

// The prompt editor's regression set (spike-fixtures/), read as bytes like round-trip.test.ts reads it.
// The fixtures are invented Markdown (D178): they stand in for the actors' Default prompts the set
// first copied, so this test is what keeps them standing in — every construct the copies and
// synthetic.md exercised, held by at least one fixture. A fixture rewritten or "fixed" by a
// formatter that drops one fails here, by the construct's name, before a round trip misses it.
const FIXTURES = import.meta.glob<string>('../spike-fixtures/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const LARGE_FIXTURE = '../spike-fixtures/large.md';

// Each construct by the name a failure reports, and a pattern no other construct satisfies by
// accident. None is global: a global RegExp keeps its lastIndex from one fixture to the next.
const CONSTRUCTS: ReadonlyArray<readonly [string, RegExp]> = [
  // Headings: every ATX level, closed and decorated forms, setext, and the text before the first.
  ['a level-1 heading', /^# \S/m],
  ['a level-2 heading', /^## \S/m],
  ['a level-3 heading', /^### \S/m],
  ['a level-4 heading', /^#### \S/m],
  ['a level-5 heading', /^##### \S/m],
  ['a level-6 heading', /^###### \S/m],
  ['a heading closed by hashes', /^#{1,6} [^\n]+ #+$/m],
  ['a heading ending in spaces', /^#{1,6} [^\n]*\S {2,}$/m],
  ['a heading that reads like an ordered item', /^#{1,6} \d+\. \S/m],
  ['a heading with an em dash', /^#{1,6} [^\n]+ — \S/m],
  ['a heading that opens on an emoji', /^#{1,6} \p{Extended_Pictographic}/mu],
  ['a setext heading of level one', /^[^\s=][^\n]*\n=+$/m],
  ['a setext heading of level two', /^[^\s-][^\n]*\n-{3,}$/m],
  ['text before the first heading', /^(?!#)\S/],
  ['a run of blank lines', /\n\n\n/],
  // Lists: each marker, nesting by two, three, four and seven spaces, tasks, loose items.
  ['a dash bullet', /^- \S/m],
  ['a star bullet', /^\* \S/m],
  ['a plus bullet', /^ *\+ \S/m],
  ['a bullet nested by two or three spaces', /^ {2,3}[-*+] \S/m],
  ['a bullet nested by four spaces', /^ {4}[-*+] \S/m],
  ['a bullet nested by seven spaces', /^ {7}[-*+] \S/m],
  ['a bullet right under a paragraph line', /^[^\s#>|-][^\n]*:\n- \S/m],
  ['an ordered list', /^\d+\. \S/m],
  ['an ordered list with a parenthesis', /^\d+\) \S/m],
  ['an ordered list that starts past one', /\n\n(?:[2-9]|\d{2,})[.)] \S/],
  ['an ordered list nested by four spaces', /^ {4}\d+\. \S/m],
  ['an open task', /^ *[-*+] \[ \] \S/m],
  ['a done task', /^ *[-*+] \[x\] \S/m],
  ['a done task with an uppercase X', /^ *[-*+] \[X\] \S/m],
  ['a loose list', /^- [^\n]+\n\n- \S/m],
  ['a step label that is no list item', /^[A-Z]\d\. \S/m],
  ['a paragraph line continued by four spaces', /^[A-Z]\d\. [^\n]+\n {4}[^\s-]/m],
  ['a quotation opened seven spaces in', /^ {7}"\S/m],
  // Code: fences of each kind, in a list, holding a table or a heading line; indented; inline.
  ['a backtick fence with an info string', /^```[a-z]+$/m],
  ['a backtick fence right under a heading, with no info string', /^#{1,6} [^\n]+\n```\n/m],
  ['a tilde fence', /^~~~[a-z]*$/m],
  ['a four-backtick fence', /^````[a-z]*$/m],
  ['a fence inside a list item', /^ {3}```[a-z]+$/m],
  ['a fence holding a table', /^```markdown\n\|/m],
  ['a heading line inside a fence', /^```\n[^\n]+\n# [^\n]+\n```$/m],
  ['an indented code block', /\n\n {4}\S[^\n]*\n {4}\S/],
  ['inline code', /`[^`\n]+`/],
  ['inline code between double backticks', /``[^`\n]+``/],
  ['inline code ending in a space', /(?:^|\s)`[^`\s][^`\n]* `(?=\s)/m],
  ['inline code holding a shell substitution', /`\$\([^)\n]*\)`/],
  // Tables: alignment rows, empty cells, escaped pipes.
  ['a table with an alignment row', /^\|[^\n]*\|\n\| *:?-+:? *(?:\| *:?-+:? *)+\|$/m],
  ['a centred column', /\| *:-+: *\|/],
  ['a right-aligned column', /\| *-+: *\|/],
  ['an empty table cell', /\| +\| +\|/],
  ['an escaped pipe in a cell', /\\\|/],
  // Quotes.
  ['a block quote', /^> \S/m],
  ['a block quote inside a list item', /^ {3}> \S/m],
  ['a nested block quote', /^> > \S/m],
  // Links and images.
  ['an inline link', /\[[^\]\n]+\]\([^)\s]+\)/],
  ['an inline link with a title', /\]\([^)\s]+ (?:'[^'\n]+'|"[^"\n]+")\)/],
  ['a link to an angle-bracketed destination', /\]\(<[^>\n]+>\)/],
  ['a reference link with its definition', /\]\[(\w+)\][\s\S]*^\[\1\]: \S/m],
  ['an autolink', /<https?:\/\/[^>\s]+>/],
  ['an email autolink', /<[^@\s<>]+@[^>\s]+>/],
  ['a bare URL', /(?<![<(])https?:\/\/[^\s)>]+/],
  ['an image', /!\[[^\]\n]*\]\([^)\n]+\)/],
  ['a footnote and its text', /\[\^(\w+)\][\s\S]*^\[\^\1\]: \S/m],
  // Emphasis.
  ['star emphasis', /(?<![*\w])\*[^*\s][^*\n]*\*(?![*\w])/],
  ['underscore emphasis', /(?<![_\w])_[^_\s][^_\n]*_(?![_\w])/],
  ['star strong', /(?<!\*)\*\*[^*\n]+\*\*(?!\*)/],
  ['underscore strong', /__[^_\n]+__/],
  ['strong emphasis', /\*\*\*[^*\n]+\*\*\*/],
  ['strikethrough', /~~[^~\n]+~~/],
  // HTML, as tags the editor must keep as text.
  ['a bare tag outside code', /^[^`\n]*<[a-z][a-z-]*>[^`\n]*$/m],
  ['an angle-bracketed word in prose', /[A-Z]<[A-Z]>/],
  ['a tag with attributes', /<[a-z]+ [a-z]+="[^"\n]*"[^>\n]*>/],
  ['a self-closing tag', /<[a-z]+\/>/],
  ['a closing tag', /<\/[a-z]+>/],
  ['an HTML comment on one line', /<!-- [^\n]+ -->/],
  ['an HTML comment over several lines', /<!--\n[\s\S]*?\n-->/],
  ['an HTML block', /^<details>$/m],
  ['a script tag', /<script>/],
  ['an entity', /&[a-z]+;/],
  // Escapes, placeholders and braces.
  ['a backslash escape', /\\[*_#`<>\\]/],
  ['a placeholder', /\{\{[a-zA-Z][a-zA-Z0-9]*\}\}/],
  ['a placeholder alone on its line', /^\{\{[a-zA-Z][a-zA-Z0-9]*\}\}$/m],
  ['a placeholder in inline code', /`[^`\n]*\{\{[a-zA-Z][a-zA-Z0-9]*\}\}[^`\n]*`/],
  ['a placeholder glued to text', /\w\/\{\{[a-zA-Z][a-zA-Z0-9]*\}\}/],
  ['braces that are no placeholder', /\{\{\{[a-z]+\}\}\}/],
  // Whitespace and characters: what an editor or a formatter "fixes".
  ['a hard break by two spaces', / {2}\n\S/],
  ['a hard break by a backslash', /\\\n\S/],
  ['a line ending in three spaces', / {3}$/m],
  ['a tab', /\t/],
  ['a non-breaking space', / /],
  ['a zero-width joiner', /‍/],
  ['an emoji', /\p{Extended_Pictographic}/u],
  ['a character outside the Basic Multilingual Plane', /[\uD800-\uDBFF][\uDC00-\uDFFF]/],
  ['an em dash', /—/],
  ['an ellipsis', /…/],
  ['a thematic break of stars', /^\*\*\*$/m],
  ['a thematic break of spaced dashes', /^- - -$/m],
  ['a thematic break of underscores', /^___$/m],
  ['a line of 300 characters or more', /^[^\n]{300,}$/m],
  ['a last line with no line break', /[^\n]$/],
  ['a last line ending in spaces with no line break', / +$/],
];

// The fixtures holding a construct, by their file name.
const fixturesHolding = (pattern: RegExp): string[] =>
  Object.entries(FIXTURES)
    .filter(([, text]) => pattern.test(text))
    .map(([path]) => path.split('/').at(-1) ?? path);

describe('the constructs of the regression set', () => {
  test.each(CONSTRUCTS)(
    'Given the regression set, when it is searched for %s, then at least one fixture holds it',
    (_name, pattern) => {
      expect(fixturesHolding(pattern)).not.toEqual([]);
    },
  );
});

test('Given large.md, when it is read, then it is exactly the longest text a Custom prompt may hold', () => {
  expect(FIXTURES[LARGE_FIXTURE]).toHaveLength(CUSTOM_PROMPT_MAX_LENGTH);
});
