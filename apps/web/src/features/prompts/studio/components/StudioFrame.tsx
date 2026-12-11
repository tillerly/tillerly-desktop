import type { ReactNode } from 'react';
import { useDefaultLayout } from 'react-resizable-panels';
import { layoutStorage } from '@tillerly/ui/lib/layout/layout-storage';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@tillerly/ui/atoms/resizable';
import { Sheet, SheetContent, SheetTitle } from '@tillerly/ui/atoms/sheet';
import { sideTitleOf, type SidePanel } from '../side-panel';
import type { SidePanelState } from '../use-side-panel';

// The sizes the member gives the Studio's panels, kept in the browser (D143). A new id: the layout
// of the three panels of before is not this one's.
const LAYOUT_ID = 'prompt-studio-document';

// The sheet across a narrow window, up to 24rem. The primitive's own width hangs on its side
// (`data-[side=right]:…`): a width of the same kind is what replaces it.
const SIDE_SHEET = 'gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-sm';

interface SideSheetProps {
  open: boolean;
  // The panel last open: shown while the sheet slides shut too, so that it never slides out empty.
  shown: SidePanel | null;
  sideOf: (panel: SidePanel) => ReactNode;
  onClose: () => void;
}

// On a narrow window (under WIDE_PANES): the panel a sheet over the document from the right, its
// own heading inside, named for a screen reader; Esc, the overlay or its button close it. With no
// trigger of its own, the sheet only ever asks to close.
const SideSheet = ({ open, shown, sideOf, onClose }: SideSheetProps) => {
  if (shown === null) {
    return null;
  }
  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined} className={SIDE_SHEET}>
        <SheetTitle className="sr-only">{sideTitleOf(shown)}</SheetTitle>
        {sideOf(shown)}
      </SheetContent>
    </Sheet>
  );
};

interface StudioFrameProps {
  // The window is at least WIDE_PANES wide.
  wide: boolean;
  // The document, which takes the room.
  children: ReactNode;
  // What a side panel shows: the Block Library or the Version History.
  sideOf: (panel: SidePanel) => ReactNode;
  sidePanel: SidePanelState;
}

// The Studio's frame (07-PROMPTS.md §2): the document, and one panel opened
// on demand — on a wide window on its right, 260 px, at least 240, closed by its button or by dragging
// it shut; on a narrow one a sheet over it. One tree for both: the document — the editor and what it
// holds — is never mounted again when the window crosses WIDE_PANES; the side panel stays collapsed on
// a narrow window, its handle disabled, so that it never opens empty.
export const StudioFrame = ({ wide, children, sideOf, sidePanel }: StudioFrameProps) => {
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: LAYOUT_ID,
    storage: layoutStorage,
  });
  const beside = wide ? sidePanel.open : null;
  return (
    <>
      <ResizablePanelGroup
        id={LAYOUT_ID}
        defaultLayout={defaultLayout}
        onLayoutChanged={onLayoutChanged}
        className="min-h-0 flex-1"
      >
        <ResizablePanel id="editor" minSize="40">
          {children}
        </ResizablePanel>
        <ResizableHandle disabled={beside === null} />
        <ResizablePanel
          id="side"
          panelRef={sidePanel.panel}
          collapsible
          collapsedSize="0"
          defaultSize="260px"
          minSize="240px"
          onResize={sidePanel.onResize}
        >
          {beside === null ? null : sideOf(beside)}
        </ResizablePanel>
      </ResizablePanelGroup>
      <SideSheet
        open={!wide && sidePanel.open !== null}
        shown={sidePanel.last}
        sideOf={sideOf}
        onClose={sidePanel.close}
      />
    </>
  );
};
