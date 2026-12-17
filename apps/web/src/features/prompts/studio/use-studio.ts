import { redo, undo } from '@codemirror/commands';
import { openSearchPanel } from '@codemirror/search';
import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useLeaveGuard } from '@/lib/form/use-leave-guard';
import { i18n } from '@/lib/i18n/i18n';
import type { OutlineEdit } from '@tillerly/ui/organisms/section-outline';
import { COMPARE_PARAM, MODE_PARAM, VERSION_PARAM } from '@/lib/pages/paths/prompts';
import { useReadBlocks } from '../queries';
import {
  draftExtensionsOf,
  DRAWN,
  drawnOf,
  EDITABLE,
  editableOf,
  LINE_BREAK,
  lineBreakOf,
  type EditorHandlers,
} from '@tillerly/ui/organisms/editor-extensions';
import { blockInsertionOf, type InsertPlace } from '@tillerly/ui/organisms/block-insertion';
import type { CursorPosition } from '@tillerly/ui/organisms/editor-text';
import { outlineChangesOf } from '@tillerly/ui/organisms/section-keys';
import { placeholderSpecOf, type KnownPlaceholders } from './placeholders';
import { slashBlockSource, slashFormatSource } from './slash';
import {
  LEAVE_ASKS,
  lineBreakAddedOf,
  MODE_LAYOUT,
  modeOf,
  modeOfKey,
  START_POSITION,
  withParam,
  type StudioMode,
} from './studio';
import {
  compareOf,
  offeredSidesOf,
  readingOf,
  studioViewOf,
  withCompareOf,
  withSideOf,
  type ComparePair,
  type HistorySide,
  type StudioView,
} from './history/history';
import { useDraftAutosave, type DraftAutosave } from './use-draft-autosave';
import type {
  ActorPromptsView,
  PromptDraftView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';

// What the toolbar, the outline and the placeholders do to the editor's text: each one change, one
// undo step, the focus given back to the text.
export interface StudioCommands {
  undo: () => void;
  redo: () => void;
  search: () => void;
  insertPlaceholder: (name: string) => void;
  applyOutline: (edit: OutlineEdit, title: string) => void;
  openAt: (from: number) => void;
  // A block of the library put into the draft; the focus stays in the panel, for the next. The
  // line the cursor is on after it, or null when there is no editor to take it.
  insertBlock: (text: string, place: InsertPlace) => number | null;
}

export interface StudioState {
  mode: StudioMode;
  chooseMode: (mode: StudioMode) => void;
  // What the history offers, in its order; what the URL opens read-only (?version=), or compares
  // (?compare=); and what the editor panel therefore shows.
  sides: HistorySide[];
  reading: HistorySide | null;
  compare: ComparePair | null;
  view: StudioView;
  // A side chosen in the history: read-only, or the draft for the draft.
  openSide: (side: HistorySide) => void;
  openCompare: (pair: ComparePair) => void;
  // Back to the draft: the text read, or the comparison, closed.
  closeVersion: () => void;
  // A version restored: its text is the draft now, loaded in the editor, which is shown again.
  afterRestore: () => Promise<void>;
  // The draft can be typed in: not an archived prompt's.
  editable: boolean;
  known: KnownPlaceholders;
  text: string;
  cursor: CursorPosition;
  autosave: DraftAutosave;
  extensions: Extension[];
  onView: (view: EditorView | null) => void;
  commands: StudioCommands;
  savingVersion: boolean;
  setSavingVersion: (open: boolean) => void;
  // After a conflict: the member's text copied, or the saved draft loaded in the editor.
  copyText: () => void;
  loadSaved: () => void;
  leave: ReturnType<typeof useLeaveGuard>;
}

// What the editor's extensions call: read once when it mounts, so each reads the Studio's latest.
interface LatestHandlers {
  change: (text: string) => void;
  saveNow: () => Promise<boolean>;
  openSaveVersion: () => void;
  // The actor's blocks, for the slash menu.
  readBlocks: () => Promise<readonly PromptBlockView[]>;
}

const commandsOf = (
  view: EditorView | null,
  chooseMode: (mode: StudioMode) => void,
): StudioCommands => {
  const run = (command: (target: EditorView) => void) => () => {
    if (view !== null) {
      command(view);
      view.focus();
    }
  };
  return {
    undo: run((target) => undo(target)),
    redo: run((target) => redo(target)),
    search: run((target) => openSearchPanel(target)),
    insertPlaceholder: (name) =>
      run((target) => target.dispatch(target.state.replaceSelection(`{{${name}}}`)))(),
    applyOutline: (edit, title) => {
      if (view === null) {
        return;
      }
      view.dispatch({
        changes: outlineChangesOf(edit, view.state.lineBreak),
        userEvent: 'move.section',
      });
      if (edit.addedLineBreak) {
        toast(lineBreakAddedOf(title));
      }
    },
    openAt: (from) => {
      chooseMode('markdown');
      run((target) => target.dispatch({ selection: { anchor: from }, scrollIntoView: true }))();
    },
    insertBlock: (text, place) => {
      if (view === null) {
        return null;
      }
      view.dispatch(blockInsertionOf(view.state, text, place));
      return view.state.doc.lineAt(view.state.selection.main.head).number;
    },
  };
};

const NOTHING = () => undefined;

// A version read: nothing to edit; its outline's Edit in Markdown shows it in Markdown.
export const readingCommandsOf = (chooseMode: (mode: StudioMode) => void): StudioCommands => ({
  undo: NOTHING,
  redo: NOTHING,
  search: NOTHING,
  insertPlaceholder: NOTHING,
  applyOutline: NOTHING,
  openAt: () => chooseMode('markdown'),
  insertBlock: () => null,
});

// The Prompt Studio's state (07-PROMPTS.md §2): the mode and the version of the URL, the editor's
// text — the only source, never fed back from the server —, its autosave, and the commands on it.
export const useStudio = (
  prompt: PromptView,
  part: ActorPromptsView,
  reread: () => Promise<{ data?: PromptView }>,
): StudioState => {
  const [params, setParams] = useSearchParams();
  const editable = !prompt.archived;
  const known: KnownPlaceholders = { actors: [part.actorType], names: part.placeholders };
  const autosave = useDraftAutosave(prompt.id, prompt.draft, editable);
  const [view, setView] = useState<EditorView | null>(null);
  const [text, setText] = useState(prompt.draft.text);
  const [cursor, setCursor] = useState(START_POSITION);
  const [savingVersion, setSavingVersion] = useState(false);
  const mode = modeOf(params.get(MODE_PARAM));
  const chooseMode = (next: StudioMode) => setParams(withParam(params, MODE_PARAM, next));
  const readBlocks = useReadBlocks(part.actorType);

  const latest = useRef<LatestHandlers>({
    change: autosave.change,
    saveNow: autosave.saveNow,
    openSaveVersion: () => setSavingVersion(editable),
    readBlocks,
  });
  useEffect(() => {
    latest.current = {
      change: autosave.change,
      saveNow: autosave.saveNow,
      openSaveVersion: () => setSavingVersion(editable),
      readBlocks,
    };
  });
  const { asDocument } = MODE_LAYOUT[mode];
  const [extensions] = useState(() =>
    draftExtensionsOf(prompt.draft.text, placeholderSpecOf(known), { editable, asDocument }, {
      onText: (next) => {
        setText(next);
        latest.current.change(next);
      },
      onCursor: setCursor,
      onSaveNow: () => void latest.current.saveNow(),
      onSaveVersion: () => latest.current.openSaveVersion(),
      completions: [slashFormatSource, slashBlockSource(() => latest.current.readBlocks())],
    } satisfies EditorHandlers),
  );

  // The mode draws the text as a document or as its source (CodeMirror is outside React).
  useEffect(() => {
    view?.dispatch({ effects: DRAWN.reconfigure(drawnOf(asDocument)) });
  }, [view, asDocument]);

  // A conflict pauses typing until the member chooses (CodeMirror is outside React).
  const typing = editable && autosave.state !== 'conflict';
  useEffect(() => {
    view?.dispatch({ effects: EDITABLE.reconfigure(editableOf(typing)) });
  }, [view, typing]);

  // ⌥1 to ⌥5 choose the mode, wherever the focus is.
  const chooseLatest = useRef(chooseMode);
  useEffect(() => {
    chooseLatest.current = chooseMode;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const mode = modeOfKey(event);
      if (mode !== null) {
        event.preventDefault();
        chooseLatest.current(mode);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const leave = useLeaveGuard(editable && LEAVE_ASKS[autosave.state]);
  const load = (draft: PromptDraftView) => {
    autosave.reload(draft);
    // Its line breaks first: the text is split by those the editor has when it is given.
    view?.dispatch({ effects: LINE_BREAK.reconfigure(lineBreakOf(draft.text)) });
    view?.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: draft.text } });
  };
  const loadSaved = () => reread().then((fresh) => fresh.data && load(fresh.data.draft));
  const sides = offeredSidesOf(prompt, part);
  const reading = readingOf(params.get(VERSION_PARAM), sides);
  const compare = compareOf(params.get(COMPARE_PARAM), sides);
  const showDraft = () => setParams(withCompareOf(params, null));

  return {
    mode,
    chooseMode,
    sides,
    reading,
    compare,
    view: studioViewOf(reading, compare),
    openSide: (side) => setParams(withSideOf(params, side)),
    openCompare: (pair) => setParams(withCompareOf(params, pair)),
    closeVersion: showDraft,
    afterRestore: () => loadSaved().then(showDraft),
    editable,
    known,
    text,
    cursor,
    autosave,
    extensions,
    onView: setView,
    commands: commandsOf(view, chooseMode),
    savingVersion,
    setSavingVersion,
    copyText: () =>
      void navigator.clipboard
        .writeText(text)
        .then(() => toast(i18n.t('prompts:studio.conflict.copied'))),
    loadSaved: () => void loadSaved(),
    leave,
  };
};
