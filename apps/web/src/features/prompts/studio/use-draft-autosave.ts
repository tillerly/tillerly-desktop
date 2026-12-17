import { useEffect, useRef, useState } from 'react';
import type { SaveStateKind } from '@tillerly/ui/molecules/save-states';
import { useSaveDraft } from '../queries';
import { DRAFT_AUTOSAVE_MS, draftFailureOf, fitsTheBound } from './studio';
import type { PromptDraftView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The draft as the server has it: its text and the instant PUT /draft expects back. The instant is
// the API's, to the millisecond, never a clock of the browser's: a draft's instant is its
// version's.
interface ServerDraft {
  text: string;
  updatedAt: string;
}

// The Studio's autosave of a draft, as the editor drives it: its save state, a change typed, a
// save now, and the draft loaded again after a conflict.
export interface DraftAutosave {
  state: SaveStateKind;
  // When the draft was last saved (ISO), for the state's tooltip.
  savedAt: string;
  // The text typed: saved DRAFT_AUTOSAVE_MS after the last change.
  change: (text: string) => void;
  // Saved now, the timer skipped (⌘S, Save version): true once the server has the text typed.
  saveNow: () => Promise<boolean>;
  // The draft read again after a conflict: the text the editor now shows, and its instant.
  reload: (draft: PromptDraftView) => void;
}

// The Studio's autosave (07-PROMPTS.md, The draft and its states): unsaved → saving → saved, or not
// saved, or in conflict — a 409 DRAFT_CHANGED is never overwritten: no save is sent until the member
// loads the saved draft. Saves run one after the other, each with the instant the previous answered.
// A text over the API's bound is kept, not sent. Off for an archived prompt.
export const useDraftAutosave = (
  promptId: string,
  draft: PromptDraftView,
  enabled: boolean,
): DraftAutosave => {
  const save = useSaveDraft();
  const [state, setState] = useState<SaveStateKind>('saved');
  const [savedAt, setSavedAt] = useState(draft.updatedAt);
  const server = useRef<ServerDraft>({ text: draft.text, updatedAt: draft.updatedAt });
  const typed = useRef(draft.text);
  // The text a save is sending now: what the server will hold, though it holds another still.
  const sending = useRef<string | null>(null);
  const paused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));

  const stopTimer = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  // The timer is the one thing outside React: it ends with the Studio.
  useEffect(() => stopTimer, []);

  const saved = (text: string, updatedAt: string): boolean => {
    server.current = { text, updatedAt };
    setSavedAt(updatedAt);
    const caughtUp = typed.current === text;
    setState(caughtUp ? 'saved' : 'unsaved');
    return caughtUp;
  };

  const refused = (error: unknown): boolean => {
    const failure = draftFailureOf(error);
    paused.current = failure === 'conflict';
    setState(failure);
    return false;
  };

  const send = async (): Promise<boolean> => {
    const text = typed.current;
    if (paused.current) {
      return false;
    }
    // Nothing to send: the server has this text, whatever became of the save before.
    if (text === server.current.text) {
      setState('saved');
      return true;
    }
    if (!fitsTheBound(text)) {
      return false;
    }
    setState('saving');
    sending.current = text;
    return save
      .mutateAsync({
        id: promptId,
        body: { text, expectedUpdatedAt: server.current.updatedAt },
      })
      .finally(() => {
        sending.current = null;
      })
      .then((answer) => saved(text, answer.updatedAt), refused);
  };

  // The state of a text just typed: while a save is on its way, going back to what the server holds is a
  // change too, since the save is about to replace it.
  const stateOf = (text: string): SaveStateKind => {
    const settled: SaveStateKind = sending.current === null ? 'saved' : 'saving';
    return text === (sending.current ?? server.current.text) ? settled : 'unsaved';
  };

  const saveNow = (): Promise<boolean> => {
    stopTimer();
    queue.current = queue.current.then(send);
    return queue.current;
  };

  const change = (text: string) => {
    typed.current = text;
    stopTimer();
    if (!enabled || paused.current) {
      return;
    }
    setState(stateOf(text));
    timer.current = setTimeout(() => void saveNow(), DRAFT_AUTOSAVE_MS);
  };

  const reload = (next: PromptDraftView) => {
    stopTimer();
    paused.current = false;
    typed.current = next.text;
    saved(next.text, next.updatedAt);
  };

  return { state, savedAt, change, saveNow, reload };
};
