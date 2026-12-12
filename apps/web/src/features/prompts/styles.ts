// The looks the Library repeats: its sections' headings, its rows and their lines, the Default
// prompt's text.
//
// A part of a pane: Runs now, Your Custom prompts, Versions…
export const SECTION_HEADING = 'text-sm font-medium';

// A row of the main pane's lists: a prompt, the Default prompt.
export const LIBRARY_ROW =
  'flex flex-col gap-1 rounded-md border-b border-row-border px-2 py-2 last:border-b-0 hover:bg-secondary';

// The line of a row: its link, its marks, its menu.
export const ROW_LINE = 'flex items-center gap-2';

// The link of a row, which chooses it: its name and its line under it.
export const ROW_LINK = 'flex min-w-0 flex-1 flex-col gap-0.5 text-sm';

// The second line of a row.
export const ROW_META = 'truncate text-xs text-text-3';

// A text of the Default prompt, read-only, in Geist Mono.
export const PROMPT_TEXT =
  'rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-words';
