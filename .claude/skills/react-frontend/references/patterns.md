# Patterns

The registry gives primitives; it does not say which one a need calls for. This
file does: for each recurring need of the dashboard, the pattern, when it
applies, and what it must never become. Choose the pattern here first, then find
its primitive (`architecture.md`, "Working with shadcn/ui"). A primitive marked
*to add* is not in `packages/ui/src/atoms/` yet: `npx shadcn@latest add <name>`.

A need this file does not cover is a decision: state the options, recommend
one, and once the user has chosen, add the entry here.

## Showing a collection

| Pattern | When | Primitive |
|---|---|---|
| **Table** | the eye compares rows across columns: sessions, tickets, slots, runs | `table`, figures in `NUMERIC_COLUMN` |
| **List** | each row is read on its own, may differ from its neighbours, and carries its own action: human actions, alerts | `item` (*to add*) |
| **Cards** | each one is an entity the member configures or opens, few of them, each with content of its own: the actors | `card` |

- **A table's columns are in the order of the decision they feed**: what it is,
  its state, then the figures, then the row's action. A column nobody acts on
  is removed, not hidden.
- **Cards are not a list.** More than about six of a kind, or rows that only
  differ by their values, is a table.
- **Growing lists load by pages, newest first, with `LoadMore`**; a set read at
  once (the tickets of the projects on Start Workflow) shows a first part and more at each
  **Load more**, as `CONTEXT.md`, Dashboard, says. Which list is which is stated there.
- **A wide table scrolls inside its container**, never the page.

## Where a detail opens

| Pattern | When | Primitive |
|---|---|---|
| **A page** | the detail has an identity the member would link, reload or come back to with Back: a run, a plan, a slot | a route |
| **A sheet** | a detail read or acted on *beside* what opened it, without losing it: a Step of the Builder | `sheet` |
| **A dialog** | a short task that blocks until it is done or cancelled: a form of a few fields, a choice | `dialog` |
| **An alert dialog** | the confirmation of an action hard to undo, and nothing else | `alert-dialog` |
| **A popover** | a small control attached to its trigger: a picker, a filter | `popover`, with `command` for a searchable list |
| **A section** | secondary content of the same page, shown on demand: settings, the prompt, the permissions | `Section` |

- **If it would ever be linked, it is a page.** A sheet or a dialog has no URL,
  so its content cannot be shared, reloaded or reached with Back.
- **A dialog never holds a dialog.** A task that needs a second one is a page.
- **A long form is not a dialog**: past a handful of fields, or anything with
  sections, it is a page or a section.

## Dividing a page

| Pattern | When | Primitive |
|---|---|---|
| **Stacked regions** | everything fits and is read in one order, the answer to the page's question first | headings, a `separator` |
| **Tabs** | views of the same object, at the same level, that are not read together | `tabs`, the active tab in the URL |
| **Separate routes** | a different object, or a different question | a route |

- **A tab is in the URL** (`useSearchParams`): a reload, a link or Back that
  loses the tab is a bug.
- **Nothing that needs the member hides in a tab** they are not on. A
  waiting human action is on the first screen of its page.

## Filtering

| Options | Pattern | Primitive |
|---|---|---|
| two to five, closed | a segmented control | `toggle-group` |
| many, closed | a searchable picker | `popover` + `command` (`BoardPicker`) |
| free text | a search field | `input-group` with the icon |

- **Every filter is in the URL**, so the view survives a reload and can be
  linked.
- **An empty result because of a filter is not an empty list.** It names the
  filter that emptied it and offers to clear it; the list's own empty state
  says how to fill it.
- **A filter that is on is visible** without opening anything.

## Telling the member what happened

| Pattern | When | Primitive |
|---|---|---|
| **At the action** | the default: the pending state in the button, the failure beside what failed | `BusyButton`, `ErrorNotice` |
| **A toast** | the member's own action succeeded and its result is elsewhere: `Session queued.` | `sonner` |
| **A notice on the page** | a condition of this page that lasts: a credential expiring, Jira holding more than 1,000 tickets | `Notice` |
| **The alert list** | a condition that needs the member, whatever page they are on | Overview's `AlertList` |

- **An error is never a toast.** It disappears before it is fixed; it stays
  beside what failed, with what to do.
- **A toast reports what the member did**, never what the agents did while
  the member was watching: that is the page's job ("Live data", `ui-ux.md`).
- **One notice per failure**, beside what failed (`architecture.md`).

## Explaining

| Pattern | When | Primitive |
|---|---|---|
| **Hint text** | what everybody needs to fill a field or read a value | `FieldDescription`, a muted line |
| **A tooltip** | what few need, and that the eye can do without: the full value of a truncated title, the absolute time behind "3 h ago", the label of an icon-only button | `tooltip` |
| **A link to where it is fixed** | the explanation is an action elsewhere: an expired credential | `Link` |

- **A tooltip never holds what the member needs to act.** It is invisible
  on touch and easy to miss with a keyboard.
- **A disabled control says why, next to it.** A disabled button takes no
  hover and no focus, so a tooltip on it is never seen.
- **An icon-only button has an `aria-label` and a tooltip with the same key.**

## Figures

When a figure earns its place is in `ui-ux.md`, "Numbers people actually use".
Where it goes:

| The figure | Where |
|---|---|
| answers the page's question | in the heading or one summary sentence: `3 sessions running · €4.20 today` |
| belongs to a row | its column, in `NUMERIC_COLUMN` |
| a share of a limit | `progress`, with the figure in words beside it (plan usage) |
| zero, where zero is the good news | a sentence: `Nothing waiting for you.` |

A page's figures read as one summary line, `Fact`s in a `FactList`: a label
above each figure, its hint beside it, no card and no large number. The
dashboard has no row of stat cards: `ui-ux.md` bans it.

## Actions on a row

- **One action**: a button at the end of the row, a verb.
- **More than one**: the most frequent as a button, the rest in a
  `dropdown-menu` behind an icon-only trigger with an `aria-label`. A
  destructive action is last, after a separator, and goes through an alert
  dialog.
- **The row owns its mutation** (`architecture.md`), so a pending or failed
  write shows on its own row.

## Disabled or absent

- **Absent** when the action never applies to this object: a triage slot has
  no tickets to pick. The table of what each actor's page shows decides it,
  never a condition in JSX.
- **Disabled, with the reason beside it**, when it applies but not now: no
  credential stored yet, a session already running.
- **Enabled and refused by the API** when only the API knows: the refusal is
  shown at the action, in the words of its `code`.

## Long content

- **A title truncates on one line**, with its full value in a tooltip. In a
  flex row the text needs `min-w-0`, or it sets the row's width.
- **Prose wraps**; past a few lines, it collapses behind a `Section` rather
  than lengthening the page.
- **Identifiers** (a Jira key, a branch, a path) are monospace and never wrap
  inside themselves; one too long for its cell truncates, with its full value
  in a tooltip.
- **A container that scrolls takes its height from the layout** (a flex or grid
  parent), never from `70vh` or a fixed `rem`: those are recorded gaps, not
  patterns.
