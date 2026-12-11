import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import type { CellMark } from './project-row';

// The grid of the projects' rows and of their heads (design/dashboard/03-COMPONENTS.md, DataRows):
// the switch, the repository and its connector of each role side by side once the pane is wide
// enough; below it, each role under the name, its name before it. The columns are fixed, so that
// they line up.
export const PROJECT_ROW_GRID =
  'relative flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-row-border px-2 py-2 hover:bg-muted @2xl:grid @2xl:grid-cols-[2.25rem_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)] @2xl:gap-x-4';

export const PROJECT_HEADS_GRID =
  'hidden px-2 pb-2 text-xs text-text-3 @2xl:grid @2xl:grid-cols-[2.25rem_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)] @2xl:gap-x-4';

// The switch sits above the row's link, which covers the whole row.
export const PROJECT_SWITCH_CELL = 'relative z-10 flex';

export const PROJECT_NAME_CELL =
  'flex min-w-0 flex-1 flex-col after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring';

export const PROJECT_ROLE_CELL =
  'flex min-w-0 basis-full items-center gap-1.5 pl-12 text-sm @2xl:basis-auto @2xl:pl-0';

// The role's name before a cell: seen below the grid, read by a screen reader above it, where the
// heads are for the eye only.
export const PROJECT_ROLE_NAME = 'text-text-3 @2xl:sr-only';

// How each mark of a cell reads: not set in grey; needing the member, its glyph before it.
export const CELL_TONE: Record<CellMark, string> = {
  set: '',
  unset: 'text-text-3',
  needsYou: '',
};

export const CELL_GLYPH: Record<CellMark, GlyphState | null> = {
  set: null,
  unset: null,
  needsYou: 'needs-you',
};
