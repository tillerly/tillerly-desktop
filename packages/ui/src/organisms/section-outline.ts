import { markdownLanguage } from '@codemirror/lang-markdown';

// The outline of a Markdown text as ranges of it: a section is a heading of the document up to the
// next heading of its level or a higher one, carrying its sub-sections. The text before the first
// heading is no section; a heading inside a list or a quote is no section either: only the
// document's own headings count. Nothing here rewrites the text: a move or an insertion is a change
// of ranges, applied by the editor in one transaction, one undo step.
export interface OutlineSection {
  // 1 to 6.
  level: number;
  // The heading's words, its marks dropped: "## Testing ##" is "Testing".
  title: string;
  // Where its heading's line starts, and where the next heading of its level or higher starts (or
  // the text ends).
  from: number;
  to: number;
  // How many lines it holds, its heading's included.
  lines: number;
}

export interface Outline {
  // The text before the first heading; null when the text starts with one.
  preamble: { from: number; to: number } | null;
  sections: OutlineSection[];
}

// One change of the text, in the positions of the text before it.
export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

// What a move or an insertion does: its changes, applied together; where the section moved or
// inserted starts once they are; whether a line break was added so that it stays a section.
export interface OutlineEdit {
  changes: TextChange[];
  startsAt: number;
  addedLineBreak: boolean;
}

const HEADING = /^(?:ATXHeading|SetextHeading)([1-6])$/;

// A heading's marks: leading #, a closing run of #, the setext underline.
const HEADING_MARKS = /^#+\s*|\s+#+\s*$|\s*#+$/g;

interface Heading {
  level: number;
  title: string;
  from: number;
}

const lineStartOf = (text: string, at: number): number => text.lastIndexOf('\n', at - 1) + 1;

const linesIn = (text: string, from: number, to: number): number =>
  text.slice(from, to).replace(/\n$/, '').split('\n').length;

// The document's own headings, in order: the children of its top node only.
const headingsOf = (text: string): Heading[] => {
  const headings: Heading[] = [];
  const cursor = markdownLanguage.parser.parse(text).topNode.cursor();
  if (!cursor.firstChild()) {
    return headings;
  }
  do {
    const level = HEADING.exec(cursor.name)?.[1];
    if (level !== undefined) {
      const firstLine = text.slice(cursor.from, cursor.to).split('\n')[0];
      headings.push({
        level: Number(level),
        title: firstLine.replace(HEADING_MARKS, '').trim(),
        from: lineStartOf(text, cursor.from),
      });
    }
  } while (cursor.nextSibling());
  return headings;
};

export const outlineOf = (text: string): Outline => {
  const headings = headingsOf(text);
  const sections = headings.map((heading, index): OutlineSection => {
    const next = headings.slice(index + 1).find((other) => other.level <= heading.level);
    const to = next?.from ?? text.length;
    return {
      level: heading.level,
      title: heading.title,
      from: heading.from,
      to,
      lines: linesIn(text, heading.from, to),
    };
  });
  const first = sections.at(0)?.from ?? text.length;
  return { preamble: first > 0 ? { from: 0, to: first } : null, sections };
};

// What names each section whatever stands before it, in the order of the sections: the headings it is
// under and its own, and which of those that read the same it is. A position moves with every change
// above it; this stays the section's when one is inserted above it or it moves among its siblings.
export const sectionNamesOf = (sections: readonly OutlineSection[]): string[] => {
  const seen = new Map<string, number>();
  let under: OutlineSection[] = [];
  return sections.map((section) => {
    under = under.filter((parent) => parent.level < section.level).concat(section);
    const path = JSON.stringify(under.map((heading) => heading.title));
    const nth = seen.get(path) ?? 0;
    seen.set(path, nth + 1);
    return `${nth} ${path}`;
  });
};

// The sections a section is moved among: those of its level under the same parent, side by side.
const siblingBefore = (sections: readonly OutlineSection[], section: OutlineSection) =>
  sections.find((other) => other.level === section.level && other.to === section.from) ?? null;

const siblingAfter = (sections: readonly OutlineSection[], section: OutlineSection) =>
  sections.find((other) => other.level === section.level && other.from === section.to) ?? null;

export const canMoveUp = (outline: Outline, section: OutlineSection): boolean =>
  siblingBefore(outline.sections, section) !== null;

export const canMoveDown = (outline: Outline, section: OutlineSection): boolean =>
  siblingAfter(outline.sections, section) !== null;

// A section moved to a line start outside it, its whole range of text, the rest untouched. A
// section that ends the text with no line break gets one, or its last line would glue to the
// heading after it; a section moved to the end of a text that ends with no line break is put after
// one.
const endsBare = (text: string): boolean => !text.endsWith('\n');

// The end of a text with no final line break: what is put there needs one first.
const isBareEnd = (text: string, at: number): boolean => at === text.length && endsBare(text);

// Where the moved section starts once the changes are applied: its own range gone before it.
const startAfterMove = (section: OutlineSection, at: number, atBareEnd: boolean): number =>
  (at > section.from ? at - (section.to - section.from) : at) + Number(atBareEnd);

const movedTextOf = (moved: string, atBareEnd: boolean): string =>
  (atBareEnd ? '\n' : '') + moved + (endsBare(moved) ? '\n' : '');

