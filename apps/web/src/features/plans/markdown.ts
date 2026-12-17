import { isHttpUrl } from '@/lib/http-url';

// A small Markdown reader for the planner's answers and the drafts: fenced code, headings, tables,
// lists, paragraphs; inside them code spans, bold, italic, links and bare URLs. It answers a tree
// the Markdown component renders as React elements, never raw HTML, styled as the Typography page
// of shadcn/ui. A link is made only of an http or https URL: anything else stays text.
export type InlineNode =
  | { kind: 'text'; id: string; text: string }
  | { kind: 'code'; id: string; text: string }
  | { kind: 'strong'; id: string; children: InlineNode[] }
  | { kind: 'em'; id: string; text: string }
  | { kind: 'link'; id: string; text: string; href: string }
  | { kind: 'url'; id: string; href: string };

// A heading of the text, two levels down: the page and its cards hold the levels above.
export type HeadingLevel = 3 | 4 | 5 | 6;

// A part of a block shown apart: a table cell, a list item, a line of a paragraph.
export interface InlinePart {
  id: string;
  content: InlineNode[];
}

export interface TableRowNode {
  id: string;
  cells: InlinePart[];
}

// The lines of a paragraph after its first are broken from the one before.
export interface ParagraphLine extends InlinePart {
  breakBefore: boolean;
}

export type MarkdownBlock =
  | { kind: 'code'; id: string; text: string }
  | { kind: 'heading'; id: string; level: HeadingLevel; content: InlineNode[] }
  | { kind: 'table'; id: string; head: TableRowNode | null; rows: TableRowNode[] }
  | { kind: 'list'; id: string; ordered: boolean; items: InlinePart[] }
  | { kind: 'paragraph'; id: string; lines: ParagraphLine[] };

// --- Inline --------------------------------------------------------------------------------------

const INLINE =
  /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\((?:https?:\/\/)[^)\s]+\)|https?:\/\/[^\s)]+)/g;
const LINK = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/;

const isWrapped = (part: string, mark: string, minLength: number): boolean =>
  part.startsWith(mark) && part.endsWith(mark) && part.length > minLength;

const inlineNodeOf = (part: string, id: string): InlineNode => {
  if (isWrapped(part, '`', 1)) {
    return { kind: 'code', id, text: part.slice(1, -1) };
  }
  if (isWrapped(part, '**', 4)) {
    // Bold holds inline text of its own; italic does not.
    return { kind: 'strong', id, children: parseInline(part.slice(2, -2), id) };
  }
  if (isWrapped(part, '*', 2)) {
    return { kind: 'em', id, text: part.slice(1, -1) };
  }
  const link = LINK.exec(part);
  if (link) {
    return { kind: 'link', id, text: link[1] ?? '', href: link[2] ?? '' };
  }
  if (isHttpUrl(part)) {
    return { kind: 'url', id, href: part };
  }
  return { kind: 'text', id, text: part };
};

// The inline parts of a line, each with an id made of its block's and its place.
export const parseInline = (text: string, key: string): InlineNode[] =>
  text
    .split(INLINE)
    .map((part, index) => ({ part, id: `${key}-${index}` }))
    .filter(({ part }) => part !== '')
    .map(({ part, id }) => inlineNodeOf(part, id));

// --- Blocks --------------------------------------------------------------------------------------

