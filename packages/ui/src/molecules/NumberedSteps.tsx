import type { ReactNode } from 'react';
import { stepNumberOf } from '@tillerly/ui/lib/format/format';

// Steps in their order, each numbered 01, 02… in Geist Mono beside it, as the design writes them
// (D142): what happens once a ticket starts, how a Runner is paired.
export const NumberedSteps = ({ steps }: { steps: readonly ReactNode[] }) => (
  <ol className="flex flex-col gap-2 text-sm">
    {steps.map((step, index) => (
      // The steps are fixed: their place is who they are.
      <li key={index} className="flex gap-3">
        <span aria-hidden className="pt-0.5 font-mono text-2xs text-text-3">
          {stepNumberOf(index)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">{step}</div>
      </li>
    ))}
  </ol>
);
