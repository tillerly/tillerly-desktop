import { useEffect, useState } from 'react';

// A search typed asks once the typing stops for a moment: the value that waits, and how long.
//
// How long a search waits for the typing to stop before it asks: a tracker or a code host is asked
// once per search, not at every key.
export const SEARCH_DEBOUNCE_MS = 300;

// A value once it stopped changing for a moment: a search typed asks the tracker once, not at every
// key. A timer is outside React, which is what an effect is for.
export const useDebouncedValue = <T>(value: T, delayMs: number): T => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
};
