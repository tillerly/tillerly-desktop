# Outcomes

> **Owns** what the agents delivered over any range of days, for the organization, a team or a member (D149): `GET /api/outcomes`, the North Star — tickets merged through the Builder — with the volume and the guardrails, the period asked beside the previous one, bucketed by day, week or month in the viewer's time zone, how each figure is defined and computed when read, and who reads whose; and the page `/outcomes` that shows them — tiles, the chart of the one chosen, the breakdown — over any days chosen, everything in its URL.
> **Depends on** [builder](builder.md), [runs](runs.md), [delivery](delivery.md), [domain-events](domain-events.md), [tenancy](tenancy.md), [persistence](persistence.md), [app-shell](app-shell.md), [server-state](server-state.md), [api-boundary](api-boundary.md), [design-system](design-system.md).
> **Depended on by** none yet.

Tillerly's North Star — tickets taken to merge through the Builder —
and its guardrails, read from the rows the other contexts keep, never stored apart: a
module above the contexts, as the members' activity is ([teams](teams.md)), asking each owning module
through its exported service. Its decisions are D149, D150 and D151.

## The API

| Route | Answers | Refusals |
| --- | --- | --- |
| `GET /api/outcomes?scope=&id=&from=&to=&bucket=&tz=` (`OutcomesController`) | `OutcomesView` ([`outcomes.validators.ts`](../apps/api/src/outcomes/outcomes.validators.ts), a schema, D177): `subject` (`kind`, `id`, `name` — null for the organization, whose name is `GET /api/me`'s); `bucket`, `tz`; `current` and `previous`, each `{ from, to, totals, series }`, `series` one point per bucket `{ start, figures }`, every bucket there even when empty, the first one's `start` before `from` when the period does not begin on a Monday or a month's first; `breakdown`, the organization's teams or a team's members, each `{ subject, figures }` over the current period, the one that spent most first; `runnerWaitSince`, when the organization's first `RunBlocked` was written (D150); `historyFrom`, the organization's first day in the viewer's time zone (`OutcomeDaysUtils.dayIn` of its `createdAt`), where the page's All time begins | `400 REQUEST_REJECTED` (`outcomesQuerySchema`): a day that is no calendar day, `from` after `to`, a day bucket over `MAX_DAY_POINTS` (366) days, a time zone that is not IANA, a team with no `id`; `404 TEAM_NOT_FOUND`, `404 MEMBER_NOT_FOUND` for one not of the organization; `403 OUTCOMES_NOT_ALLOWED` for what the viewer may not read |

`scope` is `organization`, `team` (by `id`) or `member` (by `id`, or the viewer with none). `from` and
`to` are calendar days, both included, one day being a period of its own; `bucket` is `day`, `week`
(from its Monday) or `month`; `tz` is the viewer's IANA time zone, the browser's.

The figures (`OutcomeFiguresView`), the same for a period, a bucket and a row: `spentUsd`,
`spentOnMergedUsd`, `spentByAgent` (`OUTCOME_AGENTS`, each agent always there), `sessions`, `merged`,
`pullRequestsMerged`, `timeToMergeMedianMs`, `costPerMergedTicketUsd`, `followUpsPerTicket`,
`humanActionsPerTicket`, `interruptedSessions`, `runnerWaitMedianMs`. A figure per merged ticket, and a
median, is `null` when there is nothing to divide or rank: the page shows "—", never 0.

## Who reads whose

`OutcomesAccessUtils`, a rule table — a team or a member of no organization's is not found before
anything is refused — and the scope each kind counts, as **stays**: a member counted in a group from
one instant to the next (`MemberStay`, either end open), the group `TOTAL_GROUP` for the subject's
own figures and each breakdown row's id for its row.

| Scope | Who | Its stays | Its rows |
| --- | --- | --- | --- |
| `member` | themselves; an admin of the organization | the member's whole history | none |
| `member` | an admin of a team they were ever in | their stays in the teams the viewer administers (D151) | none |
| `team` | its admins; an admin of the organization | its members' stays in it, open or closed (D151) | a member each who was ever in it |
| `organization` | an admin of the organization | every member's whole history, deactivated ones included | a team each, counting its stays |

## The figures

Every fact is placed by PostgreSQL in its period — the current one, or the previous one of the same
length just before it — and in its bucket, the first day of its day, week or month in the
viewer's time zone (`date_trunc(bucket, at AT TIME ZONE tz)`, [`PeriodSqlUtils`](../apps/api/src/prisma/utils/period-sql.utils.ts)). A week's bucket that holds days of both periods counts in each only its own days. Then each fact
counts in every group its member was in at its instant — once per group, though two stays of a group
hold it.

- **The sessions' spend** (`RunQueriesService.spendWithin`): grouped by PostgreSQL by group, period,
  bucket and agent, and over each period (`GROUPING SETS`), on `runs (tenant_id, finished_at)`:
  what they cost, how many, how many were interrupted — ended by `RUN_ENDINGS.interrupted`,
  `runnerStopped` or `runnerRevoked` (`INTERRUPTED_ENDINGS`), never by their harness. The one read that
  can count hundreds of thousands of rows, so the only one PostgreSQL sums.
- **A merged ticket** (`BuilderService.mergedWithin`): a Builder ticket whose `merge` Step is
  `done`, at that Step's `finished_at`, counted for its owner **now** (after a Reassign the work is
  theirs). Its **time to merge**: from its start (`builder_tickets.created_at`) to its merge; a
  period's is the median of the tickets merged in it.
