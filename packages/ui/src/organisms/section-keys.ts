import type { TransactionSpec } from '@codemirror/state';
import { keymap, type EditorView } from '@codemirror/view';
import { withLineBreaksOf } from '@tillerly/ui/organisms/editor-text';
import {
  moveSectionDown,
  moveSectionUp,
  outlineOf,
  type Outline,
  type OutlineEdit,
  type OutlineSection,
  type TextChange,
} from '@tillerly/ui/organisms/section-outline';

type SectionMove = (text: string, outline: Outline, section: OutlineSection) => OutlineEdit | null;

// A section moved from the document itself (D170): with the cursor on a heading, ⌥↑ and ⌥↓ move its
// section — its sub-sections with it — before the sibling above or after the one below, as the
// outline's rows do, in one transaction and one undo step.
//
// A heading with no sibling that way stays where it is: the key is still its section's, never the
// editor's move of that one line, which would leave the heading's text behind. On any other line
// the keys stay the editor's own (a line moved).
//
// The section whose heading starts at a line's start.
export const sectionStartingAt = (outline: Outline, lineStart: number): OutlineSection | null =>
  outline.sections.find((section) => section.from === lineStart) ?? null;

// What the key does on a line: not the section's (`handled` false: the editor's own move of a line),
// or the section's — its move, or none when it has no sibling that way.
export interface SectionKeyMove {
  handled: boolean;
  edit: OutlineEdit | null;
}

const NOT_A_HEADING: SectionKeyMove = { handled: false, edit: null };

export const sectionMoveOf = (
  text: string,
  lineStart: number,
  move: SectionMove,
): SectionKeyMove => {
  const outline = outlineOf(text);
  const section = sectionStartingAt(outline, lineStart);
  return section === null ? NOT_A_HEADING : { handled: true, edit: move(text, outline, section) };
};

// An outline's edit as the changes of an editor: at the same positions, which are the editor's when
// the outline was read on its document (`editorTextOf`), with the editor's own line breaks.
export const outlineChangesOf = (edit: OutlineEdit, lineBreak: string): TextChange[] =>
  edit.changes.map(({ from, to, insert }) => ({
    from,
    to,
    insert: withLineBreaksOf(insert, lineBreak),
  }));

// The transaction of a section's move, the cursor kept where it was in the heading's line.
export const sectionMoveSpecOf = (
  edit: OutlineEdit,
  cursorInLine: number,
  lineBreak: string,
): TransactionSpec => ({
  changes: outlineChangesOf(edit, lineBreak),
  selection: { anchor: edit.startsAt + cursorInLine },
  scrollIntoView: true,
  userEvent: 'move.section',
});

const moveBy =
  (move: SectionMove) =>
  (view: EditorView): boolean => {
    const { state } = view;
    const head = state.selection.main.head;
    const lineStart = state.doc.lineAt(head).from;
    const { handled, edit } = sectionMoveOf(state.doc.toString(), lineStart, move);
    if (edit !== null) {
      view.dispatch(sectionMoveSpecOf(edit, head - lineStart, state.lineBreak));
    }
    return handled;
  };

export const sectionKeys = keymap.of([
  { key: 'Alt-ArrowUp', run: moveBy(moveSectionUp) },
  { key: 'Alt-ArrowDown', run: moveBy(moveSectionDown) },
]);
