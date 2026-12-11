// The grid of the projects' rows and of their heads (design/dashboard/03-COMPONENTS.md, DataRows):
// the project, its schedule, its triage now and its menu, side by side once the pane is wide enough,
// wrapped under one another below it. Each row is a grid of its own: the columns are fixed, so that
// they line up — the schedule's holds five choices.
export const PROJECT_ROW_GRID =
  'flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-row-border px-2 py-2 @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_16rem_minmax(0,11rem)_2rem]';

// Below the grid, the project takes the row's width, its schedule and its triage now under it, the
// menu at the end.
export const PROJECT_NAME_CELL = 'flex min-w-0 basis-full flex-col @2xl:basis-auto';
export const PROJECT_MENU_CELL = 'ml-auto flex justify-end @2xl:ml-0';

// The heads above the rows: only once they sit side by side.
export const PROJECT_HEADS_GRID =
  'hidden px-2 pb-2 text-xs text-text-3 @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_16rem_minmax(0,11rem)_2rem] @2xl:gap-x-4';
