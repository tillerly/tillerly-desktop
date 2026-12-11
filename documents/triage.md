# Triage

> **Owns** the Triage page: the triages run in the sidebar with New triage at its foot, the enabled projects with the member's schedule of each — saved as it is chosen — and the triage running on each, and the triage chosen beside them with its bugs, each with Start Workflow, and Delete; and the members' triage schedules on the API (`apps/api/src/triage-schedules/`): the schedules due that the scheduler queues, a member's turned off by a deactivation, how far back a triage reads; and the claims of the errors' signatures (`apps/api/src/error-signatures/`, D107): one per organization and repository, taken by a triage before it files a bug.
> **Depends on** [runs](runs.md), [workspace](workspace.md), [server-state](server-state.md), [design-system](design-system.md), [teams](teams.md).
> **Depended on by** [app-shell](app-shell.md), [runs](runs.md), [workspace](workspace.md), [tenancy](tenancy.md), [workflow-mcp](workflow-mcp.md).

The page of the triage: what a triage found, and whether one is needed now. It is an entry of the sidebar, after Plans (D138): the triage finds the bugs that the Builder starts. Starting a triage and its schedule are here, not on Settings › Projects. The API behind it is the runs module's (the triage is a session of the queue, [runs](runs.md#the-api)) and the projects' ([workspace](workspace.md)).

## The page

[`TriagePage`](../apps/web/src/features/triage/TriagePage.tsx), at `/triage` and `/triage/:id` (`TRIAGE_PATH`, `TRIAGE_RUN_ROUTE`, `triagePath`; the id parsed by `idRouteSchema`), drawn after [`05-triage`](../design/dashboard/reference/png/05-triage.png): three panes, as Work's (D138).

```
┌ sidebar ────────────┬ main ────────────────────────────────┬ detail ────────────────┐
│ Past triages        │ Triage                               │ 13 Nov, 08:58 · on a … │
│ ✓ acme-api          │ One bug per new error. Never two.    │ Triage of acme-api     │
│   … · 2 bugs filed  │ Project     Your schedule      Now   │ 2 bugs filed in Jira   │
│ ◌ acme-billing      │ acme-api    Off|4 h|12 h|24 h  ○ Idle│ ACME-151      [Start…] │
│   Now · running     │  Logs · Datadog                  ⋯   │ Status · Time · Cost   │
│ Load more           │ acme-tf     (disabled)         —     │ Open the run  Delete…  │
│ [ New triage ]      │  No Logs connector                   │                        │
└─────────────────────┴──────────────────────────────────────┴────────────────────────┘
```

**The sidebar** ([`TriageList`](../apps/web/src/features/triage/components/TriageList.tsx), mounted by the shell's `TRIAGE_LIST_OF` while a page of `/triage` is open, for a member of a team — D51 —; hidden when the sidebar is collapsed to its icons): **Past triages**, `GET /api/triages`, the newest first, by pages (`usePagedQuery`, **Load more**), read again every 5 s (`LIVE_MS`). Each row is a link to `/triage/:id` with the session's glyph on the middle of the project's line (`runGlyphOf` of the runs barrel, `GlyphLines`), its project, and its line (`triageLineOf`, [`past-triages.ts`](../apps/web/src/features/triage/past-triages.ts)): "Now · queued", "Now · running", or when it started (relative) and what it found — "2 bugs filed", "nothing new", "failed", "cancelled". The one the detail shows is marked (`selectedTriageOf`, the page's rule), the sidebar's active entry on pale green (`SELECTED_ENTRY`, D148). Empty: "No triage yet: start one with New triage." At its foot, **New triage** ([`NewTriageDialog`](../apps/web/src/features/triage/components/NewTriageDialog.tsx)), as ⌘K offers it: "It reads the errors since the last triage of the project that succeeded, at most as far back as your schedule of it says." A select of the projects a triage reads (`readableProjectsOf`: enabled, with a Logs connector), the first chosen, and under it how far back that project's triage reads for the member: "Reads back at most N hours, as your schedule of it says." (the chosen project's `triage.maxWindowHours`, which the API reads for a triage by hand too; the contract's `DEFAULT_TRIAGE_WINDOW_HOURS` with no project); **Run** queues one (`POST /api/projects/:id/triage`, `useRunTriage`), at most once however often it is clicked (`BusyButton`), toasts "Triage of `<name>` queued" and closes; a refusal (one already queued or running, who started it and when) stays in the dialog. No project to offer: "No enabled project has a Logs connector: choose one on Settings › Projects."

