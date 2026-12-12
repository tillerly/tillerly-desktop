import { describe, expect, test } from 'vitest';
import {
  dropEditOf,
  insertSection,
  moveSectionDown,
  moveSectionUp,
  outlineKeyActionOf,
  outlineOf,
  separatedInsertionOf,
  type OutlineEdit,
} from '@tillerly/ui/organisms/section-outline';
import { applyChanges } from '@tillerly/ui/test/editor-texts';

// Blocks as ranges of text: what the outline reads, and what a move or an insertion
// changes — exactly the section's range, nothing else.
//
// The sections of a text (a heading in a list or a quote none, a setext heading one, the preamble),
// a move down carrying its sub-section with the rest unchanged, a move up, the ends, a last section
// given its line break, a drop on itself or inside itself refused, an insertion between sections
// and at a bare end, the outline's keys; a text dropped before a section is a section there,
// nothing else moved; a drop of nothing, or of a section onto itself, changes nothing;
// `separatedInsertionOf`'s five neighbourhoods.

const PROMPT = [
  'Lead line.',
  '',
  '## Scope',
  'Scope text.',
  '',
  '### Detail',
  'Detail text.',
  '',
  '## Testing ##',
  'Run <error>.',
  '',
  '- a list item',
  '  ## not a section',
  '',
  '> ## nor this',
  '',
  'Setext',
  '------',
  'Under it.',
  '',
].join('\n');

const titles = (text: string) => outlineOf(text).sections.map((section) => section.title);

const applied = (text: string, edit: OutlineEdit | null): string => {
  if (edit === null) {
    throw new Error('No edit');
  }
  return applyChanges(text, edit.changes);
};

const sectionTitled = (text: string, title: string) => {
  const section = outlineOf(text).sections.find((candidate) => candidate.title === title);
  if (section === undefined) {
    throw new Error(`No section ${title}`);
  }
  return section;
};

