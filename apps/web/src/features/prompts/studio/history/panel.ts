import type { KeyboardEvent } from 'react';

// Esc closes a comparison and a text read, back to the draft (07-PROMPTS.md, Keyboard) — unless the
// editor used it first (its search panel).
export const closeOnEscape = (event: KeyboardEvent<HTMLElement>, close: () => void): void => {
  if (event.key === 'Escape' && !event.defaultPrevented) {
    close();
  }
};
