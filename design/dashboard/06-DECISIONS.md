# Decisions

The pictures and the briefs of this folder were drawn before the dashboard was built on them. This
file says what was decided since, and holds for the dashboard as it is: where a picture, a brief
of `04-SCREENS.md` or a rule of `01-PRINCIPLES.md` and this file differ, **this file prevails**. The
decisions are recorded in [`CONTEXT.md`](../../CONTEXT.md#decisions) — D138 to D148 for the redesign
itself —; the words are `CONTEXT.md`'s.

## Rules of `CONTEXT.md` the design changed

| Rule before the design | What holds |
| --- | --- |
| Every state had a badge tone: in progress the primary badge, a problem the destructive one, the others an outline badge with a coloured dot. | **Every state has one glyph, everywhere** (`01-PRINCIPLES.md` §3). An outline badge is marked by the glyph of its state: `needs-you` the solid dot, `waiting` the hollow ring, `ok` the green check; `neutral` is its words alone. A notice's icon is in the notice's ink, a warning and an information told apart by their shape (D139). |
| The logo was a T drawn as a route. | **The helm mark** of `brand/`, on the dashboard, Sign in, the favicons and the product's site; its SVGs stripped of their C2PA metadata (D140). |
| The theme follows the system unless the person picks light or dark. | Unchanged, and **dark is designed**: derived from the same palette as light (D148), each screen checked in dark in the browser. |
| A page per route. | The same pages; list and detail share one screen, the selection in the URL (below, [The frame](#the-frame)). |
| The Builder drew the flow as boxes joined by arrows. | **The rail of seven segments**, and the flow on demand: **Show the flow** beside the rail opens it in a wide `Dialog` (D141). |
| The Builder listed the tickets of the projects on the page of its Builder tickets. | **Two screens**: the Builder, and **Start Workflow** (D138). |

## Colour

The palette is the product's (D148), in `tokens.css` and `02-TOKENS.md`. It amends the "black and
white, no hue" of the first pictures (`reference/html/01-…` to `12-…` predate it; `13-…` to `25-…`
use it):

- **Black** is still what waits for the member, and the primary action.
- **Green is the supporting accent**: done and a check (`success`), a line and a Step running
  (`success-line`), a green pill or a choice (`success-soft`, `success-tint`), a row selected and the
  sidebar's active entry (`selected`). Green is never text.
- **Red is a problem, and nothing else**, in two tokens: `destructive` (`#be3535`) in words — a
  button, a badge, a field's error, a failed log line — and `destructive-mark` (`#e95b5b`) in shapes —
  the failed glyph, the failed Step's hatch, a problem's banner. The product's red reads at 3.4:1 as
  text, too little for words.
- The **focus ring is black** (green is 1.6:1). A `ChoiceCard` chosen is pale green with its radio
  black; a `Segmented` chosen is black; a `Stepper`'s pips dark green.
- A row selected and the sidebar's active entry take `selected`, not `accent`: `accent` and
  `sidebar-accent` are every hover of the vendored menus.
- `.inverse` (the ask card, the product's half of Sign in) is the palette turned over: black in the
  light theme, white in the dark.
- Contrast: every text token is AA on every surface of both themes. Under 3:1, and always beside
  their words: the green check and arc on white (`success` 2.1:1, `success-line` 1.6:1) and the red
  square on `muted` (2.97:1).

## The frame

- **Routes**: the existing pages, with the selection in the URL — `/work/:id` (a human action),
  `/builder/:id`, `/builder/start` and `/builder/start/:key`, `/plans/:id` and `/plans/new`,
  `/triage/:id`, `/runs/:id`, `/settings/projects/:id`, `/settings/connectors/:id`,
  `/settings/worktrees/:id`, `/settings/teams/members/:id`. Work is at `/work`. `/builder`
  and `/plans` without an id go to the first that needs the member (`replace`). Every page of the
  frame is a tenant's, under `/t/<tenant>/`.
- **Breakpoints**: the detail pane is a `Sheet` under 1,100 px; the sidebar is a `Sheet` under
  768 px (the vendored hook's); Sign in and the pages outside the frame are one column under 760 px.
- **Pane sizes** are kept in the browser's `localStorage`, by `useDefaultLayout` of
  `react-resizable-panels`: a preference of the view, never data; storage that cannot be read gives
  the default sizes (D143).
- **The sidebar**: the logo; the organization, whose head opens the person's menu (Work in and who
  they are, Change password, the theme, Sign out); **Go to…** (⌘K); the pages — Work (its
  black counter of open human actions), Builder, Plans, Triage, then the pages added since (Outcomes,
  Policies, Prompts) —, Settings; the **Runner's line**; then the section's list (D138).
- **Collapsed to its icons** (D218), the entry of the page open, when that page has a list, opens it
  in a menu on its right, its icon marked by a chevron: the list's rows, groups and button (Start
  Workflow, New plan, New triage). Every other entry goes to its page in one click. A session's
  page lights the entry its work belongs to (Plans, Builder, Triage, else Work), whose menu then
  lists the sessions beside it.
- **The Runner's line** opens on Lucide's `Bot`, sized as the navigation's icons; the glyph of its
  state sits on the bot's lower corner only while it is not at work (connecting, offline, none
  paired, unknown) — online, the bot alone. In a browser it says the connection's words (*Machine
  online*, *Machine offline*); in Tillerly Desktop, what Settings › This machine's head says. A dot beside *Runner online*, as the picture draws it,
  would read as *Needs you*.
