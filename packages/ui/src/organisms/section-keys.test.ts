import { history, undo } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView, runScopeHandlers } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { moveSectionDown, moveSectionUp, outlineOf } from '@tillerly/ui/organisms/section-outline';
import { applyChanges } from '@tillerly/ui/test/editor-texts';
import { sectionKeys, sectionMoveOf, sectionStartingAt } from './section-keys';

// ⌥↑ and ⌥↓ on a heading of a Markdown editor: the section a line starts, moved before or after its
// sibling in one undo step with the cursor kept in its heading; a heading with no sibling that way,
// or a line that heads no section, moving nothing — only a paragraph's key left to the editor.

const TEXT = 'Lead.\n\n## One\n\nFirst.\n\n## Two\n\nSecond.\n';
const MOVED_UP = 'Lead.\n\n## Two\n\nSecond.\n## One\n\nFirst.\n\n';
const ONE = TEXT.indexOf('## One');
const TWO = TEXT.indexOf('## Two');

const views: EditorView[] = [];

// An editor on the text with the section keys, its cursor at a position.
const open = (cursor: number, lineBreak = '\n'): EditorView => {
  const view = new EditorView({
    state: EditorState.create({
      doc: TEXT.replaceAll('\n', lineBreak),
      selection: { anchor: cursor },
      extensions: [history(), sectionKeys, EditorState.lineSeparator.of(lineBreak)],
    }),
    parent: document.body,
  });
  views.push(view);
  return view;
};

// ⌥↑ or ⌥↓ pressed in the editor: whether the section keys took it.
const press = (view: EditorView, key: 'ArrowUp' | 'ArrowDown'): boolean =>
  runScopeHandlers(view, new KeyboardEvent('keydown', { key, altKey: true }), 'editor');

afterEach(() => {
  for (const view of views.splice(0)) {
    view.destroy();
  }
});

describe('a section moved from the document', () => {
  it('Given a line that starts a section, then it is the section found; a line inside one finds none', () => {
    const outline = outlineOf(TEXT);

    expect(sectionStartingAt(outline, TWO)?.title).toBe('Two');
    expect(sectionStartingAt(outline, TEXT.indexOf('First.'))).toBeNull();
  });

  it('Given the cursor on a heading, when its section moves up, then it comes before its sibling, the rest untouched', () => {
    const { handled, edit } = sectionMoveOf(TEXT, TWO, moveSectionUp);

    expect(handled).toBe(true);
    expect(applyChanges(TEXT, edit?.changes ?? [])).toBe(MOVED_UP);
    expect(edit?.startsAt).toBe(ONE);
  });

  it('Given a heading with no sibling that way, then the key is still its section’s and moves nothing: never the editor’s move of the heading’s line alone', () => {
    expect(sectionMoveOf(TEXT, ONE, moveSectionUp)).toEqual({ handled: true, edit: null });
    expect(sectionMoveOf(TEXT, TWO, moveSectionDown)).toEqual({ handled: true, edit: null });
  });

  it('Given a line that heads no section, then the key is not the section’s: it stays the editor’s', () => {
    expect(sectionMoveOf(TEXT, 0, moveSectionDown)).toEqual({ handled: false, edit: null });
  });

  it('Given ⌥↑ with the cursor inside a heading, then its section moves in one undo step and the cursor keeps its place in the heading', () => {
    const inHeading = '## T'.length;
    const view = open(TWO + inHeading);

    expect(press(view, 'ArrowUp')).toBe(true);

    expect(view.state.sliceDoc()).toBe(MOVED_UP);
    expect(view.state.selection.main.head).toBe(ONE + inHeading);
    undo(view);
    expect(view.state.sliceDoc()).toBe(TEXT);
  });

  it('Given a text with Windows line breaks, when ⌥↑ moves a section, then its lines stay lines and every line break is kept', () => {
    const view = open(TWO, '\r\n');

    press(view, 'ArrowUp');

    expect(view.state.sliceDoc()).toBe(MOVED_UP.replaceAll('\n', '\r\n'));
    expect(view.state.doc.lines).toBe(MOVED_UP.split('\n').length);
  });

  it('Given ⌥↑ on the first section, or ⌥↓ in a paragraph, then nothing moves — and only the paragraph’s key is left to the editor', () => {
    const onFirst = open(ONE);
    expect(press(onFirst, 'ArrowUp')).toBe(true);
    expect(onFirst.state.sliceDoc()).toBe(TEXT);

    const inParagraph = open(TEXT.indexOf('First.'));
    expect(press(inParagraph, 'ArrowDown')).toBe(false);
    expect(inParagraph.state.sliceDoc()).toBe(TEXT);
  });
});
