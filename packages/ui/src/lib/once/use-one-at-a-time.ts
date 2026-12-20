import { useCallback, useRef } from 'react';

// How many frames a press holds the next one off: two drawn frames, by which the request it started
// shows on the screen — a button disabled, a spinner — through its query's own state, which TanStack
// renders a task after the press.
export const HELD_FRAMES = 2;

// One press at a time (a double click, an Enter held): a handler that runs once, then refuses
// another until HELD_FRAMES frames are drawn — by a ref, read and written in the press itself, never
// by a state a render would show too late. Used by the submit of a schema form, BusyButton and the
// confirm of a question.
export const useOneAtATime = <A>(handler: (arg: A) => void): ((arg: A) => void) => {
  const held = useRef(false);
  const guarded = useCallback(
    (arg: A) => {
      if (held.current) return;
      held.current = true;
      releaseAfter(HELD_FRAMES, () => {
        held.current = false;
      });
      handler(arg);
    },
    [handler],
  );
  return guarded;
};

// The release, once `frames` frames are drawn.
const releaseAfter = (frames: number, release: () => void): void => {
  if (frames === 0) {
    release();
    return;
  }
  requestAnimationFrame(() => releaseAfter(frames - 1, release));
};
