# Fake control plane

> **Owns** `apps/fake-control-plane` (`@tillerly/fake-control-plane`, D172): the control plane a contributor develops Tillerly Desktop, the dashboard and the Runner against, with no API and no database — TypeScript on `node:http`, its acme world in memory, every row of `ANSWERS` and every route of the Runner's wire answered, the `/mcp` relay answered with examples, a `/_control` for its tests —, and its tests in `npm run verify`.
> **Depends on** [api-boundary](api-boundary.md) (the contracts and `ANSWERS` it answers by), [runner](runner.md) (the protocol: `RUNNER_ROUTES`, the job, the reports, the pairing), [workflow-mcp](workflow-mcp.md) (the tools' shapes), [tenancy](tenancy.md) (the sign-in, the tenants, the routes under a tenant), [testing](testing.md), [build-and-tooling](build-and-tooling.md) (its boundary, the contracts' export).

It is what the public repository's contributors run instead of the closed API (D172): `npm run fake -w @tillerly/fake-control-plane` listens on `127.0.0.1:4180` (`--port`, or `TILLERLY_FAKE_PORT`), prints the example person's email and password, and is reached by the dashboard's Vite with `TILLERLY_PORT=4180`, by a Runner with `--url http://127.0.0.1:4180`, by Tillerly Desktop with its `--url`. `npm run dev` is unchanged.

## What it answers

**Every row of `ANSWERS`** (104 today, [`answers.constants.ts`](../apps/api/src/answers.constants.ts)) and every other route of the dashboard the API has — the sign-in, the `204`s and `202`s, `GET /api/health` — listed by hand in its inventory ([`inventory.constants.ts`](../apps/fake-control-plane/test/support/inventory.constants.ts)). The API's list of the tickets, `GET /api/tenants/:tenantId/tickets`, is not answered: no client reads it (the dashboard reads a ticket by its id). **One mount, as the API's** (D174): every route of the work is a door under its tenant, `/api/tenants/:tenantId/<path>`, by its true name — the member's workspace `…/workspace`, the tenant's settings `…/settings` —, and the same path under `/api` alone reaches no route (`404 NOT_FOUND`); only the person's routes (the contract's `ROUTES_OF_THE_PERSON`: `/api/me`, `/api/runners`, the Runner's `/api/runner`, the sign-in and what comes before one, `/api/health`) stand outside a tenant. The tenant is a parameter of the door like any other ([`router.service.ts`](../apps/fake-control-plane/src/http/router.service.ts)), the one the person is admitted in (`TENANT_NOT_FOUND` for a tenant not theirs); a route of the person's names none and acts in their organization, else their own (`AcmeWorld.defaultTenantOf`).

**Every request is parsed by its contract, every answer by its schema before it leaves**: a route is written by [`RouteDefinitionsUtils`](../apps/fake-control-plane/src/http/utils/route-definitions.utils.ts) — `answered(door, …)` answers the row's schema of `ANSWERS`, `json(door, schema, …)` the protocol's or a contract's, `empty` 204 (or the status it names), `either` a body or none (the relay), `stream` Server-Sent Events —, its body and query parsed by the schemas it names (a refusal `400 REQUEST_REJECTED` with zod's summary and its issues, as the API's pipe), its caller admitted first (a person signed in, a paired Runner, or anyone). An answer its own schema refuses is the fake's mistake: `500` with the issues said whole (`FakeAnswerInvalid`), so that it fails at once where it was made. A POST answers 201 unless its route says otherwise, as Nest does.

