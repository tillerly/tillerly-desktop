import { describe, expect, test } from 'vitest';
import { parseInline, parseMarkdown, type InlineNode, type MarkdownBlock } from './markdown';

// The Markdown of the planner's answers and the drafts, read into a tree: code, emphasis and links
// within a line (a javascript: link stays text), then headings, fenced code, tables, lists and
// paragraphs, each with an id that stays while the text grows.

// What a tree says, without its ids: the ids are where a node sits, not what it is.
const withoutIds = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(withoutIds);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== 'id')
        .map(([key, entry]) => [key, withoutIds(entry)]),
    );
  }
  return value;
};

const blocksOf = (text: string): unknown => withoutIds(parseMarkdown(text));
const inlineOf = (text: string): unknown => withoutIds(parseInline(text, 'x'));

describe('parseInline', () => {
  test('Given code, bold with code inside, italic, a link and a bare URL, when a line is read, then each is its own node, in order', () => {
    expect(
      inlineOf(
        'Use `refundStatus` from **the `instalments` API**, *not* the order, see [ADR-12](https://acme.atlassian.net/wiki/x) or https://bitbucket.org/acme.',
      ),
    ).toEqual([
      { kind: 'text', text: 'Use ' },
      { kind: 'code', text: 'refundStatus' },
      { kind: 'text', text: ' from ' },
      {
        kind: 'strong',
        children: [
          { kind: 'text', text: 'the ' },
          { kind: 'code', text: 'instalments' },
          { kind: 'text', text: ' API' },
        ],
      },
      { kind: 'text', text: ', ' },
      { kind: 'em', text: 'not' },
      { kind: 'text', text: ' the order, see ' },
      { kind: 'link', text: 'ADR-12', href: 'https://acme.atlassian.net/wiki/x' },
      { kind: 'text', text: ' or ' },
      { kind: 'url', href: 'https://bitbucket.org/acme.' },
    ] satisfies unknown[]);
  });

  test('Given a link to a javascript: URL, when the line is read, then it stays text: a link is made only of http or https', () => {
    expect(inlineOf('[click](javascript:alert(1))')).toEqual([
      { kind: 'text', text: '[click](javascript:alert(1))' },
    ]);
  });

  test('Given a line, when its parts get ids, then each id is its block and its place, so a part keeps it while the text grows', () => {
    expect(parseInline('**a** b', 'b3').map((node: InlineNode) => node.id)).toEqual([
      'b3-1',
      'b3-2',
    ]);
  });
});

describe('parseMarkdown', () => {
  test('Given headings, when they are read, then # is an h3 and the levels below stop at h6', () => {
    expect(blocksOf('# Context\n## Changes\n###### Notes')).toEqual([
      { kind: 'heading', level: 3, content: [{ kind: 'text', text: 'Context' }] },
      { kind: 'heading', level: 4, content: [{ kind: 'text', text: 'Changes' }] },
      { kind: 'heading', level: 6, content: [{ kind: 'text', text: 'Notes' }] },
    ]);
  });

  test('Given a fenced block, and one left open, when they are read, then each is code to its fence, or to the end of the text', () => {
    expect(blocksOf('```ts\nconst status = "issued";\n```\nAfter\n```\nopen')).toEqual([
      { kind: 'code', text: 'const status = "issued";' },
      {
        kind: 'paragraph',
        lines: [{ content: [{ kind: 'text', text: 'After' }], breakBefore: false }],
      },
      { kind: 'code', text: 'open' },
    ]);
  });

  test('Given a table with a separator row, when it is read, then the first row is the head and the separator is dropped', () => {
    expect(blocksOf('| Field | Value |\n| --- | :---: |\n| status | `issued` |')).toEqual([
      {
        kind: 'table',
        head: {
          cells: [
            { content: [{ kind: 'text', text: 'Field' }] },
            { content: [{ kind: 'text', text: 'Value' }] },
          ],
        },
        rows: [
          {
            cells: [
              { content: [{ kind: 'text', text: 'status' }] },
              { content: [{ kind: 'code', text: 'issued' }] },
            ],
          },
        ],
      },
    ]);
  });

  test('Given numbered and dashed items, when they are read, then consecutive items are one list, ordered by its first, nesting flattened', () => {
    expect(blocksOf('1. Read the status\n  - from the API\n2. Show it')).toEqual([
      {
        kind: 'list',
        ordered: true,
        items: [
          { content: [{ kind: 'text', text: 'Read the status' }] },
          { content: [{ kind: 'text', text: 'from the API' }] },
          { content: [{ kind: 'text', text: 'Show it' }] },
        ],
      },
    ]);
  });

  test('Given lines of text, a blank line and a list after them, when they are read, then each paragraph keeps its lines and stops before a list', () => {
    expect(blocksOf('The checkout\nshows it.\r\n\r\nThen:\n- a badge')).toEqual([
      {
        kind: 'paragraph',
        lines: [
          { content: [{ kind: 'text', text: 'The checkout' }], breakBefore: false },
          { content: [{ kind: 'text', text: 'shows it.' }], breakBefore: true },
        ],
      },
      {
        kind: 'paragraph',
        lines: [{ content: [{ kind: 'text', text: 'Then:' }], breakBefore: false }],
      },
      { kind: 'list', ordered: false, items: [{ content: [{ kind: 'text', text: 'a badge' }] }] },
    ]);
  });

  test.each([
    ['a lone carriage return', '\r'],
    ['a line separator', '\u2028'],
    ['a paragraph separator', '\u2029'],
    ['a Windows line break', '\r\n'],
  ])(
    'Given a heading followed by %s and text, when it is read, then it ends: the heading, then its paragraph',
    (_, lineBreak) => {
      expect(blocksOf(`# Plan${lineBreak}Split the badge.`)).toEqual(
        blocksOf('# Plan\nSplit the badge.'),
      );
    },
  );

  test('Given blocks, when they get ids, then each is the line it starts on: unique, and stable while the text below changes', () => {
    expect(parseMarkdown('# Context\n\nText').map((block: MarkdownBlock) => block.id)).toEqual([
      'b0',
      'b2',
    ]);
  });
});
