# UI and UX

The person using the dashboard is a member, on their own machine, who has
handed repetitive work to agents and kept the decisions. They open the
dashboard to answer three questions, usually in this order: **does anything
need me?**, **what are the agents doing?**, **what has it cost?** — and then
they act: answer a human action, pick a ticket, grill a plan, fix a credential.
The interface has to answer those questions at a glance and get out of the way.

## Before a screen is written: the brief

A new screen, or one being rewritten, starts as a **brief the user
approves**, not as JSX. The layout of a page is a decision (SKILL.md, "Decisions
are the user's"), and a brief costs a minute to change where a page costs an
afternoon. Write it in the reply, before any code:

| Part | What it states |
|---|---|
| **Question** | the one question the page answers — *does anything need me?*, *what are the agents doing?*, *what has it cost?* — or the one act it hosts: answer a human action, pick, grill, fix a credential. A page that answers two has two primary regions and no hierarchy. |
| **Primary action** | the verb the page exists for, and where it sits. Every other action is named and placed below it or in a menu. |
| **What is scanned** | the list or table the eye runs down, its columns in the order of the decision they feed, and what a row lets the member do |
| **First screen** | what is visible without scrolling on a laptop, 1280×800 with the sidebar open. The answer to the question must be. |
| **Patterns** | each region with its pattern from `patterns.md` and its primitive; a primitive not yet in `packages/ui/src/atoms/` is flagged as an addition |
| **States** | the six below, one line each, with the actual English sentence of the empty and the error state: the copy is part of the design |
| **Live** | what changes while the page is open, at which cadence of `lib/query/cadences.ts`, and how each change shows ("Live data", below) |
| **Words** | the `CONTEXT.md` terms the page uses; one it lacks is a decision |

Then a wireframe in plain text, at the page's real proportions, with real
content — the user judges hierarchy from it, so it shows what is bigger,
what is first and what is grouped:

```
┌ Overview ──────────────────────────────────────────────────────────┐
│ Waiting for you                                                    │
│  ● Needs you   PROJ-142  Approve the plan for the export    [Open] │
│  ● Expiring    Jira token expires on 12 Oct               [Fix it] │
├────────────────────────────────────────────────────────────────────┤
│ Agents          3 sessions running · €4.20 today                   │
│  Slot         State        Ticket     Started      Cost            │
│  resolver 1   ◐ Running    PROJ-139   12 min ago   €0.84           │
│  resolver 2   ● Idle       —          —            —               │
├────────────────────────────────────────────────────────────────────┤
│ Recent sessions                                      [Load more]   │
└────────────────────────────────────────────────────────────────────┘
```

No brief for a change inside an existing region that follows its pattern: a
column, a field, a badge, a sentence. Once approved, what the brief decided
about what the page does goes to its node in `documents/`.

## The design language

**shadcn/ui, on purpose.** `CONTEXT.md` records the decision: the dashboard is
built only from shadcn/ui components (Radix base, Nova style, Tailwind CSS v4,
Lucide icons), so it is accessible, consistent and themeable for free, and
nothing hand-made needs maintaining. Its look is the registry's look, with our
tokens; do not fight it, and do not hand-build a lookalike of a primitive.

**Colour carries state, and only state.** One tone per state, everywhere
(`CONTEXT.md`, Dashboard):

| Tone | Means | Badge |
|---|---|---|
| accent | in progress — an agent is working on it now | the primary badge, with a spinner when live |
| err | a problem — failed, expired, refused | the destructive badge |
| warn | needs the member — waiting, needs you, expiring | outline, warning dot |
| ok | done and fine | outline, success dot |
| info | queued, informational | outline, info dot |
| neutral | nothing to say — to do, cancelled | outline, muted dot |

Three badge shapes and no fourth: the primary, the destructive, the outline
with a dot. **One state has one tone, on every page** — a state's tone is
declared once, in its feature's label table, and every badge of that state reads
it. The dots are semantic tokens (`--success`, `--warning`, `--info`, the muted
foreground) defined in `global.css` for light and dark; a palette colour in a
component is a bug. Colour is never the only signal: every badge has a word.

**Type and space.** Geist, from the theme. Two weights, the type scale of the
tokens, no arbitrary sizes. Tailwind's 4 px rhythm; grouping comes from
proximity and a hairline more often than from a box. A page of eight cards has
no hierarchy — a `Card` is a section that stands on its own, not a frame around
every list.

**Density.** A member scanning six slots and twenty runs should see them
without scrolling on a laptop. Prefer a compact table or list with a clear
hierarchy over generous cards; truncate long titles with a tooltip, never by
letting them set the page's width.

**Themes.** Light and dark, following the system unless the member picks one
(`next-themes`). Every new token is defined for both; every screen is looked at
in both.

## Numbers people actually use

Show a number only when the member can act on it or needs it to decide.

- **Costs** in euro, from the formatter (`euro`), with the USD figure "at API
  prices" as a hint where the harness reported it. Totals are sums of what the
  runs recorded, never recomputed in the browser.
- **Durations** and **relative times** from `lib/format` (`duration`,
  `relative`): "12 min", "3 h ago". An absolute timestamp in a tooltip for the
  moments that matter (a run's start and end).
- **Counts** with their noun through i18next plurals (`sessions_one`,
  `sessions_other` with `count`): "1 session", "3 sessions".
- **Zero is usually the most useful state** and deserves a sentence: "Nothing
  waiting for you." beats a `0` in a stat card.
- **Limits are stated, not hidden**: when Jira has more than the 1,000 tickets
  read, the page says so.

## The states, designed

| State | What it must contain |
|---|---|
| Loading | Nothing that jumps. A skeleton where the layout is known, one small spinner otherwise. No full-page overlay for a refresh. |
| Empty | What this list will hold, why it is empty, and the one action that fills it ("No triage yet: start one with New triage.", `lib/i18n/en/triage.ts`). |
| Error | What failed, in plain words, and what to try. The rest of the page stays usable. |
| Failed, data on screen | Keep the data. One quiet line saying it may not be current — the API restarting under `npm run dev` is normal, not an alarm. |
| Live | What is moving says so: a spinner in the badge of a running session, the log following its tail. Nothing else animates. The rules of a refresh are in "Live data", below. |
| Success | The data, and where the member goes next. |

## Live data

The dashboard is live by polling (`lib/query/cadences.ts`): `LIVE_MS`, five
seconds, for what moves while an agent works; `SLOW_MS` for alerts and
repositories; `REMOTE_MS`, a minute, for what costs a call to Jira or the
harness CLI. A hidden tab pauses. A page left open for an hour refreshes seven
hundred times, so every rule below is broken seven hundred times an hour when
it is broken at all.

**A refresh changes the data, and nothing else.**

- **What the member is doing survives it**: focus, scroll position, a
  selection, an open menu or dialog, text being typed. A row keeps its identity
  (`key={row.id}`), so a refresh renders it again in place instead of mounting a
  new one, and its open menu and its own mutation survive the poll.
- **A form edits a copy taken once.** A refetch never writes over a field the
  member is typing in; a form is seeded when it opens, and a newer value
  from the server while it is open is the member's to take or not.
- **Loading is the first load only.** A refresh shows no spinner, no skeleton,
  no page-level indicator: `Async` renders the data as soon as there is some,
  and `isFetching` is not a state the member needs to see.
- **Nothing jumps.** A list whose order depends on what changes every poll — a
  relative time, a running cost — makes rows trade places under the pointer:
  sort by what does not change (when it was created, its key) and break ties by
  id. A region whose size depends on the data reserves its space, so a row
  arriving does not push the one being read.
- **A refresh that fails keeps the data** and says so once, quietly
  (`StaleNotice`).

**A change of state shows through the state itself.**

- The badge changes its tone and its word: that is the signal. No flash, pulse
  or highlight on update, and no animated number; the spinner of a running
  session is the only thing that moves continuously ("Motion").
- A row that arrives may fade in once, on mount, within the motion budget —
  never on update.
- What the member sees is the last state the poll read. A state the poll
  missed (queued, running and done between two reads) is not reconstructed in
  the browser.

**What is announced, and what is not.** A screen reader hears what the
member would act on, once:

- **Announced**: a session that finished or failed, a human action that
  arrived, the result of the member's own action (a toast — `sonner`
  announces it).
- **Never announced**: a list that refreshed, a counter that moved, a relative
  time that ticked, the lines of a log. A live region wrapped around a list
  that polls reads the list every five seconds.
- **One live region per kind of announcement**, polite, mounted with the page —
  a region inserted together with its text is not read. Assertive only for the
  failure of the member's own action.
- **A live region goes around a heading, never inside it.** `role="status"`
  takes its name from nothing it holds, so a heading whose only text is a
  status region has no name: a screen reader's list of headings shows it empty,
  and `getByRole('heading', { name })` finds nothing. The region wraps the
  `<h2>` (`features/runner/components/MachineState.tsx`).
- **Which change is worth a sentence is a rule**: a pure function from the
  previous and the current state to a key of the bundle, or none, in the
  feature, tested without a DOM. The hook that remembers the previous state is
  wiring.

**A log or a transcript that grows** follows its end while following is on
(`use-follow-end`, the switch of the run log); reading back turns it off, and
new lines never move what is being read.

**Tested, not assumed** (`testing.md`, "What to test"): a page test serves one
response, then a changed one, advances the clock by the page's cadence, and
asserts that the badge changed and that the focus, the open menu or the typed
text did not.

## Copy

Every sentence below lives in the translation bundle, never in a component.
**English is the first language**: the English bundle is written first, and it
is the source a translator works from — so it is written to be translated:

- A whole sentence per key, with its figures interpolated (`{{count}}`,
  `{{project}}`): a translator cannot reorder pieces glued together in code.
- No sentence assembled from fragments of other keys, no grammar decided in
  code (articles, plurals, word order).
- A comment beside a key whose wording is deliberate, saying why.
- Room to grow: German is a third longer than English, so a layout that only
  fits the English is a layout bug.

The English itself:

- Sentence case, sober and concrete: `Session queued.` — not `Awesome! 🎉`.
- **The words are `CONTEXT.md`'s**: session, slot, resolver, triage, planner,
  publisher, Builder ticket, Step, human action, harness, connector. A word for
  the same thing that the glossary does not use is a second word for one
  concept, and the member has to learn both.
- Buttons are verbs: `New triage`, `Publish`, `Start`, `Resume`,
  `Remove`. Never `OK`, `Submit`, `Click here`.
- Errors say what happened and what to do: `The Jira token expired on 12 Sep.
  Store a new one on the Connectors page.` — and link to that page.
- An alert that needs the member carries the link to where it is fixed
  ("Fix it" → the page), as the alert list does.
- No exclamation marks, no emoji, no internal jargon (`needs_human` is
  **Needs you**, `pr_open` is **PR open**).

## Confirmation and irreversibility

- An action hard to undo asks first, in an `AlertDialog`, and the dialog names
  what will be lost: publishing a plan (it writes Jira and Confluence),
  deleting a plan or a draft, removing a credential, a connector or a tracked
  ticket.
- Everything else does **not** ask: a confirmation on a reversible action
  trains the member to click through the ones that matter.
- An action that costs money or time — starting a session — shows its pending
  state at once and cannot be fired twice by a double click.

## Forms

- Labels above the field, always visible (`Field`, `FieldLabel`). Placeholders
  are examples, never labels.
- Validate on submit and on blur-after-error, never on every keystroke, with
  the contract's schema; one message per field, next to the field.
- A secret field starts empty and says what leaving it empty means ("Leave
  empty to keep the stored token").
- The submit button shows its pending state while the request is in flight,
  and keeps the focus: a control whose write runs is busy (`aria-busy`,
  `aria-disabled`, `BusyButton`, `pressUnlessBusy`), never `disabled` (D230).
  `disabled` is left for what cannot be done at all, as a Stepper at its bound.
- **A control taken off `disabled` keeps every effect `disabled` had**, each
  listed and covered by a test: the focus, a form's implicit submit from a
  field (an Enter in a read-only field still submits), the `disabled:` classes
  that no longer apply (`BUSY_LOOK` in their place), the room of the spinner in
  an icon-only button (`showsContent`). Left unlisted, each was found by a
  review, one at a time, once the change looked done.
- After a failed submit, focus moves to the first invalid field, and the error
  is announced.

## Accessibility

- Semantic elements: `button`, `a`, `nav`, `main`, `table`. If it navigates it
  is a link; if it acts it is a button.
- One `h1` per page (the `Page` template's title), headings in order.
- Every input has a label; icon-only buttons have `aria-label` (the theme
  toggle, the row actions).
- Visible focus everywhere; the sidebar and every dialog are reachable and
  closable by keyboard.
- Live regions for what changes on its own: a session finishing, a toast.
- Contrast at least 4.5:1 for text, in both themes.

## Motion

Transitions explain a change of state: 120–180 ms, `ease-out`, on colour,
opacity and transform only. The spinner of a live session is the one thing that
moves continuously. Everything respects `prefers-reduced-motion`.

## Responsive

Desktop first — this is a tool on a member's laptop — but nothing breaks on
a narrow window: the sidebar collapses (`use-mobile`), a wide table scrolls
inside its own container, text never sets the page's minimum width, and no page
scrolls horizontally.

## Looking designed rather than generated

The registry gives consistency; these patterns are the fingerprints of a
template, and they are banned here:

- A row of identical stat cards with a big number and a trend nobody computed.
- An icon next to every label, emoji as iconography, exclamation marks in
  system messages.
- A `Card` around every block, a shadow on every surface, gradients.
- Lorem ipsum, `John Doe`, `TEST-1`, `my-repo` left in a screen or a fixture.
- Components named `Container`, `Wrapper`, `MainSection`, `DataCard`.

What replaces them: real content decides the layout. A heading that says
`Waiting for you` because that is what the member is looking for. The
accent colour used where something is running, nowhere else.