**Its local access policy, before any route** ([`local-access.utils.ts`](../apps/fake-control-plane/src/http/utils/local-access.utils.ts), `LOCAL_ACCESS_RULES` of `http.constants.ts`): a real Runner may be paired to the fake, and a page of the contributor's browser must not make it start a session on their machine — `/_control/jobs` names the job's project, its prompt and its harness. As the API's (`common/local-access.ts`): a Host that is not a loopback name (`127.0.0.1`, `localhost`, `[::1]`, any port) is refused `403 HOST_NOT_ALLOWED` (DNS rebinding); a request another site made the browser send (`Sec-Fetch-Site` neither `same-origin` nor `none`) `403 CROSS_SITE_REQUEST`; a POST, PUT or PATCH whose type is not JSON — even with no body, the form a page sends without a preflight — `415 JSON_REQUIRED`. The fake answers no preflight (no CORS), so no other site's page sends it JSON. And `/_control/jobs` names one of the example's projects or none: a project the world does not hold is refused `400 NOT_AN_EXAMPLE_PROJECT`, since a job's remote is what the Runner finds a clone by, and another would point a session at a real clone of the contributor's. The API's other rules — the dashboard's `Origin` on a write, a bearer on `/api/runner` — are left out: the fake's dashboard runs on a port of the contributor's choice, and the Runner's routes refuse a missing token by their caller.

