import { isolateHistory } from '@codemirror/commands';
import type { EditorState, TransactionSpec } from '@codemirror/state';
import {
  DROPPED_TEXT,
  outlineOf,
  separatedInsertionOf,
} from '@tillerly/ui/organisms/section-outline';
import { editorTextOf, withLineBreaksOf } from '@tillerly/ui/organisms/editor-text';

// A text put into a Markdown editor as paragraphs of its own — a block of text, at the selection,
// where it is dropped, or after a section of the outline — and what a drag of one carries.
// Domain-free: the text is whatever the application gives (D178).
//
// The section chosen in an outline — the row last focused —, by its place and its title: a later
// edit that moves it, or changes its title, leaves none chosen.
export interface ChosenSection {
  index: number;
  title: string;
}

// Where a block goes: in place of the editor's selection, where it is dropped in the editor, or after
// the section chosen in an outline — the end of the text when none is.
export type InsertPlace =
  | { kind: 'selection' }
  | { kind: 'at'; position: number }
  | { kind: 'after'; section: ChosenSection | null };

interface TextRange {
  from: number;
  to: number;
}

// The end of the section chosen — its sub-sections included —, or of the text.
const sectionEndOf = (doc: string, section: ChosenSection | null): number => {
  if (section === null) {
    return doc.length;
  }
  const found = outlineOf(doc).sections.at(section.index);
  return found?.title === section.title ? found.to : doc.length;
};

export const insertRangeOf = (doc: string, selection: TextRange, place: InsertPlace): TextRange => {
  switch (place.kind) {
    case 'selection':
      return selection;
    case 'at':
      return { from: place.position, to: place.position };
    case 'after': {
      const end = sectionEndOf(doc, place.section);
      return { from: end, to: end };
    }
  }
};

// A block put into the draft as paragraphs of its own (a blank line around it, so that a heading it
// starts with stays a heading and the text after it keeps its own), in one transaction — one undo
// step —, the cursor after it. Its positions are the editor's, which count one for any line break, and
// its line breaks the text's own.
export const blockInsertionOf = (
  state: EditorState,
  blockText: string,
  place: InsertPlace,
): TransactionSpec => {
  const doc = state.doc.toString();
  const main = state.selection.main;
  const range = insertRangeOf(doc, { from: main.from, to: main.to }, place);
  const insertion = separatedInsertionOf(doc, range.from, range.to, editorTextOf(blockText));
  return {
    changes: {
      from: range.from,
      to: range.to,
      insert: withLineBreaksOf(insertion.change.insert, state.lineBreak),
    },
    selection: { anchor: insertion.endsAt },
    scrollIntoView: true,
    userEvent: 'input.paste',
    annotations: isolateHistory.of('full'),
  };
};

// What a block's drag carries: its text, as plain text for the outline and anything else that takes
// text, and under a type of its own, which the editor's drop reads.
export const BLOCK_DRAG_TYPE = 'application/x-text-block';

export const startBlockDrag = (transfer: DataTransfer, text: string): void => {
  transfer.effectAllowed = 'copy';
  transfer.setData(BLOCK_DRAG_TYPE, text);
  transfer.setData(DROPPED_TEXT, text);
};
