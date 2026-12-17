# Server state

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/server-state.md](generated/server-state.md) (D190).

The dashboard is a live view of agents working: the Builder's Steps, the plans, the sessions and their logs, the to-do list of the member. Everything it shows comes from the API and lives in the TanStack Query cache (v5); there is no other store, and no response is copied into `useState`. This node is the mechanism: how fresh each kind of data is, how long lists load, and what a write refreshes. What each page reads and writes is in its feature node; this node gives the whole picture.

## The QueryClient

[`createQueryClient()`](../apps/web/src/app/query-client.ts) builds the app's one client, in [`Providers`](../apps/web/src/app/Providers.tsx) (`useState(createQueryClient)`: one per mount of the app), and the tests' ([testing](testing.md)):

| Default | Value | Effect |
| --- | --- | --- |
| `queries.retry` | `shouldRetry`: never after a 4xx `ApiError`, otherwise once (`MAX_RETRIES = 1`) | a refusal shows at once; a network failure or a 5xx is asked again after TanStack's delay (about one second) |
| `queries.refetchOnWindowFocus` | `true` | back on the tab, every mounted query older than `staleTime` refetches |
| `queries.staleTime` | `STALE_MS = 2_000` | a query mounted again within 2 s (a page left and re-opened) does not refetch on mount |
| mutations | nothing set | TanStack's default: never retried — a publish that may have reached Jira must not be sent twice |

**A refusal `NOT_SIGNED_IN` reads who is asking again** (D115): the client's `QueryCache` and `MutationCache` have one `onError`, `readWhoIsAskingAgain` — any read or write refused as signed in as nobody (`isSignedOut`, from the members barrel) invalidates `membersKeys.me` at once (`exact: true`), but the refusal of `/api/me` itself (its `queryHash`), which the shell already reads: a sign-in that ends while a page is open sends the person to `/sign-in` now rather than at the next read of who is asking ([teams](teams.md#sign-in)). No other cache callback (no global error toast), no devtools. `refetchInterval` keeps TanStack's default `refetchIntervalInBackground: false`, so every poll below pauses while the tab is hidden.

## A feature's keys and queries

Each feature's server state is in two files: its key object in `lib/query/keys/`, below every feature, and its reads and writes in its own `queries.ts` ([web-architecture](web-architecture.md#the-features)):

- **[`lib/query/keys/<feature>.ts`](../apps/web/src/lib/query/keys/)** — one key object, every key under the feature's root (but the three named below), so that an invalidation of the root reaches it, each written whole (the no-spread rule), **in the tenant shown**: a key of a read through the tenant's mount starts with the tenant, by `inTenant` of [`lib/query/tenant-key.ts`](../apps/web/src/lib/query/tenant-key.ts) — `runKeys = { get all() { return inTenant(['runs']) }, detail: (id) => inTenant(['runs', 'detail', id]), … }`. A key is read when it is asked for — a getter or a function —, never at module load, when no tenant is shown yet; the prefixes an effect reads again are a function too (`EFFECT_READS`, below). A read of the person's own, the same in every tenant, has no tenant in its key: who is asking (`membersKeys.me`), their Runner and a pairing (`runnerKeys.mine`, `pairing`), an invitation's and a password link's offer. So a switch of tenant never shows another tenant's rows, switching back finds its own at once, and a read that answers after a switch lands in its own tenant's entry. A key is written once; a hook and an invalidation both read it. The teams and the invitations hang theirs under `peopleKeys.all` the same way.
- **`queries.ts`** — the reads (`useQuery`, or `usePagedQuery` for a paged list) with their cadence, and the writes (`useWrite`) with their effects, each with a comment saying why.

The roots: `actors`, `builder` (the tickets of the projects included, `builderKeys.projectTicketViews`), `connectors`, `delivery`, `harnesses`, `overview`, `password-links` (`passwordLinksKeys.offer(token)`: whose a password link is, read once by its page), `people` (`peopleKeys.all`: the viewer, the members, the teams and the invitations, one prefix because a change of one changes the others; every write of them states the `people` effect, which reads it again with who is asking), `plans`, `platform` (`platformKeys`: the organizations and each registry, D116; every write of the control panel invalidates the whole root, `PLATFORM_WRITES`, and nothing of it polls), `runners`, `runs`, `triage`, `workspace`. Three keys stand outside their feature's root on purpose, so that a write of the feature does not read them again: the tracker's epics of a plan (`planKeys.epics`, `['plan-epics', …]`), the code host's repositories of the import dialog (`workspaceKeys.importable`, `['code-host-repositories', codeHost, query]`: the code host chosen, `''` for the one the API reads when none is) and a project's branches (`workspaceKeys.branches`, `['code-host-branches', projectId, query]`). The open human actions are `['delivery', 'human-actions', 'open', filter]`: the sidebar and the Work page both ask with no filter, so they share one query.