**Schema rules only**: a write is accepted and changes the memory while the process lives — a plan made shows in the list, a team created in Settings › Teams —; the fake refuses what the schemas refuse, an id its world does not hold (404 with the API's code), a person's own tenant on an organization's route (`NOT_AN_ORGANIZATION`), and a sign-in that fails. No rule of the domain: no last admin kept, no slot counted, no plan's state machine.

## Its world

**The acme world**, written by hand and typed by the contracts, apart from the dashboard's test fixtures: [`world.constants.ts`](../apps/fake-control-plane/src/world/world.constants.ts) holds the people — Robin Example (`robin@acme.example.com`, the example person whose password the fake prints), their own tenant, and Acme, a team (Platform) with Robin, its admin, and Sam, a member — and the ids the domains share (`ACME_IDS`, `ACME_TICKETS`, `ACME_REPOSITORIES`). Each domain builds its own rows from them, every field written by a builder (`*.builders.ts`): two projects (storefront, ledger), a Jira and a code host connector, the harness, a Policy, prompts and blocks, a plan with its drafts, Builder tickets, sessions ended and one running, a Permission request, outcomes of a few days.

[`AcmeWorld`](../apps/fake-control-plane/src/world/acme-world.ts) keeps the people and every domain's state by tenant — a [`TenantStore`](../apps/fake-control-plane/src/world/tenant.store.ts) per domain, built from the example the first time a tenant is read —, the instant it began (every date of the example is counted back from it), and a counter for the ids a write gives. `POST /_control/reset` rebuilds it all and forgets every sign-in, pairing, stream and mute, and the minimum of Tillerly Desktop.

**The minimum of Tillerly Desktop** (D173): none at the start, as the API has none until its first release; `POST /_control/desktop-minimum { minimum }` sets one, and from then on [`DesktopMinimumService`](../apps/fake-control-plane/src/desktop-versions/desktop-minimum.service.ts), after the local access policy, refuses any request whose `Tillerly-Client` names an older version `426 UPDATE_REQUIRED` with the minimum beside, as the API answers it ([http-edge](http-edge.md#a-tillerly-desktop-under-the-minimum-d173)) — the update screen is proven against the fake.

## Signing in

By the browser's cookie (`tillerly_sign_in`, HttpOnly, SameSite=Strict) or by **Tillerly Desktop's headers** (the protocol's `DESKTOP_HEADERS`): a sign-in's client is read by the API's own `signInClientHeadersSchema` — with `Tillerly-Client: desktop/<version>` and `Tillerly-Device-Name` it answers its token in `Tillerly-Sign-In-Token` and sets no cookie, a bearer then signs every request; a `Tillerly-Client` of another shape, or with no device named, is refused `400 REQUEST_REJECTED` as the API's pipe refuses it. A request with a cookie and a bearer is refused `400 ONE_IDENTITY_PER_REQUEST`, the API's code and words. The five routes that begin a sign-in — `POST /api/sign-in`, a registration's verification, a reset's use, a password link's use, an invitation's join — all go through [`SignInsService.beginOn`](../apps/fake-control-plane/src/identity/sign-ins.service.ts). A one-time code is always `424242`, an invitation's and a password link's token fixed in their constants: the fake sends no mail.

## The Runner's wire

The whole of it, on the protocol's schemas:

```mermaid
sequenceDiagram
    autonumber
    participant D as Dashboard or Tillerly Desktop
    participant F as Fake control plane
    participant R as Runner
    R->>F: POST /api/runner/pairings {name}
    F-->>R: code, secret, approveUrl
    D->>F: PUT /api/runners/mine {code, replace?}
    alt another machine of the person's is paired, no replace
        F-->>D: 409 RUNNER_ON_ANOTHER_MACHINE {machine, lastSeenAt, runningSessions}
    else
        F->>F: the Runner paired, the one before revoked (RUNNER_REVOKED)
    end
    R->>F: POST /api/runner/pairings/claim {secret}
    F-->>R: paired, its token
    R->>F: GET /api/runner/events (one per person, 409 for a second)
    F-->>R: ": keep-alive" every 15 s
    R->>F: POST /api/runner/hello
    F-->>R: the jobs queued while it was away
    D->>F: Run triage, Start Workflow, a plan's turn — or POST /_control/jobs
    F-->>R: event job, its tenant {id, name}
    R->>F: accepted, logs, init, result
    F-->>D: the run's page: running, its log, how it ended
    R->>F: POST /mcp, the run's token: initialize, tools/list, tools/call
    F-->>R: the run's actor's tools, each answered with its example
```

**A job only when asked**: [`SessionsService`](../apps/fake-control-plane/src/sessions/sessions.service.ts) queues a run when the dashboard starts a session — Run triage, Start Workflow, a plan's turn, and the follow-ups that start one (Resume, a stopped session's answers) — or when `POST /_control/jobs` asks one for a person; its job ([`JobsBuilders`](../apps/fake-control-plane/src/sessions/jobs.builders.ts)) goes to their Runner at once when it is greeted, else at its next hello. The run's status is a state machine (`RUN_TRANSITIONS` of [`runs.constants.ts`](../apps/fake-control-plane/src/runs/runs.constants.ts)):

```mermaid
stateDiagram-v2
    [*] --> queued: a session started
    queued --> running: accepted
    queued --> cancelled: cancelled
    queued --> failed: not_started
    running --> succeeded: result, no failure
    running --> failed: result with a failure
    running --> cancelled: cancelled
    succeeded --> [*]
    failed --> [*]
    cancelled --> [*]
```

A report that would move a run otherwise — of a run that ended, or not the Runner's person's — is refused `404 RUN_NOT_FOUND`, which the Runner reads as a run to forget. A failed session is told on the Runner app's stream (`session_failed`), unless muted; the stream opens with the count of what waits for the example person (D161).

What the dashboard asks of the Runner now — a scan, a check, a usage read, the worktrees listed or one removed — is pushed on its stream (`RunnerEvents`) with the tenant whose page asked it, refused `409 RUNNER_OFFLINE` when none is connected; a harness's CLI or login saved asks it again, as the API does: a check and a usage read, each then waiting for its answer, when a Runner is connected — none connected, nothing is asked and the save is not refused (`RunnerAsksUtils.askIfConnected`, the fake's own `RUNNER_READS`); the default model asks nothing. A Permission request a Runner reports names the session of its run — its actor, slot and tickets, as the API's mapper does; what it reports back (`/api/runner/scan`, `/harnesses`, `/usage`, `/worktrees`) is what those pages then show.

**The machine's facts are the person's** (D179): the repositories folder, a harness's CLI and what the Runner last reported of it, and the worktrees read the same in every tenant of the person's. The fake keeps no state of a person apart from a tenant's, so it keeps them in the tenant its Runner's reports are recorded in — the person's organization, else their own ([`AcmeWorld.machineTenantOf`](../apps/fake-control-plane/src/world/acme-world.ts)) — and every tenant reads them there; a tenant keeps its own projects' source, login and default model. A scan is recorded in the tenant that asked it (its `tenantId`; the person's default tenant from an older Runner that names none), a tenant the person is no member of refused `404 TENANT_NOT_FOUND` as the API refuses it. `GET /api/runner/configuration` lists the clones of every tenant of the person's, and a harness's login `account` when a tenant of theirs uses it. A person's Runner answers its state as the API derives it (`RunnerView.state`: connecting while never seen and within `RUNNER_CONNECTING_MS` of its pairing, `PRESENCES`). A job and a notification name their tenant (`AcmeWorld.workTenantOf`, "Personal" for a person's own), a notification's link under its tenant's pages as the API writes it (`/t/<tenantId>/…`); the claim of a pairing names its person (`personName`, and `memberName` for an older Runner that reads only that). A Permission request it reports lists on the dashboard, and its answer is pushed back (`permission-answered`).

**The `/mcp` relay** ([`mcp.service.ts`](../apps/fake-control-plane/src/mcp/mcp.service.ts)): stateless JSON-RPC as the API's server answers it with `enableJsonResponse` — `initialize`, `ping`, `tools/list` with the tools of the run's actor (`TOOLS_OF`, their input schemas the API's own shapes of `mcp.validators`, as JSON Schema), `tools/call` with the tool's example answer once its arguments parse (an error result otherwise, as the SDK answers one), a notification answered `202`. A run token unknown, or of another person's run, is refused 401; GET and DELETE 405.

## Where it lives

| Path | What |
| --- | --- |
| [`apps/fake-control-plane/src/main.ts`](../apps/fake-control-plane/src/main.ts), [`fake-control-plane.ts`](../apps/fake-control-plane/src/fake-control-plane.ts) | `npm run fake`, and the composition root: every collaborator built by hand, each domain's routes joined (`*.composition.ts`), the reset |
| [`src/http/`](../apps/fake-control-plane/src/http/) | The server, the router (a door by its method and path, the tenant a parameter of it), the route definitions, the reading of a request and the writing of an answer |
| [`src/identity/`](../apps/fake-control-plane/src/identity/) | The sign-ins (cookie, desktop headers, bearer), who calls a route |
| [`src/world/`](../apps/fake-control-plane/src/world/) | The acme world: its people, its ids, the stores by tenant |
| [`src/runs/`](../apps/fake-control-plane/src/runs/), [`src/sessions/`](../apps/fake-control-plane/src/sessions/) | The runs' pages and reports, the sessions started and their jobs |
| [`src/runner/`](../apps/fake-control-plane/src/runner/), [`src/runner-reports/`](../apps/fake-control-plane/src/runner-reports/) | The pairing, the streams, the hello, the notifications; the Runner's reports of its machine |
| [`src/mcp/`](../apps/fake-control-plane/src/mcp/) | The `/mcp` relay |
| [`src/desktop-versions/`](../apps/fake-control-plane/src/desktop-versions/desktop-minimum.service.ts) | the minimum of Tillerly Desktop a test sets, and its `426` |
| [`src/control/`](../apps/fake-control-plane/src/control/) | `/_control/reset`, `/_control/desktop-minimum`, `/_control/jobs` (whose, which actor, on what, its prompt, and its harness — the example's, or the Runner's script harness its real-Runner test runs); a job names one of the example's projects or none, another refused `400 NOT_AN_EXAMPLE_PROJECT` |
| `src/people/`, `teams/`, `invitations/`, `registrations/`, `passwords/`, `tenant-settings/`, `actors/`, `alerts/`, `outcomes/` | The people's and the settings' routes (`people.composition.ts`) |
| `src/projects/`, `connectors/`, `credentials/`, `harnesses/`, `policies/`, `prompts/`, `worktrees/`, `workspace/` | The projects', connectors', harness's, Policy's, prompts' and worktrees' routes (`projects.composition.ts`) |
| `src/plans/`, `builder/`, `work/`, `permission-requests/`, `reassign/` | The plans', Builder's, work's and Permission requests' routes (`plans.composition.ts`) |
| [`src/common/utils/`](../apps/fake-control-plane/src/common/utils/) | Headers, tokens, a path parameter parsed, rows found, replaced and removed, a list filtered by its query (`FiltersUtils`: a value named, or one of an item's values), a table of cases read (`CasesUtils`, `CaseTable`) |
| [`test/`](../apps/fake-control-plane/test/) | The inventory, every route called, the sign-in, the Runner's wire; the examples of every route (`test/examples/`), the client and `ACME_API`, the prefix of Acme's routes of the work the tests call (`test/support/`) |

## Gotchas

- **The fake resolves modules as a bundler** (`tsconfig.json`: `module: preserve`, `moduleResolution: bundler`): the exported contracts are a package of `"type": "module"` whose imports carry no extension, written for that resolution (their own `tsconfig.json`). Under `nodenext` the fake would typecheck in this repository only because the API's sources are CommonJS, and fail on every contract in the public copy. It runs on `tsx`, which resolves the same way.
- **A route's examples run in one order on one world** (`routes.spec.ts`): a write's example must not break a later read's, a deletion goes last, and the examples that end what the others need — the Runner revoked, the sign-in ended — are `LAST_EXAMPLES`. The pages that ask the Runner answer 202 only while it listens: the test pairs one and opens its stream first.
- **A new row of `ANSWERS` fails the inventory** until the fake answers it; a new route the API answers outside the table is not seen by the inventory unless it is listed in `inventory.constants.ts` — the inventory reads the fake's handlers, not the API's controllers (the boundary keeps it from importing them).
- **A reader several domains need lives in the world or in `common/utils/`, never in a domain**: who a person is called (`AcmeWorld.nameOf`), their organization, a team, a member in a tenant, a date before the world's start (`TimeUtils`), a row saved or a field patched (`RowsUtils`), an email compared (`EmailUtils`), a list filtered (`FiltersUtils`): a copy of one in a domain drifts from the others.
- **The state is a tenant's, not a member's**: every member of Acme sees the same projects, workspace, Policy and prompts, where the API keeps most of them per member. The person's machine facts are kept in one tenant of theirs and read from it by the others (`machineTenantOf`): a route that answers a harness or the workspace builds it from both (`HarnessesBuilders.ofPerson`, `WorkspaceBuilders.ofPerson`), and a new field of either must be put on the right side.
- **The real-Runner test reaches into the Runner** (`@runner/*`, its tests only — `npm run boundaries` refuses it in `src/`): a constructor of the Runner changed breaks [`support/real-runner.ts`](../apps/fake-control-plane/test/support/real-runner.ts) as it breaks the API's `runner-link.spec.ts`, and so does a field added to `RunnerConfig` (its `edition`, for one: both build one by hand); fix both. A Runner's class stood in for by an object cast to it (`{ for } as PauseUtils`) hides a method added later: the quick pause is a subclass of `PauseUtils`, so that `until`, which the API's start waits on for a locked keychain, is there too. Its job names the script harness (`harnessKey: 'script'`) and a plan's folder, so that no clone and no CLI is needed.
- **A refusal the API answers from its local access policy has no exported code** (`ONE_IDENTITY_PER_REQUEST`, in `apps/api/src/common/local-access.ts`, which no contract is): the fake states it again in `TWO_IDENTITIES`, and a change of it in the API is not seen by the compiler. Every other refusal's code is imported from the contract that states it — a registration's and a password reset's wrong code from the one-time codes' constants (`one-time-codes/one-time-codes.constants.ts`, D189), which `registrations/` and `passwords/` answer.

## Against the standards

- **Not NestJS**: the helpers are classes built by hand in the composition root and given through their constructors, not `@Injectable()`s; the shape is the skill's otherwise — one kind per file, tables over `if`s, no spread.
- **A table of cases is read through `CasesUtils.handle`** ([`cases.utils.ts`](../apps/fake-control-plane/src/common/utils/cases.utils.ts), its table typed `CaseTable` of `cases.types.ts`): the one place that casts a handler to its union — the scan reports, the harnesses' and the policies' builders, `ResponsesUtils`, the prompts' routes and `RunReportsService` read their tables through it —, a rule of `eslint.config.mjs` refusing any other cast (`CASES_CAST_ONCE`).
- **Example answers of the `/mcp` tools are the fake's**, not the API's shapes: no schema of a tool's answer exists to parse them by.

## Tests

In `npm run verify`, by `npm test -w @tillerly/fake-control-plane` (Vitest, `apps/fake-control-plane/test/`; [`vitest.config.mts`](../apps/fake-control-plane/vitest.config.mts): the API's contracts, the Runner's protocol and `@runner/*` read from their sources, on half the machine's cores, [`scripts/vitest-shared.mjs`](../scripts/vitest-shared.mjs)):

| Spec | What it proves |
| --- | --- |
| [`inventory.spec.ts`](../apps/fake-control-plane/test/inventory.spec.ts) | Every row of `ANSWERS` has a handler; every route of `RUNNER_ROUTES` and every report of `RUN_REPORTS` too; every handler is a row, a route listed outside the table, or the control; every handler under `/api` is under its tenant or a route of the person's (`ROUTES_OF_THE_PERSON`); none twice |
| [`routes.spec.ts`](../apps/fake-control-plane/test/routes.spec.ts) | Every route of the fake called by an example on a fresh world, a person signed in and their Runner listening, its status and its answer parsed again by its schema — `ANSWERS`', the protocol's, the refusal's, JSON-RPC's for the relay —; every route has an example |
| [`sign-in.spec.ts`](../apps/fake-control-plane/test/sign-in.spec.ts) | The cookie; the desktop's headers, its token and no cookie, the bearer after; a `Tillerly-Client` of another shape or with no device refused; a cookie and a bearer refused; a wrong password; a sign-in ended; a route of the work under a tenant of the person's, under another (`TENANT_NOT_FOUND`), and outside a tenant (no route); `/api/runners/mine` answered, and not under a tenant |
| [`local-access.spec.ts`](../apps/fake-control-plane/test/local-access.spec.ts) | A job asked cross-site refused `CROSS_SITE_REQUEST`, by a rebound host name `HOST_NOT_ALLOWED`, with no JSON type `JSON_REQUIRED`, none of them queued; the loopback's JSON admitted; a job of the control naming a project the example does not hold refused `NOT_AN_EXAMPLE_PROJECT`, nothing queued, an example's project and none taken — each watched failing with its rule taken out |
| [`real-runner.spec.ts`](../apps/fake-control-plane/test/real-runner.spec.ts) | **A real Runner**: the Runner's own classes built in the test's process as `RunnerModule` builds them ([`support/real-runner.ts`](../apps/fake-control-plane/test/support/real-runner.ts), as the API's `runner-link.spec.ts` does), over the Runner's script harness, started with the fake's URL; the code it printed approved as the dashboard approves it; a planner's job asked by `/_control/jobs` on the script harness; the run's page `succeeded`, its summary and its log's stderr line |
| [`runner-wire.spec.ts`](../apps/fake-control-plane/test/runner-wire.spec.ts) | No job unasked; Run triage, Start Workflow and a plan's turn each send one, Acme's; a session asked offline goes at the hello; the reports shown on the run's page, a late one refused; the 409 of another machine and `replace`, in the API's words; the machine's facts the person's across their tenants and a scan recorded in the tenant that asked, and refused in another person's (each watched failing with its rule inverted); what waits and a failed session each naming Acme on the app's stream; the relay's tools and a wrong run token; a reported Permission request naming its run's actor, slot and tickets; a harness's CLI saved asking the Runner a check and a usage read, its default model nothing, no Runner connected no refusal |
| [`filters.spec.ts`](../apps/fake-control-plane/test/filters.spec.ts) | `FiltersUtils`: a query's value matched, one of an item's values held (a run's tickets), every filter of a list held |
