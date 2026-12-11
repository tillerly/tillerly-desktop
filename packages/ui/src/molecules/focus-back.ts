import type { RefObject } from 'react';

// A dialog or a menu that closes gives the focus back to the control named — the button that opened
// it, the menu it came from —, not to wherever Radix would put it: written once, for every dialog of
// both applications (the review of D178 found it written eight times).
export const focusBackTo =
  (target: RefObject<HTMLElement | null>) =>
  (event: Event): void => {
    event.preventDefault();
    target.current?.focus();
  };