// Every line break of JavaScript's, which a pattern's `.` stops at: a line holding one would start a
// block for BLOCK_START and be none for HEADING.
const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;
const FENCE = '```';
const HEADING = /^(#{1,6})\s+(.*)$/;
const LIST_ITEM = /^\s*([-*]|\d+\.)\s+/;
const ORDERED_ITEM = /^\s*\d+\./;
const TABLE_SEPARATOR_CELL = /^:?-{2,}:?$/;
// A line that starts another block ends a paragraph.
const BLOCK_START = /^(#{1,6}\s|```|\||\s*([-*]|\d+\.)\s)/;

// Two levels below the Markdown's own: # is an h3, ###### stays an h6.
const HEADING_OFFSET = 2;
const DEEPEST_HEADING: HeadingLevel = 6;

const headingLevelOf = (hashes: string): HeadingLevel =>
  Math.min(hashes.length + HEADING_OFFSET, DEEPEST_HEADING) as HeadingLevel;

const tableCellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());

const partOf = (text: string, id: string): InlinePart => ({ id, content: parseInline(text, id) });

const rowOf = (cells: readonly string[], id: string): TableRowNode => ({
  id,
  cells: cells.map((cell, cellIndex) => partOf(cell, `${id}c${cellIndex}`)),
});

const isSeparatorRow = (cells: readonly string[]): boolean =>
  cells.every((cell) => TABLE_SEPARATOR_CELL.test(cell) || cell === '');

interface Read {
  block: MarkdownBlock | null;
  // The line after the block.
  next: number;
}

// Each reader takes the lines from the block's first line and answers the block and where the
// next one starts. A fence left open runs to the end of the text.
const readFence = (lines: readonly string[], start: number, id: string): Read => {
  const body: string[] = [];
  let index = start + 1;
  while (index < lines.length && !(lines[index] ?? '').trim().startsWith(FENCE)) {
    body.push(lines[index] ?? '');
    index += 1;
  }
  return { block: { kind: 'code', id, text: body.join('\n') }, next: index + 1 };
};

const readTable = (lines: readonly string[], start: number, id: string): Read => {
  const rows: string[][] = [];
  let index = start;
  while (index < lines.length && (lines[index] ?? '').trim().startsWith('|')) {
    const cells = tableCellsOf(lines[index] ?? '');
    if (!isSeparatorRow(cells)) {
      rows.push(cells);
    }
    index += 1;
  }
  const [head, ...body] = rows;
  return {
    block: {
      kind: 'table',
      id,
      head: head === undefined ? null : rowOf(head, `${id}h`),
      rows: body.map((row, rowIndex) => rowOf(row, `${id}r${rowIndex}`)),
    },
    next: index,
  };
};

// Consecutive items make one list, ordered when its first item is numbered; nesting is flattened.
const readList = (lines: readonly string[], start: number, id: string): Read => {
  const items: string[] = [];
  let index = start;
  while (index < lines.length && LIST_ITEM.test(lines[index] ?? '')) {
    items.push((lines[index] ?? '').replace(LIST_ITEM, ''));
    index += 1;
  }
  return {
    block: {
      kind: 'list',
      id,
      ordered: ORDERED_ITEM.test(lines[start] ?? ''),
      items: items.map((item, itemIndex) => partOf(item, `${id}i${itemIndex}`)),
    },
    next: index,
  };
};

// The lines up to a blank line or the start of another block, kept as lines. Its first line is taken
// whatever it starts with: no other block took it, and a paragraph that read nothing would leave
// parseMarkdown on the same line for ever.
const readParagraph = (lines: readonly string[], start: number, id: string): Read => {
  const paragraph: string[] = [lines[start] ?? ''];
  let index = start + 1;
  while (
    index < lines.length &&
    (lines[index] ?? '').trim() !== '' &&
    !BLOCK_START.test(lines[index] ?? '')
  ) {
    paragraph.push(lines[index] ?? '');
    index += 1;
  }
  return {
    block: {
      kind: 'paragraph',
      id,
      lines: paragraph.map((line, lineIndex) => ({
        ...partOf(line, `${id}p${lineIndex}`),
        breakBefore: lineIndex > 0,
      })),
    },
    next: index,
  };
};

const readBlock = (lines: readonly string[], index: number): Read => {
  const line = lines[index] ?? '';
  const id = `b${index}`;
  if (line.trim().startsWith(FENCE)) {
    return readFence(lines, index, id);
  }
  const heading = HEADING.exec(line);
  if (heading) {
    return {
      block: {
        kind: 'heading',
        id,
        level: headingLevelOf(heading[1] ?? '#'),
        content: parseInline(heading[2] ?? '', id),
      },
      next: index + 1,
    };
  }
  if (line.trim().startsWith('|')) {
    return readTable(lines, index, id);
  }
  if (LIST_ITEM.test(line)) {
    return readList(lines, index, id);
  }
  if (line.trim() === '') {
    return { block: null, next: index + 1 };
  }
  return readParagraph(lines, index, id);
};

// The blocks of a text, in order; blank lines between them are dropped.
export const parseMarkdown = (text: string): MarkdownBlock[] => {
  const lines = text.split(LINE_BREAK);
  const blocks: MarkdownBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const { block, next } = readBlock(lines, index);
    if (block !== null) {
      blocks.push(block);
    }
    index = next;
  }
  return blocks;
};
