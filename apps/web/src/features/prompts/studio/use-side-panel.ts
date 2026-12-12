import { useLayoutEffect, useState, type RefObject } from 'react';
import { usePanelRef, type PanelImperativeHandle, type PanelSize } from 'react-resizable-panels';
import {
  draggedShut,
  firstSidePanelOf,
  keepSidePanel,
  openAfterOf,
  syncSidePanel,
  toggledSideOf,
  type FrameFacts,
  type SidePanel,
} from './side-panel';

// The Studio's side panel as its frame reads it: the panel open, the last one, the resizable
// panel's handle, and its button's and its drag's ways to open and shut it.
export interface SidePanelState {
  // The panel open, beside the document or over it; none when it is closed.
  open: SidePanel | null;
  // The panel last open: what a sheet shows while it slides shut.
  last: SidePanel | null;
  panel: RefObject<PanelImperativeHandle | null>;
  toggle: (asked: SidePanel) => void;
  close: () => void;
  onResize: (size: PanelSize, id: string | number | undefined, previous?: PanelSize) => void;
}

// The Studio's side panel: which one is open, remembered in the browser, following the frame — the
// window's width, what the document shows (`openAfterOf`) —, and the resizable panel kept in step:
// expanded only beside the document, on a wide window.
export const useSidePanel = (frame: FrameFacts): SidePanelState => {
  const [open, setOpen] = useState(() => firstSidePanelOf(frame.wide));
  const [last, setLast] = useState(open);
  const [seen, setSeen] = useState(frame);
  // The frame changed: what is open follows it, in the same render (React's state adjusted to a prop).
  if (seen.wide !== frame.wide || seen.shown !== frame.shown) {
    setSeen(frame);
    setOpen(openAfterOf(open, seen, frame));
  }
  if (open !== null && open !== last) {
    setLast(open);
  }
  const panel = usePanelRef();
  const show = (next: SidePanel | null) => {
    setOpen(next);
    keepSidePanel(next);
  };
  // The resizable panel is outside React: it is opened and collapsed by its own handle — before the
  // paint, so that a layout kept open never shows an empty panel for a frame.
  useLayoutEffect(() => {
    syncSidePanel(panel.current, frame.wide && open !== null);
  }, [open, panel, frame.wide]);
  return {
    open,
    last,
    panel,
    toggle: (asked) => show(toggledSideOf(open, asked)),
    close: () => show(null),
    // Only a drag beside the document closes it: the collapse on a narrow window is no member's.
    onResize: (size, _id, previous) => {
      if (frame.wide && draggedShut(size, previous)) {
        show(null);
      }
    },
  };
};
