import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '@tillerly/ui/lib/utils';
import type { HistoryPoint } from './history';

// A row's point on the history's line (D170, the timeline): the draft's dashed, the version that runs
// filled in the green of what is live, any other version a ring, Tillerly's own a quiet square.
const pointLook = cva('relative z-10 mt-2.5 size-2.5 shrink-0 border bg-background', {
  variants: {
    point: {
      draft: 'rounded-full border-dashed border-text-3',
      active: 'rounded-full border-success bg-success',
      version: 'rounded-full border-text-3',
      locked: 'rounded-xs border-border bg-muted',
    } satisfies Record<HistoryPoint, string>,
  },
});

interface HistoryRowProps {
  title: string;
  // Its second line: a description, a state, a revision.
  line: string;
  // Its point on the history's line.
  point: HistoryPoint;
  // Beside the title: the Active mark, the draft's glyph, a lock.
  mark: ReactNode;
  // In mono, on a line of its own under the second: a version's day.
  meta?: string;
  // What the editor panel shows now.
  shown: boolean;
  onOpen: () => void;
  // Its ⋯, beside it; none for the draft.
  menu?: ReactNode;
}

// One row of the Version History (07-PROMPTS.md, Version History): its point on the line that joins
// the rows, a button that opens what it is, moved to by ↑ and ↓, and its menu.
export const HistoryRow = ({
  title,
  line,
  point,
  mark,
  meta,
  shown,
  onOpen,
  menu,
}: HistoryRowProps) => (
  <li className="relative flex items-start gap-1 pr-2 pl-4 before:absolute before:inset-y-0 before:left-5.25 before:w-px before:bg-border first:before:top-3 last:before:bottom-auto last:before:h-3">
    <span aria-hidden className={pointLook({ point })} />
    {/* data-history-row: what ↑ and ↓ move between (HISTORY_ROW, history-keys.ts). */}
    <button
      type="button"
      data-history-row=""
      aria-current={shown}
      onClick={onOpen}
      className={cn(
        'flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
        shown && 'bg-selected',
      )}
    >
      {/* The title wraps to two lines: "Default instructions it started from" is wider than the panel. */}
      <span className="flex w-full items-start gap-1.5 text-sm font-medium">
        <span data-history-title="" className="line-clamp-2 min-w-0 break-words">
          {title}
        </span>
        {mark}
      </span>
      <span className="w-full truncate text-xs text-text-3">{line}</span>
      <span className="font-mono text-2xs text-text-3 empty:hidden">{meta}</span>
    </button>
    {menu}
  </li>
);
