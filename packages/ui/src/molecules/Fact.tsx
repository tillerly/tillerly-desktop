import type { ReactNode } from 'react';

interface FactProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

// One figure of a summary line: its label above, the figure, and what qualifies it beside it. No
// card and no large number: a figure is read in a line with the others, not framed on its own.
export const Fact = ({ label, value, hint }: FactProps) => (
  <div className="flex flex-col gap-0.5">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="font-medium tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </dd>
  </div>
);
