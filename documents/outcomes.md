# Outcomes

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/outcomes.md](generated/outcomes.md) (D190).

Tillerly's North Star — tickets taken to merge through the Builder —
and its guardrails, read from the rows the other contexts keep, never stored apart: a
module above the contexts, as the members' activity is ([teams](teams.md)), asking each owning module
through its exported service. Its decisions are D149, D150 and D151.

What it reads of the other modules, each through its exported service — the module lives beside them (Builder, Runs, Teams, Work, Members), and the owning modules' repositories write their reads with the SQL of a window, `PeriodSqlUtils` ([persistence](persistence.md)):
`BuilderService.mergedWithin` ([builder](builder.md)), `RunQueriesService.spendWithin`,
`ofBuilderTickets` and `spansOf` ([runs](runs.md)), `HumanActionsService.countsByKey` and
`TicketQueriesService.ownersOf` ([delivery](delivery.md)), `DomainEventsService.ticketMergesWithin`,
`waitsWithin` and `firstNamed` over the index `domain_events (tenant_id, name, created_at)`
([domain-events](domain-events.md)), `TeamsService.list` and `staysOf`, `MembersService.namesIn` (the tenant's members by name, no role)
and `TenantsService.createdAtOf` (where the history begins) ([tenancy](tenancy.md)) — the last two
because a person's own tenant has no organization's row and no organization role: reading either,
Outcomes would answer `500` there.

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
  bucket and agent, and over each period (`GROUPING SETS`), on `runs (tenant_id, finished_at)`, of
  the sessions that started — one cancelled before it started never ran and is no session, as Settings ›
  Harness counts them (`costTotals`, [costs](costs.md#where-costs-are-summed)) —:
  what they cost, how many, how many were interrupted — ended by `RUN_ENDINGS.interrupted`,
  `runnerStopped` or `runnerRevoked` (`INTERRUPTED_ENDINGS`), never by their harness —, read from the
  sentence kept on the run: one reworded keeps its former words beside it
  (`FORMER_INTERRUPTED_ENDINGS`), which the sessions ended before hold and an older Runner still sends. The one read that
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
- **The wait for an offline machine** (D150, `DomainEventsService.waitsWithin`): from a `RunBlocked`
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
- **The head**: whose figures (`ScopeSelect`, `scopes.ts`: **Me**; in an organization, the organization
  and every team for its admin, the teams a team's admin administers; the member opened from a row,
  named as the scope shown — no menu at all when **Me** is all it would offer, `offersScopeChoice`: in a person's own tenant, and for an organization's member who administers no team).
  In a person's own tenant (D174) it offers nothing but **Me**, whatever their organization's teams
  (`OFFERED_IN` by the tenant's kind, `useTenantKind` of the members barrel), and the teams are never
  asked for there: `useTeams` of the teams barrel is enabled in an organization only, which the API
  would otherwise refuse `403 NOT_AN_ORGANIZATION` at every open and slow poll. Then the period (`PeriodPicker`: the presets and the Calendar in range mode, opened on the
  period shown, a click starting another — its first day alone is one day —, **Show these days**;
  All time waits for `historyFrom`), the granularity (`BucketChoice`, a `Segmented`: chosen from the
  period by `bucketFor` — 31 days by day, 183 by week, beyond by month —, Day disabled over 366 days
  with why beside it). A period is named by its preset, one day by its date, else its two days.
- **The tiles** (`OutcomeTiles`, a group of toggle buttons): each figure of `OUTCOME_METRICS`, its total
  and its change on the previous period (`changeOf`): its arrow green or red when better or worse for
  it (`metrics.ts`'s `better`, the words saying it too), grey for Spent and Sessions; no
  change when either figure is missing or the previous one is 0. The wait for an offline machine says
  since when it is measured, or that it is not yet (`figures.ts`). Pressed, a tile is the chart's.
- **The chart** (`OutcomeChartSection`): its title by the granularity; **Previous period** draws the
  previous period's points dashed, by their place; **Chart** or **Table** (`OutcomePointsTable`). Spent is
  stacked by agent in the theme's `--chart-*` colours, the legend and the tooltip in the agents' fixed
  order (`seriesRankOf`), never alphabetical.
- **The breakdown** (`OutcomeBreakdown`): the organization's teams or a team's members, each figure a
  column — short heads, the tiles saying them whole —, sorted by Spent and by any column pressed, a
  figure missing last; the name a link to its scope over the same days.
- **States**: the tiles' and the chart's places kept while the first figures are read
  (`OutcomesSkeleton`); a period where nothing happened says so and offers the presets that reach
  further back — Last 90 days, Last 12 months, All time once the first day is known — with "Try a
  longer period"; none, nor that sentence, once the period begins on or before the history's first day,
  All time's always (`quietPresetsOf`, `quietDescriptionOf`, `QuietPeriod`);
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

[`outcomes.spec.ts`](../apps/api/test/integration/outcomes.spec.ts) builds its human actions' repository with `OptionalUtils` (D159); a session cancelled before it started is counted in no period, seen failing without `r.started_at IS NOT NULL` in `spendWithin`.
[`statement-budget.spec.ts`](../apps/api/test/budget/statement-budget.spec.ts): 700 days of an organization of 5 members — 140,000 sessions with their events, 2,800 merges, 7,000 waits — read by week in as many statements as one week, within `OUTCOMES_BUDGET_MS` (500 ms on the development machine, about 190 measured; on a shared runner of the CI, whose power nobody knows, the 2 seconds the page may wait).
[`people.isolation.spec.ts`](../apps/api/test/isolation/people.isolation.spec.ts): the route as a door, the viewer's own naming nobody and another organization's team or member answered as a missing one ([tenancy](tenancy.md)).

Every spec, what it proves and its describes: [generated/outcomes.md](generated/outcomes.md#tests).
