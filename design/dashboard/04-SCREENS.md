# Screens

For each screen: the reference files, the three panes, the states and the actions, as the design drew them. What was decided after — the routes, the words, what a screen leaves out of its picture — is in [`06-DECISIONS.md`](06-DECISIONS.md), screen by screen: where the two differ, `06-DECISIONS.md` holds.

Every screen also needs its **loading**, **empty** and **error** states through the existing "four states of a query" organism. Empty-state copy is given where the design decided it.

---

## 01 Work — `/work` (home)

Ref: `01-work`

| Pane | Content |
|---|---|
| Sidebar list | **Agents**: one row per slot of the member's Runner (Resolver 1…N, Planner, Triage): glyph, name, what it is doing. A row links to its run |
| Main | Header: "Work" · "N need you". `ProblemBanner` when something blocks the agents (it is the banner above every page: render it in `AppShell`, under the header of any screen). **Needs you**: every open human action as a `ListRow` (title, `KEY · who asks`, age). **Your tickets**: key, summary, `StepRail` (row size), current Step, linking to the Builder |
| Detail | The selected human action: `KEY · ticket summary`, title, `AskCard` (who asks, the ask, primary + secondary action), `FactList`, and a **Mark as done** toggle |

- Ticking "Mark as done" strikes the row and removes it from the count. "Show done" (a `Switch` in the section label) lists the done ones, loaded by pages.
- Primary actions by kind of human action: open a PR → **Open PR** (opens the code host); reply to a reviewer → **Copy the reply**; decision → the two answers as buttons; groom a bug → **Start Workflow**.
- Empty: "Nothing waits for you." Detail then shows the first of "Your tickets".

## 02 Builder · ticket — `/builder/:id`, `/builder` selects the first that needs you

Ref: `02-builder-ticket`

| Pane | Content |
|---|---|
| Sidebar list | Builder tickets in three groups: **Needs you**, **Working**, **Waiting on others** (collapsed after 2–3 with "N more"). Row: glyph, summary, `KEY · Step`. Bottom: **Start Workflow** (outline, full width). Active / Done / Declined as a filter in the group header menu |
| Main | Header block: summary, `KEY · repository · cost`, then `StepRail` (header size, 7 labels). `ActivityStream` of the current attempt. `AskCard` when the ticket waits for the member. `Composer` ("Steer Resolver 1…") with "Open the run →" |
| Detail | `DetailTabs`: **Changes** (file list + `DiffView`), **Checks** (unit tests in the sandbox, CI provider build, QA), **Run** (`FactList`: agent, sandbox, destinations, worktree, cost) |

- The ask and its primary action follow the Step that waits: Pull request `needs_you` → **Open PR**; decision on a review → the answers; CI `failed` → **Fix the build**; QA → **QA Done**; Plan → **Implement**.
- **Cancel** the ticket is in a `DropdownMenu` on the header, with an `AlertDialog` that says what is left as it is (branch, PR, tracker status).
- Clicking a Step label shows that Step's attempt in the stream.
- Empty Builder: `Empty` with "No ticket in the Builder yet." and **Start Workflow**.

## 03 Builder · Start Workflow — `/builder/start`, a ticket chosen at `/builder/start/:key`

Ref: `03-builder-start-workflow`

| Pane | Content |
|---|---|
| Sidebar list | Filters: **Repository** (checkboxes with counts), **Sprint** (single choice: All, active, next, Backlog) |
| Main | Breadcrumb "Builder / Start Workflow" · "Showing N of M". Search input (key or summary). Rows: key, summary, type, repository, sprint. 25 per page, Load more. Footnote: read from the tracker with each project's ticket filter |
| Detail | Selected ticket: `KEY · type · sprint`, summary, description excerpt, **Starts in** (`Select` of the enabled projects it can start in, the ones whose filter read it first), what happens next (3 lines), **Start Workflow** (primary, full width, pinned bottom) |

- A site that cannot be read is named in a `ProblemBanner`; the other sites are still listed.
- Epics and tickets already in the Builder are not listed.

## 04 Plans · plan — `/plans/:id`, `/plans` selects the first that needs you

Ref: `04-plan`

| Pane | Content |
|---|---|
| Sidebar list | Plans grouped: **Needs you** (open questions, ready to publish, partly published), **Planning**, **Implementing**, **Done**. Row: glyph, title, one line of state. Bottom: **New plan** |
| Main | Header: title · `repositories · planner cost`. Reading column (max 680): the brief, each planner turn, and the open `QuestionGroup`s (1–3 per turn). Footer bar: hint left, **Send N answers** right |
| Detail | `DetailTabs`: **Tickets** (`BlockingChain`: T1…Tn, repository, type, "blocked by"), **Docs** (ADR drafts, domain terms), **Details** (repositories, publishes in, epic, turns, cost). Footer: **Publish …** (primary; disabled while questions are open) and the line "Nothing reaches your tracker or your docs before you publish." |

- The recommended answer is preselected and shows its why. "Another answer" is a free text row.
- After publish the footer button becomes **Implement**; partly published shows **Publish again** and names what failed.
- Drafts are editable in place in the Detail pane (title, text). Deleting a draft confirms.
- New plan: the Main pane shows a single `Textarea` for the brief and a multi-select of repositories.

## 05 Triage — `/triage`

Ref: `05-triage`

| Pane | Content |
|---|---|
| Sidebar list | **Past triages**, newest first: glyph, project, `when · result`. Load more. Bottom: **New triage** |
| Main | Header: "Triage". `DataRows` of the enabled projects: name + its Logs connector, **Schedule** (`Segmented`: Off / 6 h / 12 h / 24 h), **Now** (glyph + text). A project without a Logs connector shows the control disabled and says why |
| Detail | The selected triage: when and trigger, the bugs it filed (key, error count, summary, **Start Workflow**), `FactList` (window, errors read, cost), "Open the run", "Delete this triage" (quiet, confirms) |