describe('the outline of a Markdown text', () => {
  test('Given a text, when its outline is read, then each heading of the document is a section up to the next of its level or higher, a heading in a list or a quote is none, and the text before the first heading is the preamble', () => {
    const outline = outlineOf(PROMPT);

    expect(titles(PROMPT)).toEqual(['Scope', 'Detail', 'Testing', 'Setext']);
    expect(outline.sections.map((section) => section.level)).toEqual([2, 3, 2, 2]);
    expect(outline.preamble).toEqual({ from: 0, to: PROMPT.indexOf('## Scope') });
    const scope = sectionTitled(PROMPT, 'Scope');
    expect(PROMPT.slice(scope.from, scope.to)).toBe(
      '## Scope\nScope text.\n\n### Detail\nDetail text.\n\n',
    );
    expect(scope.lines).toBe(6);
  });

  test('Given a text that starts with a heading, when its outline is read, then it has no preamble', () => {
    expect(outlineOf('# One\n\ntext\n').preamble).toBeNull();
  });

  test('Given a section with a sub-section, when it is moved down, then its whole range, the sub-section with it, goes after its sibling and the rest is the same text', () => {
    const moved = applied(
      PROMPT,
      moveSectionDown(PROMPT, outlineOf(PROMPT), sectionTitled(PROMPT, 'Scope')),
    );

    expect(titles(moved)).toEqual(['Testing', 'Scope', 'Detail', 'Setext']);
    expect(moved.length).toBe(PROMPT.length);
    const scope = PROMPT.slice(
      sectionTitled(PROMPT, 'Scope').from,
      sectionTitled(PROMPT, 'Scope').to,
    );
    expect(moved.replace(scope, '')).toBe(PROMPT.replace(scope, ''));
  });

  test('Given a section, when it is moved up, then it goes before its sibling, one change undone as one', () => {
    const edit = moveSectionUp(PROMPT, outlineOf(PROMPT), sectionTitled(PROMPT, 'Testing'));

    expect(titles(applied(PROMPT, edit))).toEqual(['Testing', 'Scope', 'Detail', 'Setext']);
    expect(edit?.addedLineBreak).toBe(false);
  });

  test('Given the first section and the last, when they are moved past the ends, then nothing moves', () => {
    const outline = outlineOf(PROMPT);

    expect(moveSectionUp(PROMPT, outline, sectionTitled(PROMPT, 'Scope'))).toBeNull();
    expect(moveSectionDown(PROMPT, outline, sectionTitled(PROMPT, 'Setext'))).toBeNull();
    expect(moveSectionUp(PROMPT, outline, sectionTitled(PROMPT, 'Detail'))).toBeNull();
  });

  test('Given a last section with no final line break, when it is moved up, then it is given one so it stays a section, and the move says so (limit 2)', () => {
    const text = '## A\na\n## B\nb';
    const edit = moveSectionUp(text, outlineOf(text), sectionTitled(text, 'B'));

    expect(applied(text, edit)).toBe('## B\nb\n## A\na\n');
    expect(edit?.addedLineBreak).toBe(true);
  });

  test('Given a place between sections, when a section is inserted, then a heading and a blank line go there; at the end of a text with no final line break, after one', () => {
    const before = insertSection(PROMPT, sectionTitled(PROMPT, 'Testing').from, '## New section');
    expect(titles(applied(PROMPT, before))).toEqual([
      'Scope',
      'Detail',
      'New section',
      'Testing',
      'Setext',
    ]);

    const bare = '## A\na';
    expect(applied(bare, insertSection(bare, bare.length, '## New section'))).toBe(
      '## A\na\n\n## New section\n\n',
    );
  });

  test('Given a text dropped from elsewhere — a block of the library — on the line before a section, when it is applied, then it is a section of its own there, apart from its neighbours by a blank line, and nothing else moves', () => {
    const testing = sectionTitled(PROMPT, 'Testing');
    const dropped = dropEditOf(PROMPT, null, testing.from, '### Checks\n\nRun them.\n');

    const after = applied(PROMPT, dropped);
    expect(titles(after)).toEqual(['Scope', 'Detail', 'Checks', 'Testing', 'Setext']);
    expect(after).toBe(
      PROMPT.slice(0, testing.from) + '### Checks\n\nRun them.\n\n' + PROMPT.slice(testing.from),
    );
    expect(dropped?.startsAt).toBe(testing.from);
  });

  test('Given a drop, when it carries nothing the outline reads, or a section onto itself, then nothing changes; a section dropped elsewhere moves there', () => {
    const scope = sectionTitled(PROMPT, 'Scope');
    const testing = sectionTitled(PROMPT, 'Testing');

    expect(dropEditOf(PROMPT, null, testing.from, '')).toBeNull();
    expect(dropEditOf(PROMPT, scope, scope.to, 'ignored')).toBeNull();
    expect(titles(applied(PROMPT, dropEditOf(PROMPT, scope, PROMPT.length, '')))).toEqual([
      'Testing',
      'Setext',
      'Scope',
      'Detail',
    ]);
  });

  test('Given a text put between two others, when it is inserted mid-line, at a line start, after a blank line or at the end, then exactly one blank line separates it from each neighbour', () => {
    const at = (text: string, position: number, inserted: string) => {
      const insertion = separatedInsertionOf(text, position, position, inserted);
      return applyChanges(text, [insertion.change]);
    };

    expect(at('Before after.', 7, 'Block.')).toBe('Before \n\nBlock.\n\nafter.');
    expect(at('One.\nTwo.', 5, 'Block.')).toBe('One.\n\nBlock.\n\nTwo.');
    expect(at('One.\n\nTwo.', 6, '\n\nBlock.\n\n')).toBe('One.\n\nBlock.\n\nTwo.');
    expect(at('One.', 4, 'Block.')).toBe('One.\n\nBlock.\n');
    expect(at('', 0, 'Block.')).toBe('Block.\n');
  });

  test('Given the outline’s keys, when they are pressed, then ↑ ↓ move between rows, ⌥↑ ⌥↓ move the section, → ← unfold and fold, and any other does nothing', () => {
    expect(outlineKeyActionOf('ArrowUp', false)).toBe('previous');
    expect(outlineKeyActionOf('ArrowDown', true)).toBe('moveDown');
    expect(outlineKeyActionOf('ArrowRight', false)).toBe('unfold');
    expect(outlineKeyActionOf('ArrowLeft', true)).toBe('fold');
    expect(outlineKeyActionOf('Enter', false)).toBeNull();
  });
});
