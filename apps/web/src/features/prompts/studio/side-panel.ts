import type { PanelImperativeHandle, PanelSize } from 'react-resizable-panels';
import { i18n } from '@/lib/i18n/i18n';
import { layoutStorage } from '@tillerly/ui/lib/layout/layout-storage';
import type { PromptsKey } from '../library';

// The Studio's side panel (07-PROMPTS.md §2): one panel beside the
// document, opened on demand — the Block Library by Add blocks, the Version History by History —, one
// at a time, so that the document keeps its reading width. Which one is open is the member's
// preference of the view, kept in the browser as the panes' sizes are (D143).
const SIDE_PANELS = ['blocks', 'history'] as const;
// The Studio's side panel (D170): the panel kept in the browser, the one open as the Studio opens
// and once its frame changes, a panel's title, its button's toggle, and a drag shut.
export type SidePanel = (typeof SIDE_PANELS)[number];

export const SIDE_PANEL_KEY = 'prompt-studio-side';

// What is kept for a panel closed: anything that is no panel's name reads as closed.
const CLOSED = 'closed';

export const sidePanelOf = (kept: string | null): SidePanel | null =>
  SIDE_PANELS.find((panel) => panel === kept) ?? null;

export const readSidePanel = (): SidePanel | null =>
  sidePanelOf(layoutStorage.getItem(SIDE_PANEL_KEY));

// The panel open as the Studio opens: the one kept, beside the document on a wide window; none on a
// narrow one, where a panel is a sheet over the document and opens only when asked.
export const firstSidePanelOf = (wide: boolean): SidePanel | null =>
  wide ? readSidePanel() : null;

// A panel's name, the sheet's title for a screen reader on a narrow window: the panel's own heading.
const SIDE_TITLE: Record<SidePanel, PromptsKey> = {
  blocks: 'studio.blocks',
  history: 'studio.versions',
};

export const sideTitleOf = (panel: SidePanel): string => i18n.t(`prompts:${SIDE_TITLE[panel]}`);

export const keepSidePanel = (panel: SidePanel | null): void => {
  layoutStorage.setItem(SIDE_PANEL_KEY, panel ?? CLOSED);
};

// What the Studio's frame is: the window's width (from WIDE_PANES or not), and what the document shows
// (the URL's search: the mode, a version read, a comparison).
export interface FrameFacts {
  wide: boolean;
  shown: string;
}

// The panel open once the frame changed. Across WIDE_PANES, the one the window opens on: the kept one
// beside the document, none over it — a sheet never opens by itself, and the editor is never left
// behind one mid-typing. On a narrow window, what the document shows changed by the sheet (a version
// read, a comparison from the history) closes it, so that it is seen.
export const openAfterOf = (
  open: SidePanel | null,
  before: FrameFacts,
  now: FrameFacts,
): SidePanel | null => {
  if (before.wide !== now.wide) {
    return firstSidePanelOf(now.wide);
  }
  return !now.wide && before.shown !== now.shown ? null : open;
};

// A panel's button: it closes the panel it opened, and replaces the other one.
export const toggledSideOf = (open: SidePanel | null, asked: SidePanel): SidePanel | null =>
  open === asked ? null : asked;

// The resizable panel follows what is open.
export const syncSidePanel = (panel: PanelImperativeHandle | null, open: boolean): void => {
  if (panel === null) {
    return;
  }
  if (open) {
    panel.expand();
  } else {
    panel.collapse();
  }
};

// Dragged shut by its handle: closed, as by its button. Its first size, on mount, is no drag.
export const draggedShut = (size: PanelSize, previous: PanelSize | undefined): boolean =>
  previous !== undefined && previous.inPixels > 0 && size.inPixels === 0;
