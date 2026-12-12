import type { ReactNode } from 'react';
import { cn } from '@tillerly/ui/lib/utils';
import { StatusGlyph, type GlyphState } from './StatusGlyph';

// A row of a list in the sidebar: a state's glyph beside its title, and a second line under the
// title, in the words of a row or in mono.
//
// The type of the second line: the words of a row, or a key and figures in mono.
export type LinesFont = 'sans' | 'mono';

const META_FONT: Record<LinesFont, string> = {
  sans: '',
  mono: 'font-mono',
};

interface GlyphLinesProps {
  glyph: GlyphState;
  title: ReactNode;
  meta: ReactNode;
  font?: LinesFont;
}

// A state's glyph beside two lines, on the middle of the first: a row of a list in the sidebar, whose
// button centres what it holds on the whole row (design/dashboard/01-PRINCIPLES.md §3). The second
// line starts under the title, past the glyph and its gap (9 px and 8 px).
export const GlyphLines = ({ glyph, title, meta, font = 'sans' }: GlyphLinesProps) => (
  <span className="flex min-w-0 flex-1 flex-col">
    <span className="flex min-w-0 items-center gap-2">
      <StatusGlyph state={glyph} />
      <span className="truncate">{title}</span>
    </span>
    <span className={cn('truncate pl-4.25 text-2xs text-text-3', META_FONT[font])}>{meta}</span>
  </span>
);