export const moveSection = (text: string, section: OutlineSection, at: number): OutlineEdit => {
  if (at > section.from && at < section.to) {
    throw new Error('A section cannot move inside itself');
  }
  const moved = text.slice(section.from, section.to);
  const atBareEnd = isBareEnd(text, at);
  return {
    changes: [
      { from: section.from, to: section.to, insert: '' },
      { from: at, to: at, insert: movedTextOf(moved, atBareEnd) },
    ],
    startsAt: startAfterMove(section, at, atBareEnd),
    addedLineBreak: endsBare(moved) || atBareEnd,
  };
};

// Move up: before the sibling above it. Move down: after the sibling below it.
export const moveSectionUp = (text: string, outline: Outline, section: OutlineSection) => {
  const before = siblingBefore(outline.sections, section);
  return before === null ? null : moveSection(text, section, before.from);
};

export const moveSectionDown = (text: string, outline: Outline, section: OutlineSection) => {
  const after = siblingAfter(outline.sections, section);
  return after === null ? null : moveSection(text, section, after.to);
};

// A new section at a line start — before a section, or at the end — kept apart from its neighbours
// by a blank line, so that it is a heading and the text after it keeps its own.
export const insertSection = (text: string, at: number, heading: string): OutlineEdit => {
  const atBareEnd = at === text.length && text.length > 0 && !text.endsWith('\n');
  const lead = atBareEnd ? '\n\n' : '';
  return {
    changes: [{ from: at, to: at, insert: `${lead}${heading}\n\n` }],
    startsAt: at + lead.length,
    addedLineBreak: atBareEnd,
  };
};

// A text put between two others as paragraphs of its own: a blank line before it unless it starts
// the text or one is there already, and one after it unless it ends the text or one follows — so
// that a heading it starts with is a heading, and the text after it keeps its own. Its own blank
// lines at either end are dropped: the separation is this function's.
const BLANK_LINE = '\n\n';

const leadBefore = (before: string): string => {
  if (before === '' || before.endsWith(BLANK_LINE)) {
    return '';
  }
  return before.endsWith('\n') ? '\n' : BLANK_LINE;
};

const trailAfter = (after: string): string => {
  if (after.startsWith(BLANK_LINE)) {
    return '';
  }
  return after.startsWith('\n') ? '\n' : BLANK_LINE;
};

const OUTER_LINE_BREAKS = /^\n+|\n+$/g;

// Where the text inserted starts and ends once the change is applied.
export interface SeparatedInsertion {
  change: TextChange;
  startsAt: number;
  endsAt: number;
}

export const separatedInsertionOf = (
  text: string,
  from: number,
  to: number,
  inserted: string,
): SeparatedInsertion => {
  const body = inserted.replace(OUTER_LINE_BREAKS, '');
  const after = text.slice(to);
  const lead = leadBefore(text.slice(0, from));
  // The end of the text gets one line break: a text ends with one.
  const trail = after === '' ? '\n' : trailAfter(after);
  const startsAt = from + lead.length;
  return {
    change: { from, to, insert: `${lead}${body}${trail}` },
    startsAt,
    endsAt: startsAt + body.length,
  };
};

// A text dropped on the outline — before a section, or at the end —, as paragraphs of its own.
export const insertTextAt = (text: string, at: number, inserted: string): OutlineEdit => {
  const insertion = separatedInsertionOf(text, at, at, inserted);
  return { changes: [insertion.change], startsAt: insertion.startsAt, addedLineBreak: false };
};

// What a drag from elsewhere carries that the outline reads: its plain text.
export const DROPPED_TEXT = 'text/plain';

// What a drop at a line start does: the section dragged from the outline moved there — nothing when
// it is dropped on itself —, or a text dragged from elsewhere (a block of a library) put there.
export const dropEditOf = (
  text: string,
  dragged: OutlineSection | null,
  at: number,
  dropped: string,
): OutlineEdit | null => {
  if (dragged !== null) {
    return at >= dragged.from && at <= dragged.to ? null : moveSection(text, dragged, at);
  }
  return dropped === '' ? null : insertTextAt(text, at, dropped);
};

// What a key does on a row of the outline (07-PROMPTS.md, Keyboard): ↑ ↓ between rows, ⌥↑ ⌥↓ move
// the section, → unfolds it, ← folds it.
export type OutlineKeyAction = 'previous' | 'next' | 'moveUp' | 'moveDown' | 'unfold' | 'fold';

const OUTLINE_KEYS: Partial<Record<string, readonly [OutlineKeyAction, OutlineKeyAction]>> = {
  // [without ⌥, with ⌥]
  ArrowUp: ['previous', 'moveUp'],
  ArrowDown: ['next', 'moveDown'],
  ArrowRight: ['unfold', 'unfold'],
  ArrowLeft: ['fold', 'fold'],
};

export const outlineKeyActionOf = (key: string, altKey: boolean): OutlineKeyAction | null =>
  OUTLINE_KEYS[key]?.[altKey ? 1 : 0] ?? null;

// Each heading's level indented by 16 px a step, from the second.
export const OUTLINE_INDENT: Record<number, string> = {
  1: 'pl-0',
  2: 'pl-4',
  3: 'pl-8',
  4: 'pl-12',
  5: 'pl-16',
  6: 'pl-20',
};
