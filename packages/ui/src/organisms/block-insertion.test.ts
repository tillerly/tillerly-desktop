import { EditorSelection, EditorState, type ChangeSpec } from '@codemirror/state';
import { describe, expect, test } from 'vitest';
import { blockInsertionOf, insertRangeOf, type InsertPlace } from './block-insertion';

// A text put into a Markdown editor as paragraphs of its own, wherever the application says, with no
// word of a prompt (D178): what the package promises any editor that inserts a block.

const BLOCK = '### Checking\n\n- Run the checks.';

const stateOf = (text: string, anchor = 0, head = anchor, lineBreak = '\n'): EditorState =>
  EditorState.create({
    doc: text,
    selection: EditorSelection.single(anchor, head),
    extensions: lineBreak === '\n' ? [] : EditorState.lineSeparator.of(lineBreak),
  });

const inserted = (state: EditorState, place: InsertPlace): string => {
  const spec = blockInsertionOf(state, BLOCK, place);
  return state
    .update({ changes: spec.changes as ChangeSpec, selection: spec.selection })
    .state.sliceDoc();
};

describe('blockInsertionOf', () => {
  test('Given a selection, when a block is inserted, then it replaces it, a blank line on each side', () => {
    expect(inserted(stateOf('Keep. Replace me. Keep.', 6, 17), { kind: 'selection' })).toBe(
      `Keep. \n\n${BLOCK}\n\n Keep.`,
    );
  });

  test('Given a place where it is dropped, when a block is inserted, then it goes there, not at the cursor', () => {
    expect(inserted(stateOf('First.\nSecond.', 0), { kind: 'at', position: 7 })).toBe(
      `First.\n\n${BLOCK}\n\nSecond.`,
    );
  });

  test('Given an insertion, then it is one undo step of its own, made as a paste', () => {
    const spec = blockInsertionOf(stateOf('Text.'), BLOCK, { kind: 'selection' });

    expect(spec.userEvent).toBe('input.paste');
    expect(spec.annotations).toBeDefined();
  });

  test('Given Windows line breaks, when a block is inserted, then it is joined with them', () => {
    const text = inserted(stateOf('A.\r\nB.', 2, 2, '\r\n'), { kind: 'selection' });

    expect(text).toContain('### Checking\r\n\r\n- Run the checks.');
  });
});

describe('insertRangeOf', () => {
  const DOC = '## One\nText.\n\n## Two\nMore.\n';

  test('Given a section chosen by its index and title, then the range is the end of that section', () => {
    const range = insertRangeOf(
      DOC,
      { from: 0, to: 0 },
      {
        kind: 'after',
        section: { index: 0, title: 'One' },
      },
    );

    expect(range.from).toBe(DOC.indexOf('## Two'));
  });

  test('Given a section since renamed, or none, then the range is the end of the text', () => {
    const renamed = { kind: 'after', section: { index: 0, title: 'Gone' } } as const;
    const none = { kind: 'after', section: null } as const;

    expect(insertRangeOf(DOC, { from: 0, to: 0 }, renamed).from).toBe(DOC.length);
    expect(insertRangeOf(DOC, { from: 0, to: 0 }, none).from).toBe(DOC.length);
  });
});
