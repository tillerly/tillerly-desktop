import type { KeyboardEvent } from 'react';

// The history's rows, as the keyboard moves between them (07-PROMPTS.md, Version History: ↑ and ↓
// move, ↵ opens — a row is a button, marked so by HistoryRow).
const HISTORY_ROW = 'data-history-row';

const ROW_STEP: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

// ↑ or ↓ on a row: the focus to the row above or below, none past the first or the last.
export const moveRowFocus = (event: KeyboardEvent<HTMLElement>): void => {
  const step = ROW_STEP[event.key];
  if (step === undefined) {
    return;
  }
  const rows = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(`[${HISTORY_ROW}]`));
  const target = rows.findIndex((row) => row === document.activeElement) + step;
  if (target < 0 || target >= rows.length) {
    return;
  }
  event.preventDefault();
  rows[target].focus();
};
