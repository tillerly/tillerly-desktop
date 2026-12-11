import { CheckIcon } from 'lucide-react';
import type { ReactElement } from 'react';

// The six states a glyph tells apart (D139, design/dashboard/01-PRINCIPLES.md §3): a feature maps
// its own states onto these, in a table of its own.
export type GlyphState = 'needs-you' | 'running' | 'waiting' | 'failed' | 'done' | 'unset';

// Each state's shape, 9 px: a solid dot is the person's turn; a green arc turning on a pale green
// ring, a session at work; a hollow ring, someone else's turn; a red square, a problem (D139); a
// green check, done (D148); a dashed ring, nothing set. The arc stops turning under
// prefers-reduced-motion. The check is the one drawn as an icon: its size is kept against a parent
// that sizes every icon it holds (the sidebar's buttons make each one 16 px), or it spills out of
// its 9 px and sits off its line.
const GLYPH: Record<GlyphState, () => ReactElement> = {
  'needs-you': () => <span className="block size-2.25 rounded-full bg-foreground" />,
  running: () => (
    <span className="block size-2.25 rounded-full border-2 border-success-soft border-t-success motion-safe:animate-spin" />
  ),
  waiting: () => <span className="block size-2.25 rounded-full border border-text-3" />,
  failed: () => <span className="block size-2.25 bg-destructive-mark" />,
  done: () => <CheckIcon className="size-2.25! text-success" strokeWidth={3} />,
  unset: () => <span className="block size-2.25 rounded-full border border-dashed border-text-3" />,
};

// A state as a shape, always beside the words that say it: the shape is never the only signal, so
// it is hidden from assistive technology.
export const StatusGlyph = ({ state }: { state: GlyphState }) => {
  const Shape = GLYPH[state];
  return (
    <span aria-hidden="true" data-glyph={state} className="inline-flex size-2.25 shrink-0">
      <Shape />
    </span>
  );
};