- In the sidebar's two-line lists the glyph sits on the middle of the title's line (`GlyphLines`).
- **The alerts** are rows at the top of the main pane, above the page's header; the header (52 px)
  is the page's, in the `Page` template.
- **Toasts** say themselves at the top, in the middle — the dashboard's and the control panel's
  (`AppToaster`) —, so that no toast covers a pane's footer and the Save, Test or Discard there.
- **⌘K navigates only**: what starts something (New plan), the sidebar's pages, and the sections of
  Settings the person reaches. No search.
- **The composer** exists on Plans only (the planner's messages). The Builder offers **Open the
  run** instead: steering a running session is not built.
- **Settings' groups**: **You** — Projects, Connectors, Runner, Harness —, then the organization,
  under its name — Teams, Organization settings —, shown only to whom may use it (D51). A section
  with something to fix is marked by the square glyph. **The first start's checklist** — *Before the
  agents can work*, *N of M done*, a row per thing to do with **Open …** — stays above the sections
  of Settings until all is done, and only there; it scrolls away with the section, which is then as
  tall as the window (D218).
- **Model names** are the ones the API answers.
- **Fonts**: Geist and Geist Mono, self-hosted by `@fontsource-variable/geist` and
  `@fontsource-variable/geist-mono`, imported in the interface's stylesheet (D142).

## Screen by screen

### Work

- The sidebar lists the **Agents**: a row per slot of the member's Runner — running, queued, *Waits
  for you* or free —, linked to its session or its item.
- A human action's **primary action is derived**, in one tested table: it names a pull request →
  **Open PR**; asked by the triage about a bug it filed → **Start Workflow**; else → **Copy the
  message**. **Mark as done** always, with **Undo**. Its title is the first line of its message.
  The picture's kinds of action (a reply, a decision with two answers) are not built: the API keeps no
  kind.
- The detail pane: the item's ticket and summary, its title, the `AskCard` with that one action and
  **Open the session**, its facts, **Mark as done**.
- **Your tickets** are the member's active Builder tickets, in the groups' order, each with a rail
  of the row's size and its Step, and **All N in the Builder →**.

### Builder · ticket

- The sidebar: **Needs you**, **Working**, **Waiting on others**, three rows each and "N more"; the
  status a menu of the list; **Start Workflow** at its foot.
- The header: the key and the repository, and a `⋯` menu (Reassign, Cancel). **No cost** in the
  header: a session's cost is on the **Run** tab.
- The rail, with **Show the flow**. The stream of the Step chosen (`?step=`): its session's log
  condensed, or its facts and its timeline.
- The ask card carries the Step's action. While none is shown, the foot offers the pull request's —
  **Read the comments**, or **Fix the build** — beside **Open the run**.
- The detail pane: **Checks** (the build, QA) and **Run**. No **Changes** tab ([not
  built](#what-the-pictures-show-that-is-not-built)).

### Start Workflow

- The tickets of the projects in the main pane: "Builder / Start Workflow", **Showing N of M**, a
  search by key or summary, the notices of what could not be read, rows of key, summary, type,
  repository and sprint, 25 then **Load more**, a footnote that names no vendor.
- The sidebar's filters, in the URL: **Code host**, **Repository** (a checkbox each, with how many
  tickets it reads) and **Sprint** (All, the active and next sprints, Backlog). No Mine / Everyone, no
  epic, no Show done: every ticket is listed. The counts and the search are computed in the
  dashboard from the list the API answers whole.
- Tickets in the Builder and epics are not listed; a ticket that cannot start is listed after the
  others, dimmed, its detail saying why.
- The detail pane at `/builder/start/:key`: `KEY · type · sprint`, the summary, **Starts in**,
  **Branch** (D136), **With a plan / Without a plan**, three lines of what happens next with the
  free resolver slots, **Start Workflow** at its foot. No description: the detail links to the
  tracker.
- After a Start the page **stays**, nothing chosen; the toast's **Open** leads to the ticket.

### Plans · plan

- The sidebar: **Needs you** (open questions, ready to publish, partly published, published and not
  implemented), **Planning** (a planner turn or the publisher at work), **Implementing**, **Done**
  (every ticket merged); **New plan** at its foot, `/plans/new`, a route of its own.
- Under the title, **The planner reads** and a chip per repository: its ✕ for the owner (not on the
  last), and **Add repository**, a menu searching the member's enabled repositories; each added or
  taken out at once. The conversation's notice says who: "<Name> added api to the plan. The planner
  reads it from its next turn." — the owner reads "You". No "next turn" mark on a chip: the API keeps
  no trace of which repositories a turn read.
- The header: the title, the planner's cost, a `⋯` menu (Reassign, Delete).
- A reading column of 680 px: the brief, each turn with its session, the dashboard's notices, the
  open questions last. **One question at a time**, in one bordered group — "Question 1 of N",
  **Previous question**, **Next question** —, the recommended answer **preselected** (D146);
  choosing an answer does not move on by itself; **Send N answers** sends them all; a turn that asks
  again starts from the first.
- The detail pane, its tab in `?tab=`: **Tickets** (the blocking chain), **Docs** (ADRs and domain
  terms), **Details** (the plan's form, or its facts for a colleague). At its foot **Publish …**,
  disabled while a question is open or a session works, with "Nothing reaches your tracker or your
  docs before you publish."; then **Implement**, or **Publish again** with what failed.

### A session's page — `/runs/:id`

- The sidebar: the sessions of the same plan, else of the same ticket, else of the project's
  triages, newest first, the one shown marked.
- The header: the trail (Builder, Plans or Triage by actor, then the plan, the ticket or the
  project, then the slot), the status, and **Stop** or **Cancel**, each **asking first**.
- The log fills the main pane: **All / Tool calls N / Failures N**, in `?lines=`; the page's theme,
  monochrome, red only for failures; the ten `log-*` tokens are gone (D139).
- The detail pane: the facts (trigger, harness, model, sandbox, started, time, cost — so far while
  active —, tickets), the destinations ("Hosts logged. Content never."), the denied tools, the final
  report. No diff, no worktree.

### Triage

- **Your schedule**, per project: **Off / 4 h / 12 h / 24 h** (4 h the API's default), saved as it
  is chosen; an interval set before and not offered is kept among them, chosen. How far back a
  triage reads is set from the row's menu.
- The triage chosen at `/triage/:id`, else the newest: when and how it started, its bugs **by their
  key only**, each with **Start Workflow**, its facts, **Open the run**, **Delete this triage**
  (asking first). No error count, title, window or errors read: the API keeps none.

### Settings › Projects

- **N enabled of M**; **Your projects come from** a `Segmented` with "One or the other, never a mix.
  Switching keeps your configuration."; a row per project — its switch saved at once, its name with
  its base branch, Tickets, Documentation, Logs, "Not set" and "Not in your folder" in grey —, the
  whole row a link to `/settings/projects/:id`; `/settings/projects` opens on the first.
- The detail pane: the project's state and place, what git told, then its form — Tickets,
  Documentation, **Logs and git** (the base branch from the code host's branches, not a plain
  select), Follow comments —, **Discard** and **Save**.
- A cell that needs the member keeps its words with the needs-you glyph. **Leaving with changes
  asks** (Discard or Keep editing); the edits survive a sheet closed.

### Settings › Connectors

- **Add a connector**, a menu: **Your own MCP server**, **A tracker site**, each a dialog.
- The rows in their group — Tickets, Code host, CI, Logs, Documentation, Other —, each with its name,
  what it is for, and its state with its glyph: Connected, Expires in N days, Refused on …, Expired on
  …, Authorized in `<account>`, Not connected, Not checked.
- `/settings/connectors` opens on the first that blocks runs, else the first.
- The detail pane: **Blocks your runs** (`AskCard`) for a credential refused or expired, with the
  projects that use it; the choice **Authorized in `<account>`** / **Credential stored here**; its
  fields — the URL when it has one, the secret always empty with its last characters as its
  placeholder, the expiry; no label —; its facts (Used by, Last test, Account, Tools); one footer:
  Remove (or Delete connector, for one added by hand), Discard, Test (while no new secret is typed),
  and the one button — **Test and connect**, **Test and replace** or **Save**: a typed credential is
  tested before it is stored. Leaving with changes asks.

### Settings › This machine

- The page answers *Does my machine work, and what may my agents do there?*, in one column: the
  machine's state in its heading with the sessions running, its name and version, **Pause**; under it, in
  Tillerly Desktop, setting rows — **Variables** (by name, a value never shown), **Confirmed commands**,
  **Notifications**, **Sandbox** (one closed line of counts), **Logs**. What opens the sandbox wider is
  confirmed in the application's own dialog.
- In a browser: the state, and where its settings are.
- **Pair another machine** and **Revoke** are there with a service shared by an organization only;
  **Pair another machine** is a row that opens on a click.
- **No slots**: Work's Agents list them. **No readiness list**: no capability is needed yet, so it
  would be empty. **Checks** is the Builder ticket's tab alone.

### Settings › Worktrees

- The worktrees of the machine as it last listed them, **Refresh**, and in the detail pane the one
  chosen at `/settings/worktrees/:id` — none until one is —: its path, facts, whether it is safe to
  delete, **Open the ticket**, **Delete the worktree** (asking first).

### Settings › Harness

- Setting rows, saved as they change: **Harness** (radio cards, "found on <machine>", one not built
  yet "Coming soon" and disabled; its readiness, **Check now** and the CLI's path), **Account**,
  **Models** (a switch each, **Make default** or **Default**, the default's switch locked), **Tickets
  worked at once** (a stepper with pips up to the organization's limit, one fewer asking first).
- The detail pane, **Plan usage and cost**: the plan's windows, then the cost of today and of the
  **last 7 and 30 days** (rolling, not a calendar week and month), the last 7 days by agent, the
  total since the start under the bars.
- The organization's limit is on Organization settings, not here.

### Settings › Teams

- The header's line (the organization, its members, its teams); a filter of **All** and each team
  with its count, in `?team=`; **New team** for an organization admin; with a team chosen, **Rename**
  and **Add a member**.
- Members as rows: initials, name (*(you)*; *Deactivated* last), email, their teams, the role the
  row says, their Runner.
- The member chosen at `/settings/teams/members/:id`, else the first: **Role in the organization**
  (a select, for an organization admin), a row per team with its role and **Remove**, **Add to a
  team** — the picture's one Team and one Role do not fit a member of several teams (D50) —, what
  they are doing (Runner, enabled projects, active Builder tickets, **cost of the last 7 days**,
  last active; D147), **Password link** and **Deactivate** for an organization admin on another
  member. No **Reassign their work**: a Reassign is a plan's (D59).
- Invitations: **Copy link** and **Revoke** (`CONTEXT.md`'s word, not *Withdraw*), asked first; the
  form with the API's fields, whose invitation has its link copied at once with a toast.

### Organization settings

Not drawn. Setting rows as Harness's, in the main pane, no detail pane: **Log retention** (an
admin's select; a member reads its sentence) and **Tickets worked at once**, an admin's, on a
`Stepper` up to the product's most — raising sent at once, lowering asked first.

### Sign in, Join and the pages outside the frame

- `AuthSplit`, one template for `/sign-in`, `/join`, `/password` and the two gates (*Who you are
  could not be read*, *Not in an organization yet*): the product's half — the helm mark and the
  name, *Hand off the work. Keep the decisions.*, *Agents run in your OS sandbox, on your machine.*
  —; the page's title, what it asks and its form on the other, 360 px at most, its primary button as
  wide as the form.
- The product's half is inverted (`inverse`): black in the light theme, white in the dark.
- Sign in adds a line on a forgotten password, the one way back in (D115).

### The control panel, and Page not found

- The control panel (`/admin`, D178) keeps its frame and its tables, restyled: the frame's header
  52 px, the pages flush under it; an organization's page reached by a trail, *Organizations /
  Acme* (`Trail`); People, Teams and Open invitations each a section label with its count.
- **Page not found** is the `Page` header and an `EmptyState` in the main pane, the address asked in
  mono, and one way back by the frame it is in: **Go to Work** from a team, **Go to Teams** from none
  (D51), **Go to the organizations** in the control panel.

## What the pictures show that is not built

The API does not keep the data, or keeping it needs an endpoint or a change of what an agent may
do: each is a decision of its own, decided before it is built.

| Screen | Its picture shows, and the dashboard does not |
| --- | --- |
| Work | A human action's kind, title and answers: the title is its message's first line. A resolver that stops asks its questions through `ask_questions`, answered in Work (D159); the other human actions keep their message |
| Builder · ticket | The **Changes** tab, its files and its diff; the activity stream as structured events; the sandbox's unit tests as a check; the session's worktree; the composer; the ticket's cost; a colleague's name on a sidebar row |
| Start Workflow | The description's excerpt |
| Triage | Each bug's error count and title, the window, the errors read; a connector's "Paused" state |
| A session's page | The worktree |
| Settings › Connectors | The sessions a credential blocks (the projects that use it are said instead); a credential's label |
| Settings › This machine | **Readiness** |
| Settings › Worktrees | A worktree's last session and its sandbox; **Merged** among a worktree's states |
| Settings › Harness | The organization's limit (on Organization settings); This week and This month (rolling 7 and 30 days) |
| Settings › Teams | **Reassign their work**; the one Team and one Role of a member |
| Every page | Search in the ⌘K palette |

## Open questions

None.