- New triage opens a small `Dialog`: choose the project, confirm.
- The schedule saves on change (optimistic, toast on failure).

## 06 Run — `/runs/:id`

Ref: `06-run`

| Pane | Content |
|---|---|
| Sidebar list | The runs of the same ticket or plan, newest first |
| Main | Breadcrumb to the ticket · status pill (`Badge` default while running) · **Stop** (outline; confirms). Filter `Segmented`: All / Tool calls / Failures. `LogView`: what the agent said in sans, tool calls in mono with their main argument, failures in weight 600, API retries |
| Detail | `FactList`: trigger, harness, sandbox, worktree, started, cost. **Destinations** (`DestinationsTable`) with "Hosts logged. Content never." and the reason of a refusal. Log retention line |

- The log loads all its lines, a thousand per request; it follows the tail while the run is live.
- A blocked run shows its **blocked reason** in a `ProblemBanner` phrased as what to fix.

## 07 Sign in — `/sign-in` (and `/join`)

Ref: `07-sign-in`

Two halves: black panel with the logo and the claim; white panel with email, password, **Sign in**. `/join` reuses it with name + password fields and the invitation's organization. Under 760 px the black panel becomes a short header.

---

## Settings

All five share the Sidebar list **You**: Projects, Connectors, Runner, Harness · **acme**: Teams. A square glyph marks a section with a problem. Organization admins also see organization settings (see `06-DECISIONS.md`).

### 08 Projects — `/settings/projects`

Ref: `08-settings-projects`

| Pane | Content |
|---|---|
| Main | Header: "Projects" · "N enabled of M". **Source of the projects** (`Segmented`: Your folder / Your code host) with its field: the repositories folder + **Save and list repositories**, or **Import repositories**. `DataRows`: enable `Switch`, repository + base branch, Tickets, Documentation, Logs ("Not set" in gray) |
| Detail | Configure the selected project: **Tickets** (connector, project key, label), **Documentation** (ADR index URL, domain model page URL), **Logs and git** (Logs connector, base branch), **Follow comments** (`SwitchRow`). `FormFooter`: Discard / **Save** |

- The enable switch saves at once. The form saves with **Save**; leaving with changes asks.
- A project not present in the folder any more is shown gray with "Not in your folder".

### 09 Connectors — `/settings/connectors`

Ref: `09-settings-connectors`

| Pane | Content |
|---|---|
| Main | Header: "Connectors" · **Add a connector**. Rows grouped by role: Tickets, Code host, CI, Logs, Documentation, Other. Row: name, what it is for, glyph + status ("Connected", "Expires in 12 days", "Refused on 12 Nov", "Authorized in the harness", "Not connected") |
| Detail | The selected connector. A refused or expired credential shows an `AskCard` "Blocks your runs" with what waits. Stored credential: URL field when it has one, secret (`type="password"`, placeholder = its hint), label, expiry. Authorized in the harness: one sentence, no fields. `FactList`: used by, last test, account. `FormFooter`: **Remove** (quiet, confirms) · **Test** (while no new secret is typed) · primary (**Save**, **Test and replace** or **Test and connect**: the typed credential tested before it is stored) |

- A secret is never returned once stored: the field is always empty with the hint as placeholder.
- Expiring = within 14 days of its expiry date.

### 10 Runner — `/settings/runner`

Ref: `10-settings-runner`

| Pane | Content |
|---|---|
| Main | Header: "Runner". Status block: machine name, online/offline, paired date, resolvers busy, queued, **Revoke** (confirms: it ends what the Runner runs). **Readiness** checklist. **Slots** (each links to its run). **Worktrees** (`DataRows`: path, branch, git state) |
| Detail | Selected worktree: path, `FactList` (branch, git state, last session), a line that says whether it is safe to delete, **Open the ticket**, **Delete the worktree** (confirms). Below, pinned: **Pair another machine**: two steps and the code input + **Pair** |

- Not paired yet: Main shows only the pairing steps, large, with the code input; no Detail pane.
- Offline: the status block shows the square glyph and the blocked reason ("start it on that machine").

### 11 Harness — `/settings/harness`

Ref: `11-settings-harness`

| Pane | Content |
|---|---|
| Main | Setting rows (title + hint left, control right, hairline between): **Harness** (radio card), **Account** (`Segmented`: Claude account / API key, with its state or its key field), **Models** (enable `Switch` + **Make default** / "Default" per model), **Tickets worked at once** (stepper 1…organization limit, with pips) |
| Detail | **Plan usage** (session and week: percentage, bar, reset) or, with an API key, "An API key has no plan limits." **Cost**: today, week, month, and the week by agent |

- The default model cannot be turned off. Every setting saves on change.

### 12 Teams — `/settings/teams`

Ref: `12-settings-teams`

| Pane | Content |
|---|---|
| Main | Header: "Teams" · org summary. Team filter (`Segmented`) + **New team**. Members `DataRows`: avatar + name + email, team, role, Runner state. **Invitations**: pending ones with **Copy link** and Withdraw; then the form (email, team, role, **Create invitation**) |
| Detail | Selected member: avatar, name, email, team and role `Select`s, `FactList` (Runner, enabled projects, active tickets, cost this week, last active). Footer: **Reassign their work** · **Deactivate** (confirms) |

- A team admin sees and manages only their team; controls they may not use are not rendered (the API still refuses).
- No email is sent: after **Create invitation** the link is copied and a toast says so.
