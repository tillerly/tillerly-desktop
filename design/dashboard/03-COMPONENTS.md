# Components

Three layers, as `CONTEXT.md` says: **atoms** (shadcn, never edited) → **molecules / organisms / templates** (`packages/ui/src`, `@tillerly/ui`, domain-free) → **features** (`apps/web/src/features`, and the control panel's `apps/admin/src/features`, speak the domain).

## 1. Atoms to have (shadcn CLI)

Check `packages/ui/src/atoms` first; add only what is missing. Component names are shadcn's; if the installed registry lacks one of the newer ones (`item`, `field`, `empty`, `spinner`, `kbd`, `input-group`, `button-group`), build the molecule on the older atoms instead and say so.

```bash
npx shadcn@latest add sidebar resizable sheet scroll-area separator \
  button button-group badge avatar kbd spinner skeleton tooltip sonner \
  input input-group textarea label field native-select switch checkbox radio-group toggle-group \
  tabs command dialog alert-dialog dropdown-menu popover \
  item empty progress collapsible
```

`select`, `breadcrumb` and `pagination` are not installed: nothing uses them. A choice is a
`NativeSelect`, or a `DropdownMenu` of radio items where a native select does not fit; a trail is
`Trail`.

| Need in the design | Atom |
|---|---|
| App shell, nav | `Sidebar` (+ `SidebarMenu*`), `Sheet` on small widths |
| Three resizable panes | `Resizable` |
| Scroll inside a pane | `ScrollArea` |
| Row in any list | `Item` |
| Primary / outline / quiet action | `Button` (`default`, `outline`, `ghost`, `link`) |
| "Running · 12 min" pill, counters | `Badge` (`default`, `outline`) |
| Segmented control (source of projects, schedule, sign-in method, filters) | `ToggleGroup type="single"` |
| Tabs of the Detail pane (Changes / Checks / Run) | `Tabs` (line style) |
| Forms | `Field`, `Label`, `Input`, `InputGroup`, `NativeSelect`, `Switch`, `Checkbox`, `RadioGroup`, `Textarea` |
| ⌘K (navigation only) | `Command` in a `Dialog`, `Kbd` |
| Confirmations | `AlertDialog` |
| Row menus ("…") | `DropdownMenu` |
| Usage bars | `Progress` |
| Running glyph | `StatusGlyph`'s arc (Tailwind's `animate-spin`, stopped under reduced motion) |
| Loading / empty / error of a query | `Skeleton`, `Empty`, plus the existing "four states of a query" organism |
| Toasts ("Reply copied") | `Sonner`, at the top in the middle (`AppToaster`, [06-DECISIONS](06-DECISIONS.md#the-frame)) |
| Trail in a header (*Organizations / Acme*, a session's page) | `Trail` (molecule) |
| Avatars | `Avatar` |

Icons: **Lucide** only. Nav: `Inbox` (Work), `Workflow` (Builder), `Map` (Plans), `ScanSearch` (Triage), `SlidersHorizontal` (Settings). Others: `Search`, `Plus`, `Check`, `ChevronRight`, `MoreHorizontal`, `Lock`, `ArrowUpRight`. 15–16 px, stroke 1.75.

## 2. Molecules (`packages/ui/src/molecules`)

Domain-free, typed props, no data fetching, no i18n keys inside (labels arrive as props).

| Molecule | Props | Notes |
|---|---|---|
| `StatusGlyph` | `state: 'needs-you' \| 'running' \| 'waiting' \| 'failed' \| 'done' \| 'unset'` | The six shapes of `01-PRINCIPLES.md` §3. 9 px, `aria-hidden`; the label next to it carries the meaning |
| `StepRail` | `steps: StepState[]`, `size: 'row' \| 'header'`, `labels?: string[]` | 7 segments. With `labels` (header size) it renders the names under the segments, the current one bold |
| `ListRow` | `selected`, `glyph?`, `title`, `meta?`, `trailing?`, `emphasis?`, `onSelect` / `href` | Built on `Item`. Hover `secondary`, selected `selected` (D148), radius 7. `emphasis` sets title weight 500. A real `button` or `a` |
| `SectionLabel` | `children`, `count?`, `action?` | 11.5–12 px, weight 500, `text-3` |
| `PaneHeader` | `title`, `breadcrumb?`, `context?`, `actions?` | 52 px, bottom border. One action at most |
| `FactList` | `items: {label, value, mono?}[]` | `dl` with hairlines; value right-aligned |
| `AskCard` | `from`, `children`, `primary`, `secondary?` | **The black card.** `bg-primary text-primary-foreground`, radius 10, padding 16. Primary button is white on black, secondary is outline on black. Max one per pane |
| `ProblemBanner` | `title`, `text`, `action` | Full-width row under a header: square glyph, bold title, text, "Fix it →". `role="alert"` |
| `Segmented` | `options`, `value`, `onChange`, `disabled?` | Wrapper of `ToggleGroup` with the black selected state |
| `SwitchRow` | `checked`, `title`, `hint`, `onChange` | `Switch` + two lines of text |
| `MonoValue` | `children` | Geist Mono, tabular numbers |
| `Composer` | `placeholder`, `onSend`, `trailing?` | Input row at the bottom of Main. `⌘↵` sends |
| `KbdHint` | `keys` | `Kbd` |
| `Avatar` initials | `name`, `size`, `active?` | Black when active/selected, `accent` otherwise |

## 3. Organisms (`packages/ui/src/organisms`)

| Organism | What | Used by |
|---|---|---|
| `AppShell` (page template) | `Sidebar` + `ResizablePanelGroup` (Main, Detail) + responsive `Sheet`s. Slots: `sidebarList`, `main`, `detail` | Every screen but Sign in |
| `AppNav` | Org row, ⌘K button, 5 nav items (Work with its black counter), Runner status line | `AppShell` |
| `GroupedList` | `groups: {label, count, rows, more?}[]` rendered with `SectionLabel` + `ListRow` + "N more" / Load more | Builder tickets, plans, past triages, runs, settings sections |
| `ActivityStream` | Rows of `time · glyph · text · meta`; a failed or asking row is weight 600 | Builder ticket |
| `DiffView` | File list (selected = `selected`) + one file's lines with line numbers, `+` / `−` | Builder › Changes |
| `LogView` | Numbered lines `n · kind · text · meta`, filter `Segmented`; live, it follows its tail and its count says so | Run |
| `DetailTabs` | Line tabs with counts in a 52 px bar | Builder, Plan |
| `QuestionGroup` | `fieldset` + radio rows with "Recommended" and the why, + "Another answer" input | Plan |
| `BlockingChain` | The plan's tickets in blocking order, with a vertical connector; first is solid black | Plan › Tickets |
| `DataRows` | Header row + rows on a CSS grid (not `<table>` unless it is tabular data read across) with hairlines | Triage projects, repositories, members, worktrees |
| `FormFooter` | Pinned bar: quiet destructive left, secondary + primary right | Settings Detail panes |
| `DestinationsTable` | host · count · state; a refused row is solid black | Run, Builder › Run |

## 4. Features (`apps/web/src/features/<feature>`)

Each feature owns its queries, its i18n namespace and its mapping from the API's contract to the molecules' props. Suggested split, following the pages of `CONTEXT.md`:

`work/` · `builder/` (list, ticket, start-workflow) · `plans/` · `triage/` · `runs/` · `settings/projects/` · `settings/connectors/` · `settings/runner/` · `settings/harness/` · `settings/teams/` · `auth/`

One pure function per feature maps a domain state to a glyph, e.g. `stepStateToGlyph(state)`, `ticketStatusToGroup(status)`, `credentialStatusToGlyph(status)`. They are tested without a DOM.

### Domain → glyph (use the terms of `CONTEXT.md`)

| Domain value | Glyph |
|---|---|
| Step `needs_you`; ticket `needs_human`, `pushed`; open human action; plan with open questions; credential expiring | needs-you |
| Step / run `running`; plan turn in progress | running |
| Step `waiting`, `queued` (its session waits to start, D219); ticket `pr_open` with nothing for the member; queued run | waiting |
| Step `failed`, `closed`; build `failed`; credential expired or refused; blocked run | failed |
| Step `done`, `skipped`; ticket `merged`; credential connected; check passed | done |
| Step `pending`; connector not connected; role not set | unset |

Builder groups: **Needs you** (any Step needs the member or failed) · **Working** (a session runs) · **Waiting on others** (everything else that is active).