- **What a merged ticket cost, over its whole life** (`OutcomeFiguresUtils.ledgerOf`), in
  its merge's bucket: the sessions of its own plan — its planner's, its publisher's, and its
  resolver's on that plan's ticket —, of the planned ticket it is (never the planner or publisher of a
  plan of Plans, shared by its tickets), and those following up its key; its follow-up sessions
  and the human actions of its key. Beside the cost per merged ticket, the period's whole spend
  and `spentOnMergedUsd`, so that the waste shows.
- **A pull request merged** (`DomainEventsService.ticketMergesWithin`): a ticket of Delivery
  whose `TicketStatusChanged` said `merged`, the triage's included, counted for the ticket's owner now
  (`TicketQueriesService.ownersOf`); one whose ticket is gone counts for no one.
- **The wait for an offline Runner** (D150, `DomainEventsService.waitsWithin`): from a `RunBlocked`
  coded `runner_offline` whose run's block before it was not one — two in a row are one wait — to the
  run's next block of another code, else its `started_at`, else its `finished_at`
  (`RunQueriesService.spansOf`); a run still waiting is not counted yet, a Runner not paired is a setup,
  not a wait, and a Runner `runner_connecting` — its first minute after a pairing — is not a
  laptop closed: its wait counts from the `RunBlocked` that turns it `runner_offline`. Only the `RunBlocked` are read: one `RunStarted` and one `RunFinished` per session would
  be most of the outbox.

```mermaid
sequenceDiagram
  participant W as Dashboard
  participant C as OutcomesController
  participant S as OutcomesService
  participant T as TeamsService / MembersService
  participant R as RunQueriesService
  participant B as BuilderService
  participant E as DomainEventsService
  participant K as TicketQueriesService / HumanActionsService
  W->>C: GET /api/outcomes?scope=&id=&from=&to=&bucket=&tz=
  C->>S: get(viewer, query)
  par who may read what
    S->>T: list, staysOf, members
  end
  Note over S: OutcomesAccessUtils: 404 / 403, the stays; OutcomeDaysUtils: the window
  par each placed in its period and bucket by PostgreSQL
    S->>R: spendWithin(window, stays) — grouped
    S->>B: mergedWithin(window)
    S->>E: ticketMergesWithin, waitsWithin, firstNamed
  end
  par
    S->>R: ofBuilderTickets(the tickets of the scope), spansOf(the runs that waited)
    S->>K: countsByKey(their keys), ownersOf(the pull requests' tickets)
  end
  Note over S: OutcomesMapper: the events of members; OutcomeFiguresUtils: the cells, the figures
  S-->>W: OutcomesView
```

