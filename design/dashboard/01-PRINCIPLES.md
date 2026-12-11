# Principles

The app is complex. These five rules keep every screen the same shape, so a member learns it once. Where a rule below and [`06-DECISIONS.md`](06-DECISIONS.md) differ, `06-DECISIONS.md` holds.

## 1. Three panes, everywhere

```
┌──────────┬───────────────────────────┬──────────────────┐
│ Sidebar  │ Main                      │ Detail           │
│ 264 px   │ fluid, min 440            │ 380–480 px       │
│          │                           │                  │
│ Nav      │ Header 52 px              │ What you         │
│ ───────  │ ─────────────────────     │ selected in Main │
│ List of  │ The work of this section  │ (or in Sidebar)  │
│ the      │                           │                  │
│ section  │                           │ Footer: actions  │
└──────────┴───────────────────────────┴──────────────────┘
```

- **Sidebar** (the off-white `sidebar` token, right border): the global nav on top (Work, Builder, Plans, Triage and the pages added since, Settings, the Runner's line), then the **list of the current section** (tickets, plans, past triages, sessions, settings sections).
- **Main**: a 52 px header (title left, one line of context or one action right), then the content.
- **Detail**: the selected item. Its primary action sits in a footer bar pinned to the bottom when the pane is a form.
- Selecting never navigates away: the list stays, the detail changes. The URL still changes (`/builder/:id`), so a selection is linkable.
- Panes are resizable (shadcn `Resizable`); their sizes are kept in the browser, a preference of the view, never data (D143). Under 1,100 px the Detail pane becomes a `Sheet` from the right; under 768 px the Sidebar becomes a `Sheet` from the left.
- Sign in, Join and the pages for a person the dashboard cannot place yet are the only screens outside this shell.

## 2. Black and white. Solid black means "yours"

- Black, white and greys with a green cast carry the screen. Two hues support them, each with one meaning (D148, `06-DECISIONS.md` › Colour): **green** for done, running, ok and selected, never as text; **red** for a problem, and nothing else.
- **A solid black block is reserved for what waits for the member**: the "is waiting for you" card, the Work counter in the nav, a refused destination, the primary button of the pane. At most **one black card per pane**.
- Everything else is outline, gray text or plain rows.

## 3. Status is a shape, not a color

One glyph per state, 9 px, same everywhere (`StatusGlyph`):

| State | Glyph | Text weight |
|---|---|---|
| Needs you | solid dot ●, black | 500 |
| Running / working | a green arc turning on a pale green ring | 400 |
| Waiting on others | hollow ring ○ | 400, gray |
| Failed / refused / problem | solid square ■, red (`destructive-mark`) | 600 |
| Done / connected / passed | check ✓, green | 400, gray |
| Not set / not connected | dashed ring | 400, gray |

The 7 Steps are a rail of 7 segments (`StepRail`): done = green (`success`), skipped = pale green; needs you = black; running = the bright green line, pulsing; waiting on somebody else = gray (`step-waiting`); failed = a diagonal red hatch; not reached = light gray (`step-pending`). The label of the current Step is bold.

In a diff: added lines are weight 500 on `diff-added` with `+`; removed lines are gray, struck through, with `−`.

## 4. One primary action per pane

- A row never carries more than one visible action. Secondary actions go in the Detail pane or a `DropdownMenu`.
- Destructive or rare actions (Cancel a ticket, Remove, Revoke, Delete this triage) are quiet underlined text, never a filled button, and always confirm.
- The primary button is black (`Button` default). The second choice is outline.

## 5. Dense, quiet, typographic

- Base size 13 px, rows 36–44 px, headers 52 px. Hierarchy comes from weight and gray, not from boxes.
- Hairlines (`border` between regions, `row-border` between rows). No shadows except overlays. Radius 7 px on controls, 9–10 px on cards.
- Keys, branches, costs, counts, times and logs are in Geist Mono. Costs are in dollars.
- Section labels are 11.5–12 px, weight 500, gray: never uppercase, never bold.
- Motion: only what is at work — the running glyph's arc and a running Step's pulse. Both stop under `prefers-reduced-motion`. A live log has no caret: it follows its tail, and its count says it is live.

## Keyboard

- `⌘K` opens the command palette (`Command`), which navigates only: New plan, the sidebar's pages, the sections of Settings. No search.
- `↑ ↓` move in the Sidebar list, `↵` runs the primary action of the Detail pane, `⌘↵` sends the composer.
- Every interactive element is a real `button`, `a` or input and is reachable with Tab. Icon-only buttons have an `aria-label`.

## Accessibility

- Body text is at least 4.5:1: `muted-foreground` (`#666d67`, 4.95:1 on the sidebar's off-white) is the lightest gray allowed for text.
- Glyphs always sit next to a text label; a shape is never the only signal.
- Hit targets are at least 32 px in dense lists and 44 px for primary actions and on touch widths.
