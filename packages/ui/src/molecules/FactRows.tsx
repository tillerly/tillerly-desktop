import type { ReactNode } from 'react';
import { cn } from '@tillerly/ui/lib/utils';

// Facts as rows (the design's FactList): each label on the left and its value on the right, a
// hairline between two, a value in mono when `mono`, cut short unless it `wraps`.
export interface FactRow {
  // Already in the reader's words: the design system has none of its own.
  label: string;
  value: ReactNode;
  // A key, a commit, a figure: read in Geist Mono (D142).
  mono?: boolean;
  // A sentence, which wraps under its label's line rather than being cut short.
  wraps?: boolean;
}

// Facts as rows of a list, each its label on the left and its value on the right, a hairline between
// two (design/dashboard/03-COMPONENTS.md, FactList). Not FactList, the summary line of a page.
export const FactRows = ({ facts }: { facts: readonly FactRow[] }) => (
  <dl className="flex flex-col text-sm">
    {facts.map((fact) => (
      <div
        key={fact.label}
        className="flex items-baseline justify-between gap-4 border-b border-row-border py-2 last:border-b-0"
      >
        <dt className="shrink-0 text-text-3">{fact.label}</dt>
        <dd
          className={cn(
            'min-w-0 text-right',
            fact.wraps ? 'break-words' : 'truncate',
            fact.mono && 'font-mono text-xs',
          )}
        >
          {fact.value}
        </dd>
      </div>
    ))}
  </dl>
);
