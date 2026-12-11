import { SAVE_STATE_ANNOUNCED, SAVE_STATE_GLYPH, type SaveStateKind } from './save-states';
import { StatusGlyph } from './StatusGlyph';

interface SaveStateProps {
  state: SaveStateKind;
  // The state in words, the feature's: "Draft saved", "Saving…".
  label: string;
  // More of it, on hover: when it was saved.
  detail?: string;
}

// A text's save state as a glyph and a word (design/dashboard/07-PROMPTS.md, Components), announced
// only when it fails or conflicts.
export const SaveState = ({ state, label, detail }: SaveStateProps) => (
  <span
    role="status"
    aria-live={SAVE_STATE_ANNOUNCED[state]}
    title={detail}
    data-save-state={state}
    className="inline-flex items-center gap-1.5 text-sm text-text-2"
  >
    <StatusGlyph state={SAVE_STATE_GLYPH[state]} />
    {label}
  </span>
);
