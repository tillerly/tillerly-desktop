import type { ReactNode } from 'react';
import { useDefaultLayout } from 'react-resizable-panels';
import { layoutStorage } from '@tillerly/ui/lib/layout/layout-storage';
import { cn } from '@tillerly/ui/lib/utils';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@tillerly/ui/atoms/resizable';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@tillerly/ui/atoms/sheet';

// A screen's main pane and its detail pane (D138): side by side and resizable on a wide window, the
// detail a sheet under it, in the proportions of facts or of a document to read.
//
// From this width the detail pane sits beside the main one; under it, it is a sheet.
export const WIDE_PANES = '(min-width: 1100px)';

// How much of the screen the detail pane takes: its size beside the main pane before the person
// drags it (a percentage; theirs is kept, D143), the most it may take, and the sheet's width under
// WIDE_PANES.
export interface DetailProportions {
  defaultSize: string;
  maxSize: string;
  sheetClassName: string;
}

// A detail of facts and actions beside a list: most screens. Its sheet keeps the primitive's width
// (24rem): the `sm:max-w-md` it was given never applied, the primitive's width hanging on its side.
export const FACTS_DETAIL: DetailProportions = {
  defaultSize: '32',
  maxSize: '50',
  sheetClassName: '',
};

// A detail that is a document to read (a prompt): wide enough for its lines. The sheet's width is of
// the primitive's kind (`data-[side=right]:…`), which is what replaces it.
export const READING_DETAIL: DetailProportions = {
  defaultSize: '45',
  maxSize: '60',
  sheetClassName: 'data-[side=right]:sm:max-w-2xl',
};

interface WidePanesProps {
  // Whose sizes these are: the sizes the person gave the two panes of a screen are kept in the
  // browser under it (D143).
  id: string;
  main: ReactNode;
  detail: ReactNode;
  // What the detail pane is, for a screen reader.
  label: string;
  proportions: DetailProportions;
}

// The main pane and the detail pane side by side, the line between them dragged to resize them.
const WidePanes = ({ id, main, detail, label, proportions }: WidePanesProps) => {
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id, storage: layoutStorage });
  return (
    <ResizablePanelGroup
      id={id}
      defaultLayout={defaultLayout}
      onLayoutChanged={onLayoutChanged}
      className="min-h-0 flex-1"
    >
      <ResizablePanel id="main" minSize="40">
        {main}
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel
        id="detail"
        defaultSize={proportions.defaultSize}
        minSize="22"
        maxSize={proportions.maxSize}
      >
        <aside aria-label={label} className="h-full">
          {detail}
        </aside>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
};

interface NarrowPanesProps extends Omit<WidePanesProps, 'id'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// The main pane alone, the detail pane a sheet opened from the screen.
const NarrowPanes = ({
  main,
  detail,
  label,
  proportions,
  open,
  onOpenChange,
}: NarrowPanesProps) => (
  <div className="flex min-h-0 flex-1 flex-col">
    {main}
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        aria-describedby={undefined}
        className={cn('w-full gap-0', proportions.sheetClassName)}
      >
        <SheetHeader className="border-b">
          <SheetTitle>{label}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1">{detail}</div>
      </SheetContent>
    </Sheet>
  </div>
);

interface DetailPanesProps extends Omit<WidePanesProps, 'proportions'> {
  // FACTS_DETAIL unless the detail is a document to read.
  proportions?: DetailProportions;
  // The window is at least WIDE_PANES wide.
  wide: boolean;
  // Whether the sheet is open, under WIDE_PANES.
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// A screen's main pane and its detail pane, as wide as the window allows (D138, design/dashboard/
// 01-PRINCIPLES.md §1): a Builder ticket's, Work's.
export const DetailPanes = ({
  id,
  wide,
  main,
  detail,
  label,
  open,
  onOpenChange,
  proportions = FACTS_DETAIL,
}: DetailPanesProps) => {
  if (!wide) {
    return (
      <NarrowPanes
        main={main}
        detail={detail}
        label={label}
        proportions={proportions}
        open={open}
        onOpenChange={onOpenChange}
      />
    );
  }
  return <WidePanes id={id} main={main} detail={detail} label={label} proportions={proportions} />;
};