**The days** (`OutcomeDaysUtils`): calendar days carry no time zone, so their arithmetic is at UTC
midnight — the previous period's days, the first day of every bucket of each period —, and only
PostgreSQL places an instant in a day of the viewer's (`PeriodWindow`: `previousFrom`, `currentFrom`,
`to` the day after the last, `tz`, `bucket`).

## The page

`/outcomes` (D149), in the sidebar after the Triage,
loaded when opened: its charts (recharts) and its calendar (react-day-picker) are its own (D152,
`pages.tsx`'s `lazy`). Its question: what did the agents deliver over these days, at what cost, and is
it getting better? Nothing to do there but read.

- **The URL holds everything** (`search.ts`): `/outcomes?scope=&id=&from=&to=&bucket=&metric=&view=&previous=`.
  What it does not name, or names wrongly, is the default: the viewer, the last 30 days by
  day, Spent on a chart, no previous period. A period after today falls back on it, Day over 366 days
  on the period's own granularity, a team with no id on the viewer. A control replaces the history's
  entry; a breakdown's row is a link, a page of it.
- **The head**: whose figures (`ScopeSelect`, `scopes.ts`: **Me**; the organization and every team for
  its admin; the teams a team's admin administers; the member opened from a row, named as the scope
  shown), the period (`PeriodPicker`: the presets and the Calendar in range mode, opened on the
  period shown, a click starting another — its first day alone is one day —, **Show these days**;
  All time waits for `historyFrom`), the granularity (`BucketChoice`, a `Segmented`: chosen from the
  period by `bucketFor` — 31 days by day, 183 by week, beyond by month —, Day disabled over 366 days
  with why beside it). A period is named by its preset, one day by its date, else its two days.
- **The tiles** (`OutcomeTiles`, a group of toggle buttons): each figure of `OUTCOME_METRICS`, its total
  and its change on the previous period (`changeOf`): its arrow green or red when better or worse for
  it (`metrics.ts`'s `better`, the words saying it too), grey for Spent and Sessions; no
  change when either figure is missing or the previous one is 0. The wait for an offline Runner says
  since when it is measured, or that it is not yet (`figures.ts`). Pressed, a tile is the chart's.
- **The chart** (`OutcomeChartSection`): its title by the granularity; **Previous period** draws the
  previous period's points dashed, by their place; **Chart** or **Table** (`OutcomePointsTable`). Spent is
  stacked by agent in the theme's `--chart-*` colours, the legend and the tooltip in the agents' fixed
  order (`seriesRankOf`), never alphabetical.
- **The breakdown** (`OutcomeBreakdown`): the organization's teams or a team's members, each figure a
  column — short heads, the tiles saying them whole —, sorted by Spent and by any column pressed, a
  figure missing last; the name a link to its scope over the same days.
- **States**: the tiles' and the chart's places kept while the first figures are read
  (`OutcomesSkeleton`); a period where nothing happened says so and offers longer ones (`QuietPeriod`);
  a refusal in the API's words (`Async`'s `ErrorNotice`); the stale line when a refresh failed. Another
  period keeps the figures shown until its own arrive (`keepPreviousData`); they are read again at
  `SLOW_MS`.

```mermaid
flowchart LR
  URL["the URL: scope, id, from, to,<br/>bucket, metric, view, previous"] -->|searchOf, today| S[OutcomesSearch]
  S -->|"queryOf + the browser's tz"| Q["useOutcomes:<br/>GET /api/outcomes"]
  Q --> V[OutcomesView]
  V --> T["tiles: totals, changeOf"]
  V --> C["chart or table: pointsOf"]
  V --> B["breakdown: sortedRows"]
  B -->|"a row: paramsWithScope"| URL
  H["the head: scope, period,<br/>granularity"] -->|"paramsWith…, replace"| URL
  T -->|"a tile: metric"| URL
```

## Where it lives

| File | Role |
| --- | --- |
| [`apps/api/src/outcomes/outcomes.module.ts`](../apps/api/src/outcomes/outcomes.module.ts), [`outcomes.controller.ts`](../apps/api/src/outcomes/outcomes.controller.ts) | The module, beside the modules it reads (Builder, Runs, Teams, Work, Members), and the route |
| [`apps/api/src/outcomes/outcomes.service.ts`](../apps/api/src/outcomes/outcomes.service.ts) | `get(viewer, query)`: the access and the stays, the window, the facts — one read each, in three rounds —, the view |
| [`apps/api/src/outcomes/outcomes.mapper.ts`](../apps/api/src/outcomes/outcomes.mapper.ts) | The facts as events of a member at an instant (`toMergedEvents`, `toPullRequestEvents`, `toWaitEvents`); `toView`: each period's totals and points, the breakdown |
| [`apps/api/src/outcomes/outcomes.validators.ts`](../apps/api/src/outcomes/outcomes.validators.ts), [`.types.ts`](../apps/api/src/outcomes/outcomes.types.ts), [`.interface.ts`](../apps/api/src/outcomes/outcomes.interface.ts), [`.errors.ts`](../apps/api/src/outcomes/outcomes.errors.ts), [`.constants.ts`](../apps/api/src/outcomes/outcomes.constants.ts) | The contract: the query, the view, `OUTCOMES_NOT_ALLOWED`, `MAX_DAY_POINTS`, `TOTAL_GROUP`, `OUTCOME_AGENTS`, `INTERRUPTED_ENDINGS`, `OFFLINE_WAIT` |
| [`apps/api/src/outcomes/utils/outcomes-access.utils.ts`](../apps/api/src/outcomes/utils/outcomes-access.utils.ts) | Who reads whose: a rule table, then the subject, its stays and its rows |
| [`apps/api/src/outcomes/utils/outcome-days.utils.ts`](../apps/api/src/outcomes/utils/outcome-days.utils.ts) | The window and each period's days and buckets |
| [`apps/api/src/outcomes/utils/outcome-figures.utils.ts`](../apps/api/src/outcomes/utils/outcome-figures.utils.ts) | The ledger of each merged ticket, the facts of the scope, the cells a fact counts in, a cell's figures and its medians |
| [`apps/api/src/prisma/utils/period-sql.utils.ts`](../apps/api/src/prisma/utils/period-sql.utils.ts) | The SQL of a window ([persistence](persistence.md)), which the owning modules' repositories write their reads with |
| [`apps/web/src/features/outcomes/OutcomesPage.tsx`](../apps/web/src/features/outcomes/OutcomesPage.tsx), [`pages.tsx`](../apps/web/src/features/outcomes/pages.tsx), [`paths.ts`](../apps/web/src/features/outcomes/paths.ts), [`index.ts`](../apps/web/src/features/outcomes/index.ts) | The page and its wiring; its descriptor, loaded when opened; `/outcomes`; the barrel |
| [`apps/web/src/features/outcomes/api.ts`](../apps/web/src/features/outcomes/api.ts), [`keys.ts`](../apps/web/src/features/outcomes/keys.ts), [`queries.ts`](../apps/web/src/features/outcomes/queries.ts), [`use-outcomes-search.ts`](../apps/web/src/features/outcomes/use-outcomes-search.ts) | `getOutcomes`; `outcomesKeys.view(query)`; `useOutcomes` (`SLOW_MS`, the previous figures kept); the URL's search and its change |
| [`apps/web/src/features/outcomes/search.ts`](../apps/web/src/features/outcomes/search.ts), [`periods.ts`](../apps/web/src/features/outcomes/periods.ts) | The URL read and written (`searchOf`, `paramsOf`, `paramsWith…`, `queryOf`); the presets, the granularity of a period, the calendar's days and the viewer's |
| [`apps/web/src/features/outcomes/metrics.ts`](../apps/web/src/features/outcomes/metrics.ts), [`change.ts`](../apps/web/src/features/outcomes/change.ts), [`figures.ts`](../apps/web/src/features/outcomes/figures.ts), [`tones.ts`](../apps/web/src/features/outcomes/tones.ts) | The figures — what each reads, how it is written, which way is better —; a change and its tone; a tile's hint and a quiet period; the change's arrow and colour |
| [`apps/web/src/features/outcomes/chart-data.ts`](../apps/web/src/features/outcomes/chart-data.ts), [`breakdown.ts`](../apps/web/src/features/outcomes/breakdown.ts), [`scopes.ts`](../apps/web/src/features/outcomes/scopes.ts), [`labels.ts`](../apps/web/src/features/outcomes/labels.ts) | The chart's points, series, colours and order; the breakdown's columns and sort; the scope menu; the words of each |
| [`apps/web/src/features/outcomes/components/`](../apps/web/src/features/outcomes/components/) | `OutcomesControls` (`ScopeSelect`, `PeriodPicker`, `BucketChoice`), `OutcomesFigures` (`OutcomeTiles`, `OutcomeTile`, `FigureChangeLine`; `OutcomeChartSection`, `OutcomeChart`, `TooltipFigure`, `OutcomePointsTable`; `OutcomeBreakdown`), `QuietPeriod`, `OutcomesSkeleton` |
| [`apps/web/src/lib/i18n/en/outcomes.ts`](../apps/web/src/lib/i18n/en/outcomes.ts), [`apps/web/src/mocks/fixtures/outcomes.ts`](../apps/web/src/mocks/fixtures/outcomes.ts) | Its words; the views of its tests |

What it reads of the other modules, each through its exported service:
`BuilderService.mergedWithin` ([builder](builder.md)), `RunQueriesService.spendWithin`,
`ofBuilderTickets` and `spansOf` ([runs](runs.md)), `HumanActionsService.countsByKey` and
`TicketQueriesService.ownersOf` ([delivery](delivery.md)), `DomainEventsService.ticketMergesWithin`,
`waitsWithin` and `firstNamed` over the index `domain_events (tenant_id, name, created_at)`
([domain-events](domain-events.md)), `TeamsService.list` and `staysOf`, `MembersService.namesIn` (the tenant's members by name, no role)
and `TenantsService.createdAtOf` (where the history begins) ([tenancy](tenancy.md)) — the last two
because a person's own tenant has no organization's row and no organization role: reading either,
Outcomes would answer `500` there.

## Gotchas

- **A person's own tenant has Outcomes too**: no team and one member, its owner. What the
  service reads of the tenant must hold for both kinds — never an organization's row nor a role —:
  `crossed` cases of the people's isolation spec try `GET /api/tenants/:tenantId/outcomes` there.

- **Computed when read, so the past moves.** A ticket reassigned counts for its new owner in every
  period, and a correction of a row changes the days behind it. Nothing is stored apart.
- **A team's history begins with D151**: a member who left a team before its stays were kept left no row,
  and every stay there then begins at its row's `created_at`.
- **The viewer's time zone decides the day.** Two people in different time zones read different
  days for the same session at midnight; the bucket's `start` is a day of the viewer's.
- **The first bucket can start before the period**, and hold only the period's own days: a week from
  a Wednesday starts on its Monday, its Monday and Tuesday counted in the previous period.
- **The waits begin with D150.** No `RunBlocked` is written before it: the earlier days have
  no wait, and `runnerWaitSince` says from when.
- **The follow-ups are all kinds**: a fix of the build counts as a review would.
- **A ticket's cost includes sessions before the period**: its whole life lands in its merge's bucket,
  so `spentOnMergedUsd` can exceed `spentUsd`.
- **The organization's rows need not add up to its total.** A member in two teams counts in both rows,
  one in none in no row, and every member counts in the total.
- **The page's days are the browser's.** The calendar (react-day-picker) works in local dates, and
  `dateOfDay`/`dayOfDate` turn them into calendar days by their local fields, never through
  `toISOString`, which would move a day east of UTC to the day before; `calendarDay` writes a day in
  UTC for the same reason.
- **The previous period's points are matched by their place**, not their date: by week or month its
  buckets need not fall on the same weekday or day of the month, and one period can have a bucket more.
- **A period named All time is not one day**: on the organization's first day, today alone would be
  All time; one day is always named by its date.
- **A merged ticket is read for the whole organization** and kept for the scope's members in the
  API (`ofScope`): the organization's merges are few beside its sessions, which PostgreSQL groups.

## Against the standards

- **One ternary chooses a scope's stays** — `OutcomesAccessUtils.memberScopeOf`, the whole history or
  the administered stays — and the mapper's events keep a presence ternary each (`toPullRequestEvents`,
  `toWaitEvents`) → a table of the member's scope by who reads it, once a third way exists.

- **The tiles are the row of stat cards `ui-ux.md` bans** (the `react-frontend` skill's) — decided so: each is a control
  that charts its figure and carries a change computed on the previous period, not a decoration.

## Tests

- [`outcome-days.spec.ts`](../apps/api/test/outcomes/outcome-days.spec.ts): a week and its previous one, one day alone, weeks from their Mondays, months across a year end, a leap February; an instant's day in Rome and in UTC (`dayIn`).
- [`outcome-figures.spec.ts`](../apps/api/test/outcomes/outcome-figures.spec.ts): the ledger of a started ticket and a planned one — the shared planner left out —; a period's figures, its split by agent, its medians, per ticket; an empty bucket's nulls; the groups a fact counts in, once each, and a member of no stay in none; the facts of the scope.
- [`outcomes-access.spec.ts`](../apps/api/test/outcomes/outcomes-access.spec.ts): a member's own whole history, a member by a team's admin on their days in the team, a team's stays and rows, the organization's, each refusal and each not found.
- [`outcomes.spec.ts`](../apps/api/test/integration/outcomes.spec.ts), the service over the real repositories on a migrated PostgreSQL database: two tickets merged on a Tuesday, a week by day with its pull request, time to merge and wait, the previous week empty; a period from a Wednesday by week; a session at 23:30 UTC on Rome's and UTC's days; a team a member left on Monday morning; the organization; a member refused the rest; the organization's first day in Rome (`historyFrom`). (Its human actions' repository is built with `OptionalUtils`, D159.)
- [`statement-budget.spec.ts`](../apps/api/test/budget/statement-budget.spec.ts): 700 days of an organization of 5 members — 140,000 sessions with their events, 2,800 merges, 7,000 waits — read by week in as many statements as one week, within `OUTCOMES_BUDGET_MS` (500 ms on the development machine, about 190 measured).
- [`people.isolation.spec.ts`](../apps/api/test/isolation/people.isolation.spec.ts): the route as a door, the viewer's own naming nobody and another organization's team or member answered as a missing one.
- [`e2e/tests/outcomes.spec.ts`](../e2e/tests/outcomes.spec.ts), on the stack: a ticket merged now counted today in the member's last 7 days, in their team's row and in the organization; a team of nobody's not found, a year and more by day and a time zone of nowhere refused — seen failing with the merged tickets not read; and the page: opened from the sidebar on its defaults with the seeded sessions' spend stacked by agent, today alone from the calendar named by its date, the merged tile, the table and the previous period, then the organization, the member's team and the member from the rows, each in the URL; a member who joined offered only themselves, a quiet period and a longer one by week, refused the team.
- [`rules.test.ts`](../apps/web/src/features/outcomes/rules.test.ts): the presets and the granularity of a period, a period's name, one day picked; the URL's defaults and its wrong values, another period's granularity; Spent's and the cost per ticket's change, no change from nothing; the chart's points and the breakdown's sort; the wait's hint; the scope menu of a member, a team's admin, an organization admin, and a member opened from a row.
- [`OutcomesPage.test.tsx`](../apps/web/src/features/outcomes/OutcomesPage.test.tsx), through the DOM with MSW: the defaults asked of the API in the viewer's time zone and the tiles' changes; a tile, the table and the previous period in the URL; the organization's teams as rows linking their scope; a quiet period and Last 90 days by week; a refusal in the API's words; Day disabled over a year.
