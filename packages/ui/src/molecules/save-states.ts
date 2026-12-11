import type { GlyphState } from './StatusGlyph';

// The states of a text saved by itself as it is typed (design/dashboard/07-PROMPTS.md, The draft and
// its states): saved; changed and not saved yet; being saved; refused or unreachable; changed
// elsewhere since it was read.
export type SaveStateKind = 'saved' | 'unsaved' | 'saving' | 'failed' | 'conflict';

// Each state's glyph (01-PRINCIPLES.md §3): the green check, the hollow ring, the arc, the red square.
export const SAVE_STATE_GLYPH: Record<SaveStateKind, GlyphState> = {
  saved: 'done',
  unsaved: 'waiting',
  saving: 'running',
  failed: 'failed',
  conflict: 'failed',
};

// Only what the person must act on is announced: a save that failed, a conflict.
export const SAVE_STATE_ANNOUNCED: Record<SaveStateKind, 'polite' | 'off'> = {
  saved: 'off',
  unsaved: 'off',
  saving: 'off',
  failed: 'polite',
  conflict: 'polite',
};