**The main pane**: the header "Triage", "One bug per new error. Never two." (the claim of each error, D107, below), then **Projects** ([`TriageProjects`](../apps/web/src/features/triage/components/TriageProjects.tsx)): every enabled project (`triageProjectsOf`, [`triage-projects.ts`](../apps/web/src/features/triage/triage-projects.ts)), read with `useProjects` of the workspace barrel, as rows on a grid ([`triage-rows.ts`](../apps/web/src/features/triage/triage-rows.ts): fixed columns, each row a grid of its own; wrapped under one another in a pane narrower than 42 rem). Each [`TriageProjectRow`](../apps/web/src/features/triage/components/TriageProjectRow.tsx), named after its project:
- its name, and under it the connector its errors are read in: "Logs · `<connector>`" (the connector's name, from the API), or "No Logs connector";
- **Your schedule** ([`ScheduleToggle`](../apps/web/src/features/triage/components/ScheduleToggle.tsx)): a `Segmented` of `ui/molecules` (Settings › Projects reads it too) of **Off**, **4 h** (the contract's `DEFAULT_TRIAGE_INTERVAL_HOURS`), **12 h** and **24 h** (`scheduleChoicesOf`, [`schedule-form.ts`](../apps/web/src/features/triage/schedule-form.ts)); an interval set before that is not offered — every 6 hours — is a choice of its own, in order, and chosen. **Saved as it is chosen**: `PATCH /api/projects/:id { triage: { everyHours, maxWindowHours } }` through `useUpdateProject` (`scheduleBodyOf`: the window as it is), the choice shown while it saves — until the projects are read again with it (`shownScheduleOf`) —; a refusal toasts "Your schedule of `<name>` was not saved" with its sentence, and the row goes back to what the API holds. Disabled on a project without logs, whose triage the API refuses to turn on (`TRIAGE_NEEDS_LOGS`);
- **Now** (`triageNowOf`, `NOW_GLYPH`): "Queued · `<time ago>`" with the hollow ring while a triage of the project waits for its Runner, "Running · started `<time ago>`" with the turning glyph once it started — `TriageView.active.status`, `queued` until the run's `started_at` (one at a time per project) —, each linking to the session; "Idle" with the hollow ring; "—" without logs;
- a menu ("Actions for `<name>`"), only on a project with logs, with **Reads back at most…**, which opens [`WindowDialog`](../apps/web/src/features/triage/components/WindowDialog.tsx) ("How far back `<name>` is read"): a select of "1 hour" to "48 hours", the contract's `TRIAGE_WINDOW_HOURS` (`TRIAGE_WINDOWS`, [`WindowField`](../apps/web/src/features/triage/components/WindowField.tsx)), seeded with the member's `maxWindowHours` each time it opens, described "A triage reads the errors since the last one that succeeded, at most this far back: on its schedule, and when you start one with New triage."; **Save** sends the window with the schedule as it is (`windowBodyOf`, parsed by the contract's `updateProjectBodySchema`), toasts "How far back `<name>` is read saved" and says its refusal in the dialog.

Under the rows: "Only enabled projects with a Logs connector can be triaged. Add one in **Settings › Projects**" (a link). No project enabled: "No project is enabled: enable one on Settings › Projects."

**The detail pane** ([`TriageDetail`](../apps/web/src/features/triage/components/TriageDetail.tsx), `DetailPanes` id `triage`, a sheet under 1,100 px that **Details** opens — by itself when a triage's URL is opened on a window already narrow): the triage of the URL among those read, else the newest (`selectedTriageOf`); "No triage yet: start one with New triage." with none.
- when it started and how: "13 Nov, 08:58 · on a schedule" (`triageWhenOf`, `TRIGGER_LABEL`), then "Triage of `<project>`";
- **the bugs it filed**, under "2 bugs filed in `<tracker>`" — the name of its project's Tickets connector; "2 bugs filed" when it is not known; "No bug filed" (`bugsLineOf`) —: each its key, linked on the tracker of its project (`useTicketUrlOf`), and **Start…**, the Builder's `StartWorkflow` popover in the project the triage read (`startRepositoriesOf`; none once the project is gone), as Work offers it on the bug's human action ([`TriageBugs`](../apps/web/src/features/triage/components/TriageBugs.tsx)). Only the key: a bug's title is in no column;
- its facts (`triageFactsOf`, `FactRows`): its owner first on a colleague's triage, its status, time and cost (`lib/format`);
- **Open the run**, its session's page; **Delete this triage** ([`DeleteTriage`](../apps/web/src/features/triage/components/DeleteTriage.tsx)), quiet, asking first: "Its session leaves this list and its log is deleted. Its cost stays in the totals, and the bugs it filed stay on the tracker and on Work." Disabled on a triage queued or running, saying "Stop it on its session to delete it."; absent on a colleague's (`removalOf(triage, mine)`, `DELETE_ACTION`: only its owner deletes it). Its refusal is said under it; a deletion toasts "Triage deleted".

The words are the `triage` namespace of the English bundle ([`triage.ts`](../apps/web/src/lib/i18n/en/triage.ts)).

## The API

Every route reads and writes in the organization of the member asking ([tenancy](tenancy.md#the-reads-of-a-tenant)): an id of another organization answers the same not found as a missing one. A refusal is given to `assertFound` or `assertAffected` as a function, `() => new X()`, built only when it is thrown (D122).

| Endpoint | Owner | Use here |
| --- | --- | --- |
| `GET /api/triages` | [runs](runs.md#the-api) | the past triages, `Page<TriageRunView>` |
| `DELETE /api/triages/:id` | [runs](runs.md#the-api) | Delete, by its owner: `204`; `404 TRIAGE_NOT_FOUND`, `403 RUN_NOT_YOURS`, `409 TRIAGE_STILL_ACTIVE` |
| `POST /api/projects/:id/triage` | [runs](runs.md#the-api) | New triage |
| `GET /api/projects`, `PATCH /api/projects/:id` | [workspace](workspace.md#the-api) | the projects, their triage now; the schedule and its window |

**What Delete deletes**: the triage's log lines, and it leaves the list (`runs.removed_at`, [persistence](persistence.md)). Its row stays, with its cost, so that the cost totals keep what was spent ([costs](costs.md)); its session's page says "Deleted from Triage" ([runs](runs.md)). The bugs it filed stay on the tracker, and its human actions on Work.

## The triage schedules (the API)

A member's schedule of a project is a row of `triage_schedules` (D39): on every N hours or off, keeping its interval, how far back it reads, and its next run. It is a root domain of the API, `apps/api/src/triage-schedules/` (an aggregate with a table and a reason to change of its own is a root domain, never nested in another, D103): a table of its own, read by three modules that are not Workspace, so none of them reaches into `projects/`.

- **The scheduler** ([runs](runs.md)) reads the organizations with a schedule due, the schedules due in each, queues their triage and moves their next run: `TriageScheduleQueriesService.tenantsWithDueTriages`, `dueTriages`, `scheduleNext`.
- **A triage's session** ([runs](runs.md)) reads how far back its member's schedule reads: `triageWindowOf`, the default window with no schedule (`ScheduleUtils.windowOf`).
- **A deactivation** ([tenancy](tenancy.md#deactivation)) turns every schedule of the member off, keeping its interval and window, in its transaction: `turnOffTriagesOf`.
- **Workspace** ([workspace](workspace.md)) shows the member's schedule on each project (its listing joins the schedule with `triageScheduleSelect`, mapped by `TriageScheduleMapper.toRecord`) and sets it with the project's change (`PATCH /api/projects/:id { triage }`): the schedule a change gives is `ScheduleUtils.triageChangeOf`, written in the change's transaction, beside the count that refuses a triage on without logs.

The module has no controller: the page reads and writes the schedule through the projects' endpoints. `TriageScheduleQueriesService` is the one service the others inject (the reads other modules ask, gathered in an exported `*-queries.service.ts`, as every module does, D103); the repository behind it is never injected outside the module.

```mermaid
classDiagram
  direction LR
  class TriageSchedulesModule {
    exports TriageScheduleQueriesService
    exports TriageScheduleMapper
    exports ScheduleUtils
  }
  class TriageScheduleQueriesService {
    tenantsWithDueTriages(now)
    dueTriages(tenant, now)
    scheduleNext(tenant, scheduleId, at)
    turnOffTriagesOf(owner)
    triageWindowOf(owner, projectId)
  }
  class TriageScheduleRepository {
    <<abstract>>
    tenantsWithDue(now)
    due(tenant, now)
    scheduleNext(tenant, scheduleId, at)
    turnOffTriagesOf(owner)
    find(owner, projectId)
  }
  class PrismaTriageScheduleRepository
  class TriageScheduleMapper {
    toRecord(row)
    toDue(row)
    toTenants(rows)
  }
  class ScheduleUtils {
    everyHoursOf(schedule)
    windowOf(schedule)
    triageChangeOf(ask)
    nextRunAt(facts)
  }
  TriageScheduleQueriesService --> TriageScheduleRepository
  TriageScheduleQueriesService --> ScheduleUtils
  PrismaTriageScheduleRepository --|> TriageScheduleRepository
  PrismaTriageScheduleRepository --> TriageScheduleMapper
  SchedulerService ..> TriageScheduleQueriesService : runs
  ProjectSessionTargetService ..> TriageScheduleQueriesService : runs
  DeactivationService ..> TriageScheduleQueriesService : tenancy
  ProjectMapper ..> TriageScheduleMapper : workspace
  ProjectsService ..> ScheduleUtils : workspace
```

## The claims of the errors' signatures (the API)

A triage claims an error before it files the error's bug, and the bug completes the claim (D18, D107). The claim is unique per organization and repository on its code host — the unique `(tenant_id, code_host, code_host_repo, signature)` of `error_signature_claims`, whose `code_host` is the project's connector key and never null; one owner/repo on two code hosts is two repositories —, whichever member's project the triage runs on (its `ClaimScope`: `organizationId`, `codeHost`, `codeHostRepo`, read by `TriageTools.scopeOf` from the run's project, [workflow-mcp](workflow-mcp.md#triage)): with D48 two members with a project of one repository each run their triage, at once (one triage at a time is per project, `runs_one_active_per_slot_key`), and the claim keeps them from filing the same bug. The bug is filed by the agent through the tracker's connector, as the member (D11), so the order — search the tracker, claim, file, report — is the prompt's ([`triage/`](../apps/api/prompts/triage/), [prompts-and-permissions](prompts-and-permissions.md)); the tracker's search stays for the bugs filed before the claims or outside them.

- **The signature** is `{ issueId }` (the error tracker's issue) or `{ errorType, file, function }` (the top frame of the stack trace), each part trimmed and at most `SIGNATURE_PART_MAX_CHARS`, no other field (a line number is refused: it moves with every deploy). `SignatureClaimUtils.keyOf` makes it the key: `issue:<id>`, or `frame:<type>|<file>|<function>` with the file as a path of the repository (forward slashes, no leading `./` or `/`).
- **`claim_error_signature({ signature, supersedes? })`** ([workflow-mcp](workflow-mcp.md#triage)) → `ErrorSignaturesService.claim`: `PrismaErrorSignatureRepository.claim` inserts the claim, and on the unique's collision takes it over in one conditional `updateMany` (`takeOverWhere`): a claim with no bug whose run is gone or neither queued nor running (an orphan: the triage died after claiming), or the claim whose bug is the one `supersedes` names (a regression the agent saw closed on the tracker). It then reads the claim as it stands, and `SignatureClaimUtils.outcomeOf` answers `{ claimed: true, ticketKey: null }` when it is the run's with no bug — the run's own claim asked again included —, else `{ claimed: false, ticketKey }`: the bug that tracks the error, or `null` while another triage holds it.
- **`report_created_ticket({ ticketKey, title, signature })`** → `ErrorSignaturesService.complete` writes the bug's key on the run's claim (again with the same key, for a report sent twice), refused `SIGNATURE_NOT_CLAIMED` when the run does not hold it; then the human action.
- **No foreign key to the project**: a claim outlives it. Its `run_id` is set null when its run goes (`SetNull`), which frees a claim with no bug.

```mermaid
sequenceDiagram
    autonumber
    participant T as Triage session
    participant J as Tracker (its connector)
    participant M as Workflow MCP server
    participant DB as error_signature_claims
    T->>J: search an open ticket of the signature
    T->>M: claim_error_signature({ signature })
    M->>DB: insert, or on the unique's collision update an orphan / the superseded claim
    M->>DB: the claim as it stands
    alt the run's, no bug
        M-->>T: { claimed: true, ticketKey: null }
        T->>J: create the bug
        T->>M: report_created_ticket({ ticketKey, title, signature })
        M->>DB: the bug's key on the run's claim
    else a bug tracks it
        M-->>T: { claimed: false, ticketKey: "ACME-123" }
        T->>J: ACME-123 closed?
        T->>M: claim_error_signature({ signature, supersedes: "ACME-123" }) if closed
    else another triage holds it
        M-->>T: { claimed: false, ticketKey: null }
        Note over T: skipped
    end
```

The dashboard shows nothing of the claims: the session's log says what was skipped, and the bugs filed are on Past triages.

## The writes and what they make the dashboard read again

| Hook | Write | Invalidates |
| --- | --- | --- |
| `useRunTriage` | `POST /api/projects/:id/triage` | `triageKeys.all`, `workspaceKeys.all` (the project's Now), `runKeys.all`, `actorKeys.all`, `overviewKeys.all` |
| `useRemoveTriage` | `DELETE /api/triages/:id` | `triageKeys.all`, `runKeys.all` |
| `useUpdateProject` (workspace) | `PATCH /api/projects/:id` | the workspace's list ([workspace](workspace.md)) |

## Where it lives

| File | Role |
| --- | --- |
| [`apps/web/src/features/triage/TriagePage.tsx`](../apps/web/src/features/triage/TriagePage.tsx) | The page: the projects in the main pane, the triage chosen beside them (`DetailPanes`), Details on a narrow window |
| [`apps/web/src/features/triage/components/`](../apps/web/src/features/triage/components/) | `TriageList` (the sidebar, New triage at its foot), `NewTriageDialog`, `TriageProjects`, `TriageProjectRow`, `ScheduleToggle`, `WindowDialog`, `WindowField`, `TriageDetail`, `TriageBugs`, `DeleteTriage` |
| [`apps/web/src/features/triage/triage-projects.ts`](../apps/web/src/features/triage/triage-projects.ts), [`past-triages.ts`](../apps/web/src/features/triage/past-triages.ts), [`schedule-form.ts`](../apps/web/src/features/triage/schedule-form.ts), [`labels.ts`](../apps/web/src/features/triage/labels.ts), [`triage-rows.ts`](../apps/web/src/features/triage/triage-rows.ts) | What the page decides: the projects listed and those a triage reads, each one's Logs line and triage now with its glyph; the triage shown, each one's line in the sidebar, its heading of bugs, the project a bug starts in, its facts, whether Delete applies; the schedule's choices, the one shown while it saves and the bodies of a schedule and of a window (`parseWith` of `lib/form`); the label tables; the grid of the projects' rows |
| [`apps/web/src/features/triage/api.ts`](../apps/web/src/features/triage/api.ts), [`keys.ts`](../apps/web/src/features/triage/keys.ts), [`queries.ts`](../apps/web/src/features/triage/queries.ts), [`paths.ts`](../apps/web/src/features/triage/paths.ts), [`index.ts`](../apps/web/src/features/triage/index.ts) | One function per endpoint (`listTriages(before)`, one page); `triageKeys`; the hooks; `TRIAGE_PATH`, `TRIAGE_RUN_ROUTE`, `triagePath`; `TRIAGE_PAGE`, `TRIAGE_RUN_PAGE` ([`pages.tsx`](../apps/web/src/features/triage/pages.tsx)); the barrel (`TRIAGE_PATH`, `TriageList` for the shell, the descriptors) |
| [`e2e/tests/triage.spec.ts`](../e2e/tests/triage.spec.ts), [`e2e/tests/support/triage.ts`](../e2e/tests/support/triage.ts) | The page driven in the browser ([testing](testing.md)); `seedTriage` (a triage that succeeded and the human actions of its bugs), `logsOnDatadog`, `pastTriagesOf` |
| [`apps/web/src/lib/i18n/en/triage.ts`](../apps/web/src/lib/i18n/en/triage.ts) | The words of the page |
| [`apps/api/src/triage-schedules/triage-schedules.module.ts`](../apps/api/src/triage-schedules/triage-schedules.module.ts) | `TriageSchedulesModule`: provides the queries service, the mapper, `ScheduleUtils` and the repository; exports the queries service, the mapper and `ScheduleUtils` (Workspace's listing and change read the last two). Imported by `ProjectsModule`, `RunsModule` and `DeactivationModule` |
| [`apps/api/src/triage-schedules/triage-schedule-queries.service.ts`](../apps/api/src/triage-schedules/triage-schedule-queries.service.ts) | `TriageScheduleQueriesService`: what the scheduler, a triage's session and a deactivation ask (above); `triageWindowOf` is the only one that decides something, the default window |
| [`apps/api/src/triage-schedules/triage-schedule.repository.ts`](../apps/api/src/triage-schedules/triage-schedule.repository.ts), [`apps/api/src/triage-schedules/prisma/prisma-triage-schedule.repository.ts`](../apps/api/src/triage-schedules/prisma/prisma-triage-schedule.repository.ts) | `TriageScheduleRepository` (abstract) and its Prisma implementation: `tenantsWithDue` (on the schedules' `(enabled, next_run_at)` index), `due`, `scheduleNext`, `turnOffTriagesOf` (through the transaction open in the call), `find` (the member's schedule of a project, or `null`) |
| [`apps/api/src/triage-schedules/prisma/prisma-triage-schedule.queries.ts`](../apps/api/src/triage-schedules/prisma/prisma-triage-schedule.queries.ts) | `dueScheduleWhere(now, within)`: a schedule on, its next run come, on an enabled project still in the folder and shown (`SHOWN_PROJECT` of Workspace's [`prisma-project.queries.ts`](../apps/api/src/projects/prisma/prisma-project.queries.ts)); `within` narrows it to an organization's projects, beside those terms, never instead of them |
| [`apps/api/src/triage-schedules/triage-schedule.mapper.ts`](../apps/api/src/triage-schedules/triage-schedule.mapper.ts), [`apps/api/src/triage-schedules/prisma/prisma-triage-schedule.types.ts`](../apps/api/src/triage-schedules/prisma/prisma-triage-schedule.types.ts) | The selects (`triageScheduleSelect`, which Workspace's listing joins, `dueSelect`, `dueTenantSelect`) and their rows; `TriageScheduleMapper`: `toRecord` (a window not among the offered ones reads as the default, `storedTriageWindowHoursSchema`), `toDue`, `toTenants` (each organization once) |
| [`apps/api/src/triage-schedules/utils/schedule.utils.ts`](../apps/api/src/triage-schedules/utils/schedule.utils.ts) | `ScheduleUtils`: a member's triage every N hours (`everyHoursOf`), its window (`windowOf`), the schedule a change gives (`triageChange`, `triageChangeOf`), `nextRunAt`; unit-tested in [`project-rules.spec.ts`](../apps/api/test/projects/project-rules.spec.ts) |
| [`apps/api/src/triage-schedules/triage-schedules.validators.ts`](../apps/api/src/triage-schedules/triage-schedules.validators.ts), [`triage-schedules.types.ts`](../apps/api/src/triage-schedules/triage-schedules.types.ts), [`triage-schedules.interface.ts`](../apps/api/src/triage-schedules/triage-schedules.interface.ts), [`triage-schedules.constants.ts`](../apps/api/src/triage-schedules/triage-schedules.constants.ts) | The contract: `triageBodySchema` (the `triage` of `updateProjectBodySchema`, which the page's schedule form reads for its bounds), `triageWindowHoursSchema`, `storedTriageWindowHoursSchema`, `TriageBody`, `TriageWindowHours`; `TriageScheduleRecord`, `ScheduleChange`, `ScheduleFacts`, `TriageChangeFacts`, `TriageAsk`, `DueTriage`; `DEFAULT_TRIAGE_INTERVAL_HOURS`, `TRIAGE_WINDOW_HOURS`, `DEFAULT_TRIAGE_WINDOW_HOURS` (the dashboard imports these three) |
| [`apps/api/src/runs/views/triages.controller.ts`](../apps/api/src/runs/views/triages.controller.ts) | `GET /api/triages`, `DELETE /api/triages/:id` (owned by [runs](runs.md)) |
| [`apps/api/src/error-signatures/error-signatures.module.ts`](../apps/api/src/error-signatures/error-signatures.module.ts), [`error-signatures.service.ts`](../apps/api/src/error-signatures/error-signatures.service.ts) | `ErrorSignaturesModule`, imported by `McpModule`, exports `ErrorSignaturesService`: `claim` (the key, the repository's write, the outcome) and `complete` (refused `SignatureNotClaimed`) |
| [`apps/api/src/error-signatures/error-signature.repository.ts`](../apps/api/src/error-signatures/error-signature.repository.ts), [`prisma/prisma-error-signature.repository.ts`](../apps/api/src/error-signatures/prisma/prisma-error-signature.repository.ts), [`prisma/prisma-error-signature.queries.ts`](../apps/api/src/error-signatures/prisma/prisma-error-signature.queries.ts), [`prisma/prisma-error-signature.types.ts`](../apps/api/src/error-signatures/prisma/prisma-error-signature.types.ts) | `ErrorSignatureRepository` (abstract) and its Prisma implementation: `claim` (the insert, then `takeOver` on the unique's collision, then the claim read back), `complete`; `claimKeyOf` (the unique `(organization, code host, repository, signature)`), `takeOverWhere` (the rule of who takes a claim); `SignatureClaimRow` |
| [`apps/api/src/error-signatures/error-signature.mapper.ts`](../apps/api/src/error-signatures/error-signature.mapper.ts), [`utils/signature-claim.utils.ts`](../apps/api/src/error-signatures/utils/signature-claim.utils.ts) | `signatureClaimSelect` and `ErrorSignatureMapper.toRecord`; `SignatureClaimUtils`: `keyOf`, `outcomeOf` |
| [`apps/api/src/error-signatures/error-signatures.validators.ts`](../apps/api/src/error-signatures/error-signatures.validators.ts), [`.types.ts`](../apps/api/src/error-signatures/error-signatures.types.ts), [`.interface.ts`](../apps/api/src/error-signatures/error-signatures.interface.ts), [`.errors.ts`](../apps/api/src/error-signatures/error-signatures.errors.ts), [`.constants.ts`](../apps/api/src/error-signatures/error-signatures.constants.ts) | The contract: `errorSignatureSchema` (`issueSignatureSchema`, `frameSignatureSchema`), which the tools' shapes read; `ErrorSignature`; `ClaimScope`, `ClaimAsk`, `CompletionAsk`, `SignatureClaim`, `SignatureCompletion`, `SignatureClaimRecord`, `ClaimOutcome`; `SignatureNotClaimed`; `SIGNATURE_PART_MAX_CHARS` |

## Gotchas

- **One triage at a time per project is not one per repository.** `runs_one_active_per_slot_key` is on the project, and a project is one member's (D48): two members with a project of the same repository each run their triage, at once, and read the same errors. The claim keeps them from filing the same bug (above); both still spend a session reading them (D107).
- **Only the prompt makes the agent claim.** The bug is created through the tracker's connector, which the API does not see: an agent that files without claiming files a bug no claim knows, and its report is refused `SIGNATURE_NOT_CLAIMED` — the human action of that bug is then not recorded until it claims the error and reports again.
- **An organization narrows the due terms, never replaces them.** `due` reads `dueScheduleWhere(now, { tenantId })`, the organization's terms beside the project's: an organization's filter spread over the project's instead would replace them, and a schedule left on a project on no code host would be queued whenever another schedule of its organization was due, its run dropped by the run planner (`tenant-reads.spec.ts` holds it).

- **A deleted triage still counts.** Its cost is in the totals of Settings › Harness and of its plan, if any: the row stays. Only the Triage page and its log forget it.
- **The schedule is sent alone, its window always with it.** `scheduleBodyOf` and `windowBodyOf` send `{ triage }` only — `everyHours` and `maxWindowHours`, even when the triage is off, since a triage by hand reads the window too —, so a Save here never touches the connectors; and the project's form of Settings › Projects does not send the triage — but when its Logs connector is removed it turns the triage off in the same write, which the API would refuse otherwise (`TRIAGE_NEEDS_LOGS`, [workspace](workspace.md)).
- **The detail reads the triage from the pages loaded.** There is no `GET /api/triages/:id`: `/triage/:id` of a triage older than the pages read shows the newest instead, until Load more reaches it — Work's detail does the same.
- **The toggle's group is not found by its name in jsdom.** Radix's `ToggleGroup` has `role="group"` and its `aria-label`, but Testing Library does not find it by that name: the tests read the radios of the project's row, the only ones in it (Run's filter does the same).
- **"Now" is the project list's.** The running triage of a project comes with `GET /api/projects` (every 15 s), the past triages with `GET /api/triages` (every 5 s): the two regions can disagree for a few seconds after a triage ends.

## Against the standards

- **`triage.spec.ts` races the scheduler** (on a loaded machine): it turns a project's schedule to 12 h, then Off, and a tick of the scheduler between the two queues a scheduled triage, so New triage is refused "already queued or running"; alone, the spec passes → the schedule set while the scheduler is held, or New triage asked on a project never scheduled.
**The triage schedules (API)**

- **Two modules write `triage_schedules`** — the scheduler's `scheduleNext` and a deactivation's `turnOffTriagesOf` are this module's, but the schedule a project's change sets is upserted by Workspace's `PrismaProjectRepository.change`, in the change's transaction, so that the count refusing a triage on without logs reads it ("One module writes one table") → a `save` of `TriageScheduleRepository` joining the transaction open in the call (`PrismaTransactions`), `ProjectsService.update` running the change, the schedule and the count in one `Transactions.run`.
- **A read of Workspace's table** — the due reads join `projects` (enabled, present, shown) and import `SHOWN_PROJECT` from Workspace's `prisma/`; the listing of the projects joins `triage_schedules` with this module's select → Workspace answers which projects a triage may run on.
- **Read-then-write on `next_run_at`** — `ProjectsService.update` computes a schedule's next run from the schedule it read, while `scheduleNext` writes it unconditionally: a tick between the read and the write is overwritten ([workspace](workspace.md#against-the-standards)) → a conditional write, or one owner of `nextRunAt`.
- **A decision without its table** — `ScheduleUtils.nextRunAt` decides with a nested ternary over the mode before and after the change → a table of the cases (they are unit-tested in [`project-rules.spec.ts`](../apps/api/test/projects/project-rules.spec.ts)).
- **A default stated twice** — the window of 24 hours is `DEFAULT_TRIAGE_WINDOW_HOURS` and `@default(24)` of `triage_schedules.max_window_hours`, the second never relied on (every write states the value, `ScheduleUtils.triageChange`) → one home ([configuration-and-bootstrap](configuration-and-bootstrap.md#defaults-stated-in-more-than-one-place) lists it).

**The page**

- **Delete's `:id` is not parsed** — `TriagesController.remove` takes `@Param('id')` without the contract's `idParamSchema` ([runs](runs.md)); the service scopes the delete to the member, so nothing is reached that should not be → parse it as every other route's id.

## Tests

- [`TriagePage.test.tsx`](../apps/web/src/features/triage/TriagePage.test.tsx), with the sidebar's list and the routes `/triage` and `/triage/:id`: every enabled project listed with its Logs connector, its schedule and the triage running linked to its session, one without logs disabled and saying so, a disabled one not listed, the footnote's link; **12 h** sends the triage alone with the window it had, **Off** turns it off keeping its window; a refused schedule toasted, the row back to Off; 6 hours set before offered and chosen; **Reads back at most…** offers the API's windows, seeded with the project's own, and sends 48 hours with the triage off; the empty and the failing reads of both lists, neither saying it is empty; the sidebar's triages newest first with their lines, the newest marked; a triage chosen: when and how, "2 bugs filed in Jira", each bug linked with **Start**, its facts and its session, its row marked; Delete asks, says the cost stays, and deletes; disabled with its reason on a running one; a colleague's names its owner and offers no Delete; New triage offers only the projects with logs, queues the chosen one, toasts and closes, keeps its refusal, and says how far back the chosen project reads.
- [`triage-modules.test.ts`](../apps/web/src/features/triage/triage-modules.test.ts): `triageProjectsOf`, `readableProjectsOf`, `triageNowOf`; `scheduleChoicesOf` (a 6 hours set before among them), `shownScheduleOf`, `chosenScheduleOf`, `scheduleBodyOf`, `windowBodyOf` and `TRIAGE_WINDOWS` the contract's; `removalOf` for each status and a colleague's, `startedAtOf`, `selectedTriageOf`, `triageLineOf` for each result, `bugsLineOf`, `startRepositoriesOf`, `triageFactsOf`.
- [`triage.spec.ts`](../e2e/tests/triage.spec.ts) ([testing](testing.md)): the page in the browser, on the stack.
- The API: [`triages.spec.ts`](../apps/api/test/integration/triages.spec.ts) ([runs](runs.md#tests)).
- The claims, on a migrated PostgreSQL database ([`error-signature-claims.spec.ts`](../apps/api/test/integration/error-signature-claims.spec.ts)): two members' triages of one repository claiming one error at once (`Promise.allSettled`), one claims it; the same triage asks again and holds it; an orphan refused while its triage runs or is queued, taken once it failed or its run is gone; a filed bug kept by its ended triage, named in the refusal; `supersedes` refused for another bug, granted for the claim's own, and to one of two triages at once; one frame written two ways is one signature; a bug reported by a triage that does not hold the claim refused, and reported twice taken; and the two tools through an MCP client (`InMemoryTransport`), the second triage refused with the first's bug. Each rule of `takeOverWhere`, `complete`'s run and `outcomeOf` was inverted once, and a test failed. `SignatureClaimUtils` on its own ([`signature-claim.spec.ts`](../apps/api/test/error-signatures/signature-claim.spec.ts)): the keys, the paths, the trim and the line refused by the schema, the outcomes.
- The triage schedules, on a migrated PostgreSQL database: a window stored that is not offered reads as the default, the member's window of 48 hours stored and read back by `PrismaTriageScheduleRepository.find`, a teammate's schedule `null` ([`project-connectors.spec.ts`](../apps/api/test/integration/project-connectors.spec.ts), through the project's change); `due` and `tenantsWithDue` read only the member's organization ([`tenant-reads.spec.ts`](../apps/api/test/integration/tenant-reads.spec.ts)); a deactivation turns the member's schedules off in its transaction ([`deactivation.spec.ts`](../apps/api/test/integration/deactivation.spec.ts), [tenancy](tenancy.md#tests)); `ScheduleUtils` on its own ([`project-rules.spec.ts`](../apps/api/test/projects/project-rules.spec.ts)).
