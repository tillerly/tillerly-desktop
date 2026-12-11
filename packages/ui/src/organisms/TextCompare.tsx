import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { cn } from '@tillerly/ui/lib/utils';
import { MOUNT_COMPARE, type CompareLayout, type CompareWords } from './text-compare';

interface TextCompareProps {
  // The first text, and the second: the left and the right side, or the removed and the added lines.
  first: string;
  second: string;
  layout: CompareLayout;
  // What each side is given beyond the comparison: read when the comparison is made.
  extensions: readonly Extension[];
  words: CompareWords;
  // The view the next and the previous change run on, once mounted; null once gone.
  onView: (view: EditorView | null) => void;
  className?: string;
}

// Two texts compared with @codemirror/merge (design/dashboard/07-PROMPTS.md, Components), read-only:
// made again when a text or the layout changes, never written to.
export const TextCompare = ({
  first,
  second,
  layout,
  extensions,
  words,
  onView,
  className,
}: TextCompareProps) => {
  const parent = useRef<HTMLDivElement>(null);
  // What the comparison is made with beyond its texts and layout: the latest, read when it is made.
  const latest = useRef({ extensions, words, onView });
  useEffect(() => {
    latest.current = { extensions, words, onView };
  });
  useEffect(() => {
    const { current } = latest;
    const host = parent.current;
    if (host === null) {
      return undefined;
    }
    const mounted = MOUNT_COMPARE[layout]({
      parent: host,
      first,
      second,
      extensions: current.extensions,
      words: current.words,
    });
    current.onView(mounted.view);
    return () => {
      current.onView(null);
      mounted.destroy();
    };
  }, [first, second, layout]);
  return <div ref={parent} className={cn('h-full min-h-0 overflow-auto', className)} />;
};
