import {
  autocompletion,
  completionKeymap,
  type Completion,
  type CompletionSource,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdownLanguage } from '@codemirror/lang-markdown';
import { LanguageSupport } from '@codemirror/language';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { blockDropExtension } from './block-drop';
import { CODE_COMPLETION_CLASS } from './code-editor-theme';
import { CRLF, holdsCrlf, type CursorPosition } from './editor-text';
import { markdownLive } from './markdown-live';
import {
  PLACEHOLDER_COMPLETION,
  placeholderExtension,
  placeholderSource,
  type PlaceholderSpec,
} from './placeholder-marks';
import { sectionKeys } from './section-keys';

// What CodeMirror is given in a Markdown editor of placeholders — a draft typed in, a version read,
// two texts compared, a short text of a form —, domain-free (D178): the placeholders are
// the application's PlaceholderSpec, and what the keys and a change do are its handlers. Markdown's
// highlighting — `markdownLanguage` alone, not `markdown()`, which brings HTML's and JavaScript's
// (+73 KB) —, line numbers, wrapping, the active line, search and replace, undo and redo, the
// placeholders marked and offered after `{{`. Nothing here writes the text: it is its owner's.

// Markdown, as Lezer parses it; the outline reads the same parser (section-outline.ts).
const MARKDOWN = new LanguageSupport(markdownLanguage);

// The line break a text is joined with: the one it came with. By default CodeMirror
// splits on \r\n, \r and \n and joins with \n, so a Windows text would come back changed.
const lineBreakOf = (text: string): Extension =>
  holdsCrlf(text) ? EditorState.lineSeparator.of(CRLF) : [];

// Whether the text can be typed in, reconfigured while the editor lives (a draft paused, a text only
// read).
export const EDITABLE = new Compartment();

export const editableOf = (editable: boolean): Extension => [
  EditorState.readOnly.of(!editable),
  EditorView.editable.of(editable),
];

// How the text is drawn: as a document (D170: the live preview, no line numbers), or as its source
// (line numbers, the active line's gutter). One editor, reconfigured: the text and its history are the
// same in both.
export const DRAWN = new Compartment();

export const drawnOf = (asDocument: boolean): Extension =>
  asDocument ? markdownLive : [lineNumbers(), highlightActiveLineGutter()];

const cursorOf = (state: EditorState): CursorPosition => {
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  return { line: line.number, column: head - line.from + 1 };
};

// The text and every extension a read of it needs, however it is drawn.
const textOf = (text: string, spec: PlaceholderSpec): Extension[] => [
  lineBreakOf(text),
  MARKDOWN,
  EditorView.lineWrapping,
  placeholderExtension(spec),
];

// A text read as its source: one only read, the round trip's test.
const readingOf = (text: string, spec: PlaceholderSpec): Extension[] =>
  textOf(text, spec).concat(lineNumbers());

// What the editor's owner does when the text or the cursor moves, and on its two keys: ⌘S (save now)
// and ⇧⌘S (save as a version).
export interface EditorHandlers {
  onText: (text: string) => void;
  onCursor: (position: CursorPosition) => void;
  onSaveNow: () => void;
  onSaveVersion: () => void;
  // What the editor offers beyond the placeholders: the owner's own completions.
  completions: readonly CompletionSource[];
}

const saveKeysOf = (handlers: EditorHandlers): Extension =>
  keymap.of([
    {
      key: 'Mod-s',
      preventDefault: true,
      run: () => {
        handlers.onSaveNow();
        return true;
      },
    },
    {
      key: 'Shift-Mod-s',
      preventDefault: true,
      run: () => {
        handlers.onSaveVersion();
        return true;
      },
    },
  ]);

const listenerOf = (handlers: EditorHandlers): Extension =>
  EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      handlers.onText(update.state.sliceDoc());
    }
    if (update.docChanged || update.selectionSet) {
      handlers.onCursor(cursorOf(update.state));
    }
  });

// The class of a completion's option, by its type: a placeholder's label is code.
const COMPLETION_CLASS: Partial<Record<string, string>> = {
  [PLACEHOLDER_COMPLETION]: CODE_COMPLETION_CLASS,
};

