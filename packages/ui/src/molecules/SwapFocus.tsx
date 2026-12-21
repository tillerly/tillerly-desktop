import type { ReactNode } from 'react';
import { useSwapFocus } from '@tillerly/ui/lib/focus/use-swap-focus';

interface SwapFocusProps {
  // Whether the control was swapped for what replaces it.
  swapped: boolean;
  // The control, holding the SwapButton that swaps it: Replace, Edit.
  control: ReactNode;
  // What replaces it: a form, most often.
  replacement: ReactNode;
}

// A control that replaces itself — Replace for a credential's form, Edit for a draft's — keeping the
// keyboard's place (D230, useSwapFocus): the focus moves to the first field of what replaced it, and
// back to its button when it returns.
export const SwapFocus = ({ swapped, control, replacement }: SwapFocusProps) => {
  const box = useSwapFocus<HTMLDivElement>(swapped);
  const shown: Record<`${boolean}`, ReactNode> = { true: replacement, false: control };
  return (
    <div ref={box} className="contents">
      {shown[`${swapped}`]}
    </div>
  );
};
