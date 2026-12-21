import { useEffect, useRef, type RefObject } from 'react';
import { swapFocusTargetOf } from './swap-focus';

// The keyboard's place across a swap (D230): once `swapped` changes, the focus moves into the element
// the ref is on — to the first control of what replaced the control, or back to the control
// (SwapButton). The first render moves it nowhere. SwapFocus swaps two trees with it; a card edited
// in place puts the ref on itself.
export const useSwapFocus = <E extends HTMLElement>(swapped: boolean): RefObject<E | null> => {
  const box = useRef<E>(null);
  const before = useRef(swapped);
  useEffect(() => {
    if (before.current === swapped || box.current === null) return;
    before.current = swapped;
    swapFocusTargetOf(box.current, swapped)?.focus();
  }, [swapped]);
  return box;
};
