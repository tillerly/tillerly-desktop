# Costs

> **Owns** what a session costs: where the amount comes from — the harness's estimate, in dollars (D112) —, how a run stores its cost, and every place costs are summed and shown.
> **Depends on** [runs](runs.md), [harness](harness.md), [persistence](persistence.md).
> **Depended on by** [runs](runs.md).

A [Cost](../CONTEXT.md#agent-runtime) is "what a run cost, as the harness estimates it at API prices",
in dollars (D112): nothing is converted to another currency, and no exchange rate is read or
stored. It is a term of
the Agent Runtime context, which owns "the session logs and costs"
([bounded contexts](../CONTEXT.md#bounded-contexts)). In code it is spread over three places: the
harness adapter reports dollars, the run dispatch stores them through `RunOutcomeUtils`, and the run
log's form of an amount is `MoneyUtils` in `common/`. The user-facing summary is the
[Costs](../README.md#costs) section of the README.

## Where a cost comes from

- Claude Code ends a `stream-json` session with a `result` event. `ClaudeEventParserUtils.parseLine`
  ([`claude-event-parser.utils.ts`](../apps/runner/src/harnesses/claude/utils/claude-event-parser.utils.ts))
  parses each line with `streamEventSchema`
  ([`claude.validators.ts`](../apps/runner/src/harnesses/claude/claude.validators.ts)), where
  `total_cost_usd` is a number or nothing (`z.number().optional().catch(undefined)`: anything else is
  dropped, without failing the event); the `result` handler maps it to `costUsd`. The `result`
  variant of `HarnessEvent` declares `costUsd?: number`
  ([`harnesses.types.ts`](../apps/runner/src/protocol/harnesses/harnesses.types.ts)).
- `LocalRunner.run` keeps the result event of the session in `output.result`, overwritten by
  each `result` event, so the last one wins, and answers it to the dispatch in its `RunnerResult`
  ([`local-runner.service.ts`](../apps/runner/src/sessions/local-runner.service.ts)).
- `finish` reads `costUsd = result?.costUsd ?? null`. With no result event — the usual case for a
  session cancelled from the dashboard or stopped by its timeout, and always when the harness did not
  start or exited without one — the cost is `null`: unknown, not zero.
- Runs that never reach `finish` never get a cost: those cancelled while queued
  (`RunQueueService`, [`run-queue.service.ts`](../apps/api/src/runs/queue/run-queue.service.ts)) and those
  marked `failed` after a start of the API (`markInterrupted`, at their member's Runner's hello or when
  their wait at start ends, [runs](runs.md)).
- The service counts no tokens and prices no model: the amount is the harness's estimate.

## A run's cost

In `RunDispatchService.finish`, once per run:

1. `costUsd` is `result?.costUsd ?? null`: the harness's estimate, or `null` when it reported none.
2. The last log line of the run carries it (`RunOutcomeUtils.summaryLine`,
   [`run-outcome.utils.ts`](../apps/api/src/runs/utils/run-outcome.utils.ts)), through
   `MoneyUtils.dollars` (`$`, then `toFixed(2)`, [`money.utils.ts`](../apps/api/src/common/utils/money.utils.ts)):
   `■ Finished in 3m 20s · 42 turns · $1.23`; with no cost, nothing.
3. The run row receives `costUsd` in the same `update` as its status, `finishedAt`, `durationMs` and
   `numTurns` (`RunLifecycleRepository.finish`). Nothing is converted, and nothing is looked up on the
   way to finishing a run.

The Runner's `RunOutcomeUtils` (generic code is each package's own, D96) tells only why a run failed
(D159): the summary line and the cost in it are the API's alone, and the Runner has no `MoneyUtils`.

## Storage

| Where | Shape | Written by |
| --- | --- | --- |
| `runs.cost_usd` | `Float?` in [`schema.prisma`](../apps/api/prisma/schema.prisma), `DOUBLE PRECISION` in the migration | `RunDispatchService.finish` through `RunLifecycleRepository.finish`, once; never recomputed |

A run stores its dollars only (D112, [persistence](persistence.md)): there is no column of another
currency and no table of rates.

## Where costs are summed

Every sum treats a `null` cost as nothing: PostgreSQL's `SUM` skips it, `_sum` gives `null` when every
value is `null`, and each reader turns that into `0` with `?? 0`. The run sums are queries of
`PrismaRunViewsRepository` (`costTotals`, [`prisma-run-views.repository.ts`](../apps/api/src/runs/prisma/prisma-run-views.repository.ts))
and `PrismaRunPlanWorkRepository` (`planRunFacts`, [`prisma-run-plan-work.repository.ts`](../apps/api/src/runs/prisma/prisma-run-plan-work.repository.ts)),
which the other modules reach through `RunQueriesService` and Settings › Harness through `RunsService`. Every sum is of one organization's runs, the
organization of the member looking (`costTotals(tenant, windows)`,
[tenancy](tenancy.md#the-reads-of-a-tenant)).

| What | Sums | How | Endpoint | Shown |
| --- | --- | --- | --- | --- |
| Cost today | `costUsd` of the runs with `finishedAt` ≥ the server's local midnight (`setHours(0, 0, 0, 0)`); `_count` of the same runs as `runsToday` (a run without a cost counts) | `RunsService.costTotals` ([`runs.service.ts`](../apps/api/src/runs/views/runs.service.ts)) computes the windows from the server's clock, `PrismaRunViewsRepository.costTotals` runs four `run.aggregate` and a `run.groupBy` by actor, `RunViewMapper.toCostTotals` builds the view | `GET /api/runs/costs`: `CostTotals` `{ todayUsd, last7DaysUsd, last30DaysUsd, totalUsd, runsToday, byActor }` ([runs](runs.md#the-api)) | Settings › Harness, the card "What the agents cost" (`CostTotalsCard`) |
| Last 7 days, last 30 days | `costUsd` with `finishedAt` ≥ now − `COST_WEEK_MS`, − `COST_MONTH_MS` (7 and 30 × `DAY_MS`, `runs.constants.ts`; rolling) | same | same | same |
| In total | `costUsd` of every run | same | same | same |
| The last 7 days by agent | `costUsd` of the last 7 days' runs, grouped by `actorId` and summed by its actor's type, every type named — 0 for one that ran nothing | a `run.groupBy`, the actors' types read by their ids; `toCostByActor` | `CostTotals.byActor` (`CostByActor`, a `Record<ActorType, number>`) | a bar per agent under the figures of Settings › Harness |
| A ticket | `costUsd` of the runs linked to it in `runs_tickets` | a reduce in Node, `TicketMapper.toView` ([`ticket.mapper.ts`](../apps/api/src/work/tickets/ticket.mapper.ts)) | `GET /api/tickets`, `GET /api/tickets/:id` (`TicketView.costUsd`) | none: the Work page leaves the cost off its rows |
| A plan | planning: `costUsd` of the runs with `planId` (planner and publisher sessions); implementation: of the runs whose `planTicket` belongs to the plan | two `run.aggregate` per plan in `PrismaRunPlanWorkRepository.planRunFacts`, asked by `PlansService.toSummary` ([`plans.service.ts`](../apps/api/src/plans/plans.service.ts)) through `RunQueriesService.planRunFacts` | `GET /api/plans`, `GET /api/plans/:id` | "Planning" and "Implementation" columns of the Plans page; "planning `$x` · implementation `$y`" on the plan page |
| A run | its own `costUsd` | `RunViewMapper.toView`, `RunViewMapper.toDetail`, `RunViewMapper.toTriage` ([`run-view.mapper.ts`](../apps/api/src/runs/views/run-view.mapper.ts)) | `GET /api/runs` (no reader on the web), `GET /api/runs/:id`, `GET /api/triages` | "Cost" on the run page; "Cost" column of the Triage page's past triages ([triage](triage.md)) |

A run is linked to a ticket by `TicketRepository.linkRun` (an upsert of `runs_tickets`), called from
`TicketsService.claim` and `updateOwn` ([`tickets.service.ts`](../apps/api/src/work/tickets/tickets.service.ts)),
the ticket tools of the workflow server ([delivery](delivery.md)).

## On screen

- `dollar` in [`lib/format/format.ts`](../packages/ui/src/lib/format/format.ts): `—` (`common:none`)
  for `null` or `undefined`, otherwise `Intl.NumberFormat` in the locale of the current language
  (`en-GB` for English), as dollars with their narrow symbol: `$1.23` ([design-system](design-system.md)).
- The totals are read from `GET /api/runs/costs` for Settings › Harness.
- The run page's details pane, `runFactsOf` of [`run-facts.ts`](../apps/web/src/features/runs/run-facts.ts)
  in [`RunDetail`](../apps/web/src/features/runs/components/RunDetail.tsx): "Cost so far" while the
  session is active, else "Cost", `dollar(run.costUsd)`, no hint; and the sidebar's sessions beside
  it (`RunList`), an ended one's line "$… · <when>" (`runRowLineOf`) ([runs](runs.md)).
- A plan's header ([`PlanHeader`](../apps/web/src/features/plans/components/PlanHeader.tsx):
  "planner $…", `planMetaOf`) and its Details tab ([`PlanDetails`](../apps/web/src/features/plans/components/PlanDetails.tsx):
  "Planning", "Implementation"), `dollar` of each total ([plans](plans.md)).
- The Harness page shows the totals, **Cost**, in its detail pane under the plan usage: [`CostSummary`](../apps/web/src/features/runs/components/CostSummary.tsx) of the runs barrel — today, the last 7 and 30 days, a bar per agent, the total since the start ([harness](harness.md)).
- "At API prices" is the only hint that the amount is an estimate; the README adds that on a Claude
  subscription the amount billed can differ.
- The pages poll: the cost totals every 15 seconds (`SLOW_MS`, [`cadences.ts`](../apps/web/src/lib/query/cadences.ts));
  the past triages and the plans list every 5 seconds (`LIVE_MS`), and a plan every 1.5 seconds while it
  has an active session (`WATCHED_MS`), 5 seconds otherwise ([server-state](server-state.md)).

## Where it lives

| File | Role |
| --- | --- |
| [`apps/api/src/common/utils/money.utils.ts`](../apps/api/src/common/utils/money.utils.ts) | `MoneyUtils.dollars`: the run log's form of an amount (the API's alone) |
| [`apps/api/src/runs/utils/run-outcome.utils.ts`](../apps/api/src/runs/utils/run-outcome.utils.ts) | `RunOutcomeUtils`: the cost part of the result line; the status and the failure kind (`failureKindOf`, D159) of a finished run (co-owned with [runs](runs.md)); the failure texts are the Runner's (D182 removed the copy here nothing read) |
| [`apps/api/test/common/money.spec.ts`](../apps/api/test/common/money.spec.ts) | The test of `MoneyUtils.dollars` |
| [`apps/api/test/integration/run-costs.spec.ts`](../apps/api/test/integration/run-costs.spec.ts) | The cost totals of `GET /api/runs/costs`, on a migrated PostgreSQL database |
| [`apps/runner/src/harnesses/claude/utils/claude-event-parser.utils.ts`](../apps/runner/src/harnesses/claude/utils/claude-event-parser.utils.ts), [`claude.validators.ts`](../apps/runner/src/harnesses/claude/claude.validators.ts) | `total_cost_usd` → `costUsd` ([harness](harness.md)) |
| [`apps/api/src/runs/dispatch/run-dispatch.service.ts`](../apps/api/src/runs/dispatch/run-dispatch.service.ts) | `finish`: stores the cost, writes the cost line ([runs](runs.md)) |
| [`apps/api/src/runs/prisma/prisma-run-views.repository.ts`](../apps/api/src/runs/prisma/prisma-run-views.repository.ts), [`prisma-run-plan-work.repository.ts`](../apps/api/src/runs/prisma/prisma-run-plan-work.repository.ts) | The sums: `costTotals`, `planRunFacts` ([runs](runs.md)) |
| [`apps/api/src/runs/views/runs.service.ts`](../apps/api/src/runs/views/runs.service.ts), [`runs.controller.ts`](../apps/api/src/runs/views/runs.controller.ts) | The windows of the totals, answered by `GET /api/runs/costs`; what the other modules ask |
| [`apps/api/src/runs/views/run-view.mapper.ts`](../apps/api/src/runs/views/run-view.mapper.ts) | A run's view and detail; the cost totals, by agent too (`toCostTotals`) |
| [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma) | `Run.costUsd` ([persistence](persistence.md)) |
| [`apps/api/src/work/tickets/ticket.mapper.ts`](../apps/api/src/work/tickets/ticket.mapper.ts), [`tickets.service.ts`](../apps/api/src/work/tickets/tickets.service.ts) | A ticket's cost; the calls to `linkRun` ([delivery](delivery.md)) |
| [`apps/api/src/plans/plans.service.ts`](../apps/api/src/plans/plans.service.ts) | A plan's planning and implementation costs ([plans](plans.md)) |
| [`packages/ui/src/lib/format/format.ts`](../packages/ui/src/lib/format/format.ts) | `dollar`, in the locale of the current language |

## Gotchas

- **Unknown is not zero.** A run with no result event has `costUsd` `null` and shows `—`, although its
  session ran and spent. Every total adds it as nothing.
- **Ticket costs overlap.** A session that claims or updates two tickets is linked to both, and its whole
  cost is added to each: the tickets' `costUsd` does not add up to what the sessions cost (no screen shows it
  today).
- **A plan's implementation cost leaves out its follow-ups.** Review sessions and resumptions are queued
  with `followUpTicketId` only (`RunQueueService.enqueueFollowUp`), not `planTicketId`, so they are not
  in "Implementation". "Planning" includes the publisher's sessions (they carry `planId`).
- **Deleting a plan deletes its costs.** `Run.plan` is `onDelete: Cascade`: `PlansService.delete` (and
  `discard`, a Builder ticket's cancel) removes the planner and publisher runs, and their cost leaves the
  totals. Implementation runs survive (`planTicket` is `onDelete: SetNull`).
- **"Cost today" is the server's day; the other windows roll.** Today starts at local midnight in the
  time zone of the Node process; 7 and 30 days are multiples of 24 hours back from now. The "`N`
  sessions" hint counts every run finished today, including sessions cancelled while queued
  (cancelling sets `finishedAt`).
- **Totals are sums of floats.** Each total adds `Float` costs and is shown with two decimals: a total can differ by a cent from the sum of the rows on screen.
- **The format is stated twice.** `MoneyUtils.dollars` (the run log, API) and `dollar` of
  `lib/format/format.ts` (`Intl.NumberFormat`, the dashboard) each apply their own rule; in English the
  two read alike.
- **The totals scan the runs.** `GET /api/runs/costs` runs four aggregates over `runs`, which has no index on `finished_at`: each read of the card is a scan of the table, cheap at a member's few thousand runs.
- **"Today" is the server's day.** The windows are computed from the API's clock and time zone, not the browser's: a dashboard in another time zone than the API reads another midnight.

## Against the standards

- **Money is a float** (`database.md`, "Money is never a float") — `Run.costUsd` is `Float?` (`DOUBLE PRECISION`),
  and every total adds floats → an integer of the smallest unit (for example micro-dollars), converted
  once by `RunViewMapper` and for display only. Kept as a float by D111, which turned down `Decimal` costs.
- **A query per row** (`database.md`, "N+1", "Aggregate in the database") — `PlansService.list` runs
  `toSummary` per plan, each `RunQueriesService.planRunFacts` an active-run read and two cost aggregates;
  `TicketMapper.toView` adds costs in Node →
  one `groupBy` per list, read through a `Map`.

## Tests

[`money.spec.ts`](../apps/api/test/common/money.spec.ts) (on `new MoneyUtils()`): `dollars` writes
`$1.23` and `$0.40`; the Runner's copy has the same test.
[`run-costs.spec.ts`](../apps/api/test/integration/run-costs.spec.ts), `RunsService` over `PrismaRunViewsRepository`
on a migrated PostgreSQL database: at noon, runs finished two hours ago, three days, 20 days and 60 days ago, one
without a cost and one still queued — today, 7 days, 30 days and ever each sum the dollars of the runs
that finished in them, and the run without a cost counts in `runsToday` and adds nothing; the last 7 days by agent — the resolver's three runs and the triage's one, a run of ten days ago left out, every other agent at 0. It builds `RunsService` with a stand-in `HumanActionsService` it never reaches: no case reads a session's page.
[`run-dispatch.spec.ts`](../apps/api/test/runs/run-dispatch.spec.ts) and
[`runner-restart.spec.ts`](../apps/api/test/integration/runner-restart.spec.ts) assert the result line
with its dollars (`· $0.50`) and the cost stored.

Not tested: the sums of a ticket and of a plan (ticket overlap, plan costs), and today's boundary in
another time zone ([testing](testing.md)). The costs of the plans list are asserted in
[`PlansPage.test.tsx`](../apps/web/src/features/plans/PlansPage.test.tsx); the run page's cost in
[`RunPage.test.tsx`](../apps/web/src/features/runs/RunPage.test.tsx); a triage's in
[`TriagePage.test.tsx`](../apps/web/src/features/triage/TriagePage.test.tsx).
[`WorkPage.test.tsx`](../apps/web/src/features/delivery/WorkPage.test.tsx) asserts that a ticket's row
shows no cost.