## Polling cadences

[`lib/query/cadences.ts`](../apps/web/src/lib/query/cadences.ts) names every cadence, by the kind of data it reads, and a feature's `queries.ts` says which its reads take: no feature names a number of its own.

| Cadence | Name | Queries |
| --- | --- | --- |
| 1.5 s | `WATCHED_MS` — what the member watches as it is written | `usePlan` while the plan has an `activeRun` (else 5 s); `useRunLog` while the session is live |
| 2 s | `FAST_MS` — what the member waits on for a few seconds | `useRun` while the run is `queued` or `running`; no polling once it ended; `useMyRunner` while the member's Runner, just paired, connects (else 15 s); the harness list and the plan usage while the API says the Runner's answer to Check, a change of the CLI or the login, or Refresh is awaited — `answer: 'waiting'` in the read itself, so a reload waits the same ([harness](harness.md#the-page): `pollingOf`); the listing of the member's folder while their Runner's answer to **Save and list repositories** is awaited (`useScan`, [workspace](workspace.md#the-page)); the worktrees of their Runner while its answer to **Refresh** or **Delete** is awaited (`useWorktrees`, [runner](runner.md#the-worktrees-d84), else every 15 s) |
| 5 s | `LIVE_MS` — what moves while an agent works | `useBuilderTickets`, `useBuilderTicket`, `useOpenHumanActions`, `usePlans`, `usePlan` (between turns), and every paged list (`useDoneHumanActions`, `useTriages`, `usePlans`, `useScopeRuns` — the sessions beside one in the sidebar), `useMyActiveRuns` (the Agents of Work) |
| 15 s | `SLOW_MS` — what changes when the member, an admin or a check changes it | `useAlerts` (the shell, on every page), `useProjects`, `useMyRunner` (a Runner coming and going), `useCostTotals`, and the people, which an admin changes from another dashboard: `useMe`, `useMembers`, `useTeams`, `useInvitations` |
| 60 s | `REMOTE_MS` — what costs a call to a tracker, or what a Runner sends on its own | `useHarnessUsage` (the reading the member's Runner sends every 5 minutes: [harness](harness.md#plan-usage)), `useProjectTickets` (read from their trackers live: [builder](builder.md)); `usePlanEpics` and `useBranches` (a project's branches on its code host, [workspace](workspace.md#the-base-branch-a-member-chooses-d120)) are not polled, but kept fresh for 60 s (`staleTime: REMOTE_MS`), with the previous answer shown while a search is typed |
| none | | `useHarnesses` (but while a check is awaited, above), `useConnectors`, `useSettings`, `useActors`: what the member edits, never polled (read on mount, on focus and after a write), so a form is not overwritten under the cursor by a tick; `usePlanAssignees` and `useMemberDeactivation`, read each time their dialog opens (`READ_ON_OPEN`, below); `useImportable`, the code host's repositories, read at each search, each code host chosen and each **Load more** of the import dialog, and `useImportChoices`, the code hosts to choose from, which reads the same cache entry as the default listing |

**A read a dialog decides on** — who can take a plan (Reassign), what keeps a member (Deactivate) — is `READ_ON_OPEN` (`staleTime: 0`, `gcTime: 0`), its hook called by a component inside the dialog's content: the content unmounts when the dialog closes, the answer is dropped with it, and the next opening reads again behind its loading state instead of showing the last answer while it does. An `enabled: open` on a hook of the dialog itself would keep that answer, since the dialog stays mounted. **The Runner asking with a code** on Settings › This machine (`usePairing`, `runnerKeys.pairing(code)`) is read the same way, once the code typed is whole (`enabled`) and never polled: **Pair with this code** decides on it, so a code typed again is read again rather than answered from the cache, the page coming back into view reads it again, and a read that fails then wins over the Runner found before (`askingStateOf`). Pairing ends that read (`usePairRunner`'s `ends`), so that the pairing it used up is not read for its 404 on the way out ([runner](runner.md#the-page)).

The tracker reads (`useProjectTickets`, `usePlanEpics`) have `retry: false`: a refused search is shown at once, and a slow one is not asked twice.

**The run log** ([`useRunLog`](../apps/web/src/features/runs/queries.ts), [runs](runs.md)) is a query whose function reads only the lines after those already in the cache (`afterSeq`, `LOG_PAGE_SIZE` lines per request, page after page, through `readLinesAfter` in [`run-log.ts`](../apps/web/src/features/runs/run-log.ts)) and appends them. While the session is live it is polled under `log(id, true)`; once it ended, one more read under `log(id, false)`, seeded with the live lines and stale from the start, brings the last lines (the result).

## Paged lists

The API pages long lists by a cursor: a page answers `{ items, next }`, `next` is the id of its last item, and the next page is asked with `before=<next>` ([`PaginationUtils`](../apps/api/src/common/utils/pagination.utils.ts), `PAGE_SIZE = 50` in `common.constants.ts`; [http-edge](http-edge.md)). [`usePagedQuery({ queryKey, readPage, enabled })`](../apps/web/src/lib/query/use-paged-query.ts) wraps `useInfiniteQuery`; `readPage(before)` is a function of the feature's `api.ts` (`listTriages`, `listTickets(filter, before)`, `listDoneHumanActions`, `listRuns(query, before)`), so the path never leaves it and the type of a page is the contract's, inferred:

- `initialPageParam: undefined`: the first page is asked with no `before` (`searchParams` drops it);
- `getNextPageParam: last.next ?? undefined`: no next page once `next` is `null`;
- `select` flattens the pages, so `data` is `T[]`, the items of every page loaded so far;
- `refetchInterval: LIVE_MS`: every loaded page refreshes while the list is mounted;
- the web never sends `limit`: a page is the API's 50;
- its `queryFn` is `pageInTurn(readPage)` ([`page-in-turn.ts`](../apps/web/src/lib/query/page-in-turn.ts)), as every infinite query's is (the lint refuses a function written there): it reads the `signal`, so a list nobody shows any more is stopped, and keeps what it had. Its pages are asked one after the other, each in the tenant shown at that moment ([`tenant.ts`](../apps/web/src/lib/http/tenant.ts)): left to go on, a list of one organization half read when another is shown would put the other's pages among its own ([`use-paged-query.test.tsx`](../apps/web/src/lib/query/use-paged-query.test.tsx)).

Four lists are paged by `usePagedQuery`: `useDoneHumanActions` (the done human actions), `useTriages` (the triages), `usePlans` (the plans of the sidebar) and `useScopeRuns(scope)` (the sessions of a plan, a ticket or a project's triages beside the one shown, under `runKeys.scope(query)`, not read — `enabled: false` — for a session of none of them). The import dialog's `useImportable` and the base branch picker's `useBranches` are infinite queries of their own, by the code host's cursor (`cursor` sent, `nextCursor` answered: opaque, the API's adapter's), never polled; `useImportable(codeHost, query)` and `useImportChoices()` share one `infiniteQueryOptions` (`importableOptions` of the workspace's `queries.ts`), and the choices are a `select` of the first page of the default listing (`''` code host, no search) — one cache entry, so the dialog asks the code host once to open, and the choices stay while a search or another code host is read; the picker's **Load more branches** is its list's last option rather than `LoadMore`, with the same `nextPageErrorOf`. Under each, [`LoadMore`](../packages/ui/src/organisms/LoadMore.tsx) loads one more page, disappears after the last, and shows the failure of the page it asked for (`nextPageErrorOf`: only when `isFetchNextPageError`), leaving the pages already loaded ([design-system](design-system.md)).

The list CONTEXT.md says is always listed in full, the open human actions, uses a plain `useQuery` on the same endpoint and keeps only `items` (`select`): `useOpenHumanActions` (`HumanActionsService.list` answers every open item with `next: null`, [`human-actions.service.ts`](../apps/api/src/work/human-actions/human-actions.service.ts)).

## The four states: `Async`

A page renders a query through [`Async`](../packages/ui/src/organisms/Async.tsx) ([design-system](design-system.md)), which decides, in this order:

| The query | Shown |
| --- | --- |
| `isLoadingError` (the first read failed, nothing to show) | `ErrorNotice` with the error |
| `data === undefined` | `loading` (a `Loading` spinner by default) |
| `isEmpty(data)` | `empty` (what the list will hold, and how to fill it) |
| otherwise | the children with the data, under a `StaleNotice` when `isRefetchError`: *Could not refresh: what is shown may not be current.* |

So a failed poll keeps the data on screen with one quiet line — under `npm run dev` the API restarting is the common failure, not the rare one — and pending, failed and empty are never one silent nothing. A page whose title does not depend on its data keeps its `Page` outside `Async`, so the title stays on loading and on error; a page titled by its data (a plan, a session, a Builder ticket) is inside.

## Writes: `useWrite`

```ts
// lib/query/use-write.ts
export const useWrite = <TInput, TOutput>(mutationFn, effects: readonly WriteEffect[], ends: (input: TInput) => readonly QueryKey[] = NO_READS, staleOnRefusal: (input: TInput) => readonly QueryKey[] = NO_READS) => …
  onError: async (_error, input) => {
    // the reads the refusal makes stale are read again, each by its exact key
    await Promise.all(staleOnRefusal(input).map((queryKey) => client.invalidateQueries({ queryKey, exact: true })));
  },
  onSuccess: async (_output, input) => {
    // the reads the write ends are stopped, and left out of what its effects read again
    await Promise.all(ended.map((queryKey) => client.cancelQueries({ queryKey, exact: true })));
    await applyEffects(client, effects, endedHashes);
  }
```

Every write of the dashboard is built with it, and **states its effects**: what it changed, named once, never the keys of another feature (D197; decision row "A write of the dashboard states what it changes", [CONTEXT.md](../CONTEXT.md#decisions)). [`lib/query/effects.ts`](../apps/web/src/lib/query/effects.ts) holds the closed list (`WriteEffect`) and, for each effect, the key prefixes it reads again (`EFFECT_READS`, read when a write runs, in the tenant shown), prefix over precision; `readsOf` joins the prefixes of several effects, each once, and `applyEffects` invalidates them, but the reads the write ended:

| Effect | What happened | Read again |
| --- | --- | --- |
| `session` | a session queued, started or ended | the sessions, the slots (`actors`), the alerts (`overview`) |
| `ticket` | a ticket's state, its Builder ticket or its planned ticket | Work (`delivery`), the Builder (the tickets of the projects included), the plans, the slots, the alerts |
| `plan` | a plan, its title or its tickets | the plans, the tickets of the projects |
| `planDrafts` | a plan's ADRs or domain terms | the plans |
| `project` | the projects | `workspace`, the tickets of the projects, the slots, the alerts |
| `connector` | a connector or its credential | the connectors, `workspace`, the tickets of the projects, the slots, the alerts |
| `harness` | the harness, its model, its configuration or its API key | the harness, the slots, the connectors, the alerts |
| `harnessRead` | a check or a usage asked of the Runner | the harness |
| `humanAction` | an item of the to-do list | Work, the slots, the alerts, `workspace` (a project's count) |
| `people` | the members, the teams, the invitations | `people`, and who is asking (`membersKeys.me`) |
| `runner` | the member's Runner paired or revoked | the Runner, its worktrees, the sessions, the alerts |
| `worktrees` | a worktree listed again or deleted | the worktrees |
| `triage` | the triages | the triages |
| `settings` | the member's settings | `workspace`, the alerts |
| `scan` | the listing of the folder asked | the listing (`workspaceKeys.scan`) |
| `prompts`, `blocks` | a Custom prompt, a block | the prompts, the blocks |
| `policies` | a line of the Policy | the Policy and what it refused (`policiesKeys.view`, `refusals`) |
| `permissionRequests` | a Permission request answered | the requests, the Policies |
| `organization` | the organization's settings | the organization's settings |

A write states one effect or a few, often as a constant its feature names. E.g., in [`features/runs/queries.ts`](../apps/web/src/features/runs/queries.ts):

```ts
// A session cancelled frees its slot, and whatever it worked on: a ticket, a planned ticket, a plan's turn.
export const useCancelRun = () => useWrite(cancelRun, ['session', 'ticket']);
```

A write that does one of several, chosen as it runs, states the effects of them all: `useRestartStopped`, beside it, resumes a ticket or starts a planned one again (D206), and reads again what either changed.

The `useMutation`s not built with it either write nothing on the server — `useCopyInvitationLink` (invitations) reads an invitation's link within the click and hands it to the clipboard (D43), and `useCopyText` ([`lib/clipboard/use-copy-text.ts`](../apps/web/src/lib/clipboard/use-copy-text.ts)) copies a text `useCopyPlatformInvitationLink` does the same for an invitation the platform made — or change nothing any page reads: `useMakePasswordLink` and `useMakeAdminPasswordLink` (a password link, shown once: a member's, an organization admin's from the control panel) and `useChangePassword` (the person stays who they are) (passwords) — or **change who is asking** (D115): `useSignIn` and `useSignOut` (sign-in, `useChangeOfPerson`), `useAcceptInvitation` and `useJoinInvitation` (invitations), `useSetPasswordFromLink` (passwords). Those five remove every query on success (`client.removeQueries()`), rather than invalidate a prefix: every read was of the person before, none is shown to the next, and each is read again by whoever asks for it — the page that waits for who is asking shows `Loading` meanwhile ([teams](teams.md#sign-in)).

TanStack refetches the mounted queries under the effects' prefixes at once and marks the others stale; because `onSuccess` returns the promise, the write stays `isPending` until those refetches have answered. Both optional arguments default to `NO_READS` (no key).

- **A write names the reads it ends.** The third argument gives, from the write's input, the exact keys of the reads the write makes meaningless. They are cancelled and not read again: the page still showing the record, until its write's `onSuccess` navigates away or closes, would otherwise read its `404` (or a refusal) and show it on the way out. Four writes name one: `useDeletePlan` (`planKeys.detail(id)`), `useCancelBuilderTicket` (`builderKeys.detail(id)`), `useReassignPlan` (`planKeys.assignees(id)`: who could take the plan, which its dialog read; the dialog closes, and reads it again when it opens) and `useDeactivateMember` (`teamsKeys.deactivation(memberId)`, the same for what kept the member).
- **A write names the reads its refusal makes stale.** The fourth argument gives, from the input, the exact keys a refusal shows to be behind: `onError` invalidates each (`exact: true`), and the write stays pending until they have answered, so the page shows what the refusal says. Two writes name them: `useReassignPlan`, `planKeys.assignees(id)` and `planKeys.detail(id)` — a session started, a repository missing, the plan moved meanwhile are then on screen under the refusal ([plans](plans.md)); `useDeactivateMember`, `teamsKeys.deactivation(memberId)` — the work come since the dialog opened ([teams](teams.md)).

A write that queues a session states `session` beside its own effects: Resume (`useResumeTicket`, [tickets](delivery.md)) and delivery's `useAnswerHumanAction` (D159: the answers to a stopped session's questions, which close its item and resume its ticket) both state `TICKET_RESUMED`, `['ticket', 'project', 'session']`.

No write puts its answer into the cache (`setQueryData` is not used) or updates optimistically, and no `onError` reads anything again but `useWrite`'s own and the client's re-read of who is asking. Each feature node lists its writes and their effects.

**An answer that lands on its own applies an effect too.** The listing of the folder the member's Runner sends is no write's answer: `useScan` ([workspace](workspace.md#the-page)) applies the `project` effect through `applyEffects` when it lands, so no list of reads is written outside the table.

**Where a write's error goes.** One `ErrorNotice` per mutation, beside the control that wrote; in a list, each row's control calls its own hook (`TicketMenu`, `HumanActionRow`, the `StartWorkflow` of a row of the tickets of the projects), so a failure, and a spinner, belong to one row.

## Gotchas

- **A write is pending until what its effects read again has refetched.** On the Builder a Start states `ticket`, whose prefix is `builderKeys.all`, the tickets of the projects included (each carries its Builder ticket), so its spinner waits for the tracker's read of up to 1,000 tickets per site, and so does every write whose effects read the tickets of the projects — `ticket`, `plan`, `project`, `connector`: a connector, the projects, a plan's title, tickets or session, a ticket of Work, QA done, a cancelled session, a Reassign, a New triage — while the Builder is on screen.
- **Every loaded page is refetched, one after another.** An infinite query refetches its pages in sequence from the first, every 5 s and after every write: a list grown to five pages with **Load more** costs five requests per tick.
- **Each refetched page follows the fresh cursor.** On refetch the first page is asked again with its old param, and each next one with `getNextPageParam` of the page just fetched: rows that arrived meanwhile shift the boundaries instead of being skipped.
- **A disabled query is pending forever.** In v5 `enabled: false` with no data keeps `data` `undefined`, which `Async` renders as loading: a disabled list (`useDoneHumanActions`) is rendered only once it is enabled; a disabled read (`useTicket` of Work's row menu, until it opens) is read for what it holds, never rendered by `Async`.
- **Background tabs stop polling.** `refetchIntervalInBackground` is off: the sidebar badge and the alerts freeze in a hidden tab and catch up on focus.
- **A key read at module load is no tenant's.** A key object's static key is a getter that calls `inTenant` when it is read: a constant built from it at module load (`const X = [runKeys.all]`) would be keyed in no tenant (`[null, 'runs']`) for the life of the page, and its writes would invalidate nothing: the effects' table is a table of functions (`EFFECT_READS`), read when a write runs. ESLint refuses a key read in a module's top-level declaration and not inside a function (`KEYS_AT_MODULE_LOAD`).

**A change of person** ([`use-change-of-person.ts`](../apps/web/src/lib/query/use-change-of-person.ts), D115): signing in or out, joining with a password, accepting an invitation and setting a password from a link change who is asking, so `useChangeOfPerson` removes every query of the cache on success (`client.removeQueries()`) rather than invalidate prefixes as `useWrite` does — no prefix names everything a person read; a refused one keeps them, the person being still who they were ([`use-change-of-person.test.tsx`](../apps/web/src/lib/query/use-change-of-person.test.tsx)).

## Against the standards

- **An effect invalidates what a landed answer saved** — `useScan` ([workspace](workspace.md#the-page)) watches the listing's `answeredAt` in a `useEffect` and applies the `project` effect when it moves: the Runner's answer arrives on its own, so no write's `onSuccess` sees it → a cache subscription (`QueryCache.subscribe`) in `lib/query`, once a second feature waits on an answer that changes other reads.
- **A failed count is zero** — the sidebar's Work badge reads `useOpenHumanActions().data?.length ?? 0` ([`nav-badges.ts`](../apps/web/src/app/shell/nav-badges.ts)): a failing read looks like nothing waiting ([app-shell](app-shell.md)).

## Tests

- **What each effect reads again**: [`effects.test.ts`](../apps/web/src/lib/query/effects.test.ts) runs a write stating each effect alone through `invalidatedBy` ([`test/invalidation.tsx`](../apps/web/src/test/invalidation.tsx)) — the app's query client holding one read under each of 22 probes (actors, the Builder, runs, delivery, the tickets of the projects, the plans' list, one plan's own page, overview, workspace, connectors, harness, the member's Runner, its worktrees, people, who is asking, triage, prompts, blocks, the Policy, the Permission requests, the organization's settings, the listing of the folder), the API answering 204 — and names the probes each invalidated: a `Record` over the effects, so an effect added without its row does not compile, and each row emptied fails its own test. Two effects sharing reads read them once.
- **What each write reads again**: the `queries.test.ts` of actors, builder, connectors, delivery, harness, invitations, members, plans, runs, teams, tickets, triage, workspace and the Runner (pairing, revocation, its worktrees' Refresh and Delete) run their writes through `invalidatedBy` and name the probes, so a write stating the wrong effect fails; `useDeletePlan` is asserted to leave its plan's own read alone. The writes of the prompts, the Policies, the Permission requests and the organization's settings are proven only through their effect's row.
- **What a refusal reads again**: [`PlanPage.test.tsx`](../apps/web/src/features/plans/PlanPage.test.tsx) refuses a Reassign because a session started meanwhile and asserts who can take the plan is read again; `staleAfterRefusalOf` (the same probes, the API answering 409) runs the worktrees' `staleOnRefusal` — the other writes' are not run by a unit test.
- **The re-read of who is asking**: [`AppShell.test.tsx`](../apps/web/src/app/shell/AppShell.test.tsx) refuses a page's read `NOT_SIGNED_IN` and asserts the sign-in page opens at once ([app-shell](app-shell.md#tests)); the writes that change who is asking have no test of what they remove.
- [`next-page.test.ts`](../packages/ui/src/organisms/next-page.test.ts): a failed next page is shown under **Load more**, a failed refresh is not (it is `Async`'s).
- [`run-log.test.ts`](../apps/web/src/features/runs/run-log.test.ts): the log is read after the last line held, page after page, until a short page.
- Every page test renders through `renderPage` with the app's `createQueryClient()` (one default changed: retries off). The tests of Work, Plans, a plan, a session, Projects, Connectors and Harness (the plan usage) have a case where a refresh fails while data is on screen, asserting the data stays with the stale line ([testing](testing.md)); those of the Builder, the Runner, Teams and Triage have none.
- The API's cursor itself (`PaginationUtils`) is tested in [`pagination.spec.ts`](../apps/api/test/common/pagination.spec.ts).

Every spec, what it proves and its describes: [generated/server-state.md](generated/server-state.md#tests).
