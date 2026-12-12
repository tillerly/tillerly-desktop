import {
  Chunk,
  goToNextChunk,
  goToPreviousChunk,
  MergeView,
  unifiedMergeView,
} from '@codemirror/merge';
import { EditorState, type Extension, type Text } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { CODE_EDITOR_THEME } from './code-editor-theme';

// Two texts compared by @codemirror/merge (design/dashboard/07-PROMPTS.md, Compare):
// side by side, or in one column, both read-only — neither view ever writes a text it is given.
//
// Side by side: the first text on the left, the second on the right. Unified: the second text, the
// first's lines that differ shown removed inside it.
export const COMPARE_LAYOUTS = ['sideBySide', 'unified'] as const;
export type CompareLayout = (typeof COMPARE_LAYOUTS)[number];

// An unchanged run longer than this is folded, this many of its lines kept around each change.
const COLLAPSE_UNCHANGED = { margin: 3, minSize: 6 };

// The words a comparison shows inside CodeMirror: its own phrase, "$" replaced by the count.
export interface CompareWords {
  // What the first text is, and the second, for a screen reader.
  first: string;
  second: string;
  // The line of a folded run: "$ unchanged lines".
  unchangedLines: string;
}

// What a comparison is made of, once mounted.
export interface CompareSetup {
  parent: HTMLElement;
  first: string;
  second: string;
  // What each side is given beyond the comparison: a language, its marks, line numbers…
  extensions: readonly Extension[];
  words: CompareWords;
}

// A comparison mounted: the view the next and previous change run on, and how it ends.
export interface MountedCompare {
  view: EditorView;
  destroy: () => void;
}

// The theme's tokens on the comparison (§3 of 01-PRINCIPLES.md): an added line on diff-added, weight
// 500; a removed one in the third text colour, struck through; a folded run on muted.
const COMPARE_LOOK = EditorView.theme({
  '&.cm-merge-b .cm-changedLine, .cm-inlineChangedLine': {
    backgroundColor: 'var(--diff-added)',
    fontWeight: '500',
  },
  '&.cm-merge-a .cm-changedLine, .cm-deletedChunk': {
    backgroundColor: 'transparent',
    color: 'var(--text-3)',
    textDecoration: 'line-through',
  },
  '&.cm-merge-b .cm-changedText, .cm-insertedLine': {
    backgroundColor: 'var(--diff-added)',
    textDecoration: 'none',
  },
  '&.cm-merge-a .cm-changedText, .cm-deletedChunk .cm-deletedText, .cm-deletedLine': {
    backgroundColor: 'transparent',
    color: 'var(--text-3)',
  },
  '.cm-collapsedLines': {
    backgroundColor: 'var(--muted)',
    backgroundImage: 'none',
    color: 'var(--text-3)',
  },
  '&.cm-merge-b .cm-changedLineGutter': { backgroundColor: 'var(--success)' },
  '&.cm-merge-a .cm-changedLineGutter, .cm-deletedLineGutter': {
    backgroundColor: 'var(--text-3)',
  },
});

// F7 and ⇧F7: the next and the previous change (07-PROMPTS.md, Keyboard).
const CHANGE_KEYS = keymap.of([
  { key: 'F7', run: goToNextChunk },
  { key: 'Shift-F7', run: goToPreviousChunk },
]);

const sideOf = (setup: CompareSetup, label: string): Extension[] =>
  [
    CODE_EDITOR_THEME,
    COMPARE_LOOK,
    CHANGE_KEYS,
    EditorState.readOnly.of(true),
    EditorView.editable.of(false),
    EditorState.phrases.of({ '$ unchanged lines': setup.words.unchangedLines }),
    EditorView.contentAttributes.of({ 'aria-label': label }),
  ].concat(setup.extensions);

const sideBySide = (setup: CompareSetup): MountedCompare => {
  const merge = new MergeView({
    a: { doc: setup.first, extensions: sideOf(setup, setup.words.first) },
    b: { doc: setup.second, extensions: sideOf(setup, setup.words.second) },
    parent: setup.parent,
    gutter: true,
    collapseUnchanged: COLLAPSE_UNCHANGED,
  });
  return { view: merge.b, destroy: () => merge.destroy() };
};

const unified = (setup: CompareSetup): MountedCompare => {
  const view = new EditorView({
    state: EditorState.create({
      doc: setup.second,
      extensions: sideOf(setup, setup.words.second).concat(
        unifiedMergeView({
          original: setup.first,
          mergeControls: false,
          collapseUnchanged: COLLAPSE_UNCHANGED,
        }),
      ),
    }),
    parent: setup.parent,
  });
  return { view, destroy: () => view.destroy() };
};

export const MOUNT_COMPARE: Record<CompareLayout, (setup: CompareSetup) => MountedCompare> = {
  sideBySide,
  unified,
};

// A text as CodeMirror splits it into lines: \n, \r\n or \r.
const docOf = (text: string): Text => EditorState.create({ doc: text }).doc;

// How many changes the comparison shows: the chunks the merge views draw.
export const changeCountOf = (first: string, second: string): number =>
  Chunk.build(docOf(first), docOf(second)).length;

// The next or the previous change, from where the view's selection is.
export const goToChange = (view: EditorView, forward: boolean): void => {
  (forward ? goToNextChunk : goToPreviousChunk)(view);
  view.focus();
};
