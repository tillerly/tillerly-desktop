import { useSyncExternalStore } from 'react';

// Whether the window matches a media query now, read again each time it starts or stops matching:
// a layout that changes its structure with the width, not only its styles (a pane that becomes a
// sheet), reads it here.
export const useMediaQuery = (query: string): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
