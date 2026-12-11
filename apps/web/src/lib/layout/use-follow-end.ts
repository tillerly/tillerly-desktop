import { useEffect, useRef } from 'react';

// Keeps a scrolling box at its end while `follow` is on: every time its content changes, it is
// scrolled to the bottom. An effect, because the scroll position is the DOM's, not React's.
export const useFollowEnd = <T extends HTMLElement>({
  follow,
  content,
}: {
  follow: boolean;
  content: unknown;
}) => {
  const box = useRef<T>(null);
  useEffect(() => {
    if (follow && box.current) {
      box.current.scrollTop = box.current.scrollHeight;
    }
    // `content` is what makes the box grow: each new value scrolls again.
  }, [follow, content]);
  return box;
};