const completionClassOf = (completion: Completion): string =>
  COMPLETION_CLASS[completion.type ?? ''] ?? '';

// The completions drawn as the dashboard's menus (code-editor-theme.ts): no icon, the placeholders'
// labels in mono.
const completionsWith = (override: readonly CompletionSource[]): Extension =>
  autocompletion({ override, icons: false, optionClass: completionClassOf });

// What the editor completes: a placeholder after `{{`, then what its owner adds (the slash menu).
const completionsOf = (
  spec: PlaceholderSpec,
  more: readonly CompletionSource[],
): CompletionSource[] => {
  const placeholders: CompletionSource[] = [placeholderSource(spec)];
  return placeholders.concat(more);
};

// How the draft's editor starts: whether it is typed in, and whether it is drawn as a document.
export interface DraftEditorStart {
  editable: boolean;
  asDocument: boolean;
}

// The draft's editor: everything, its text read back with its own line breaks (`sliceDoc`).
export const draftExtensionsOf = (
  text: string,
  spec: PlaceholderSpec,
  start: DraftEditorStart,
  handlers: EditorHandlers,
): Extension[] =>
  textOf(text, spec).concat(
    DRAWN.of(drawnOf(start.asDocument)),
    EDITABLE.of(editableOf(start.editable)),
    history(),
    drawSelection(),
    dropCursor(),
    blockDropExtension,
    highlightActiveLine(),
    highlightSelectionMatches(),
    search({ top: true }),
    completionsWith(completionsOf(spec, handlers.completions)),
    sectionKeys,
    saveKeysOf(handlers),
    keymap.of(completionKeymap.concat(searchKeymap, historyKeymap, defaultKeymap, [indentWithTab])),
    listenerOf(handlers),
  );

// A version's, or an archived prompt's: read, searched, never typed in.
export const readOnlyExtensionsOf = (text: string, spec: PlaceholderSpec): Extension[] =>
  readingOf(text, spec).concat(editableOf(false), search({ top: true }), keymap.of(searchKeymap));

// A block's placeholders — marked and offered after `{{` — are those of the actors checked in its
// form, which change while it is open: a compartment, reconfigured by `placeholdersEffectOf`.
const BLOCK_PLACEHOLDERS = new Compartment();

const blockPlaceholdersExtensionOf = (spec: PlaceholderSpec): Extension => [
  placeholderExtension(spec),
  completionsWith([placeholderSource(spec)]),
];

// CodeMirror's own effect of a compartment reconfigured.
export const placeholdersEffectOf = (spec: PlaceholderSpec) =>
  BLOCK_PLACEHOLDERS.reconfigure(blockPlaceholdersExtensionOf(spec));

// A short text of a form (a prompt block's, D169): Markdown as a draft's, its placeholders
// reconfigured by `placeholdersEffectOf` while it is open, undo and redo; no search, no save keys — the
// form saves it. Each change handed to `onText`.
export const blockExtensionsOf = (
  text: string,
  spec: PlaceholderSpec,
  onText: (text: string) => void,
): Extension[] => [
  lineBreakOf(text),
  MARKDOWN,
  lineNumbers(),
  EditorView.lineWrapping,
  BLOCK_PLACEHOLDERS.of(blockPlaceholdersExtensionOf(spec)),
  history(),
  drawSelection(),
  dropCursor(),
  highlightActiveLine(),
  keymap.of(completionKeymap.concat(historyKeymap, defaultKeymap, [indentWithTab])),
  EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      onText(update.state.sliceDoc());
    }
  }),
];

// Each side of a comparison: Markdown, line numbers, wrapping, the placeholders marked. No line
// separator of its own: two texts whose line breaks differ compare by their lines, not their breaks.
export const compareExtensionsOf = (spec: PlaceholderSpec): Extension[] => [
  MARKDOWN,
  lineNumbers(),
  EditorView.lineWrapping,
  placeholderExtension(spec),
];

// The text an editor opened on a text gives back, untouched: what the round-trip test holds.
export const openedTextOf = (text: string, spec: PlaceholderSpec): string =>
  EditorState.create({ doc: text, extensions: readingOf(text, spec) }).sliceDoc();
