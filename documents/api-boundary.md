# API boundary

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/api-boundary.md](generated/api-boundary.md) (D190).

Every request of the dashboard to the API goes through one function, and every request and response is typed by the API module's own contract files. This node is the seam between the two apps: what goes on the wire, how a refusal reaches the screen, and how a form refuses what the API would refuse. It belongs to no bounded context; it carries all of them.

## The client

[`lib/http/client.ts`](../apps/web/src/lib/http/client.ts) holds the only `fetch` of the dashboard. **One `fetch` per application** (D178, CLAUDE.md §5): the control panel has its own copy, its one `fetch`, in `apps/admin` ([admin](admin.md)), and the interface's package has none.

`request<T>(method, path, body?)`:

1. `fetch('/api' + requestPathOf(path))`: **in the tenant shown** ([`lib/http/tenant.ts`](../apps/web/src/lib/http/tenant.ts)), a route of the work is sent under the tenant's mount, `/tenants/<id><path>`, at its own path — the API serves the work there and nowhere else (D174): the member's workspace is `/workspace`, the tenant's settings `/settings` —, but for the person's own routes, sent as they are: those outside every tenant, named once in the API's contract (`ROUTES_OF_THE_PERSON`, [`tenants.constants.ts`](../apps/api/src/tenants/tenants.constants.ts)) and held to the API's routes by the isolation suite's inventory ([tenancy](tenancy.md#the-member-guard)). Outside every tenant (the sign-in, a registration, an invitation's link) a path is sent as it is. The tenant is the one the frame shows ([app-shell](app-shell.md#the-tenant-in-the-url)), so a feature's `api.ts` never names it. The prefix is the API's global prefix ([`edge.ts`](../apps/api/src/common/edge.ts), `setUpEdge`, which `main.ts` calls: `setGlobalPrefix('api', { exclude: ['mcp'] })`). Behind the proxy (D93) the dashboard is served at `TILLERLY_PUBLIC_URL` with the API, one origin, and `/api` goes to the API there ([http-edge](http-edge.md#behind-a-proxy-d93)). In development Vite proxies `/api` to `127.0.0.1:<TILLERLY_PORT>` and holds the call while the API restarts (`wait-for-api` in [`vite.config.ts`](../apps/web/vite.config.ts), up to 30 s); the API never serves the dashboard ([D106](../CONTEXT.md#decisions), [build-and-tooling](build-and-tooling.md)).
2. Headers: `Content-Type: application/json` only when a body is given; no other header, no credentials option, no `AbortSignal`.
3. **A network failure** (the `TypeError` of `fetch`) becomes `ApiError(0, 'NETWORK', <the browser's message>)`.
4. **204**: returns `undefined as T` before reading the body.
5. Otherwise reads the body as text and parses it when it is not empty. **A body that is not JSON** (a proxy's HTML page once the API is down past `wait-for-api`) is logged to the console with its first 200 characters and becomes `ApiError(<status>, 'UNREADABLE_RESPONSE', …)`.
6. **Not ok**: a body `{ code, message }` (every refusal of the API: [http-edge](http-edge.md)) becomes `ApiError(status, code, message)`; the `issues` of a `400 REQUEST_REJECTED` are not kept, since a form checks its body with the same schema before sending. Any other body becomes `ApiError(status, 'UNREADABLE_RESPONSE', '<status> <statusText>')`.
7. **Ok**: returns `parsed as T`. Nothing checks the shape at run time: `T` is the contract's type, given by the feature's `api.ts`, and the two apps ship from one commit.

The verbs, as `http.get/post/put/patch/delete`:

| Verb | Body sent |
| --- | --- |
| `get(path)` | none |
| `post(path, body = {})` | always a JSON body, an empty one for an action with no payload (`/runs/:id/cancel`, `/plans/:id/publish`): the API's local access policy refuses a write that is not JSON |
| `put(path, body)`, `patch(path, body)` | `body`, required by the signature |
| `delete(path)` | none |

**`ApiError`** extends `Error` with `status` and `code`, read from a refusal's body typed `ErrorAnswer` ([`common.validators.ts`](../apps/api/src/common/common.validators.ts), a schema, D177 of the API's `common/`). `CLIENT_ERROR_CODES` names the two codes the client makes itself, `NETWORK` (status 0) and `UNREADABLE_RESPONSE`; every other code is the API's (each module's `*.errors.ts`, and `INTERNAL_ERROR` of [`common.constants.ts`](../apps/api/src/common/common.constants.ts) for a 500).

**`searchParams(params)`** builds a query string from the defined values, in their order: it drops `undefined`, keeps `''`, `false` and `0`, and returns `''` when nothing is left, else `'?'` plus `URLSearchParams`.

## A feature's `api.ts`

Each feature has one, and it is the only place a path of the API is written: one function per endpoint, named for what it does, its body and answer typed by the contract (`import type`):

```ts
// features/runs/api.ts
export const RUNS_PATH = '/runs';
export const getRun = (id: string) => http.get<RunDetailView>(`${RUNS_PATH}/${id}`);
export const cancelRun = (id: string) => http.post<void>(`${RUNS_PATH}/${id}/cancel`);
```

The control panel's ([`features/platform/api.ts`](../apps/admin/src/features/platform/api.ts), D116) calls `/api/platform/…` like any other: the same client, the sign-in's cookie the browser sends and no `Authorization` header — the platform's token answers on the server only ([tenancy](tenancy.md#the-control-panel)); its paths are built once in the file (`organizationOf`, `invitationOf`).

An endpoint declared by another module's controller is still its page's feature's: delivery's `answerHumanAction` (D159) posts a stopped session's answers to `/human-actions/:id/answers`, which the API's `FollowUpController` declares, typed by the stops' `AnswerQuestionsBody` and the tickets' `ResumeResult`.

An endpoint two features call lives in the one below both (D198), whatever its path: a planned ticket's start, `POST /plans/:id/tickets/:ticketId/implement`, is the tickets feature's, which the plans and a session's page call.

A list read by pages is a function of one page too (`listTriages(before)`, `listTickets(filter, before)`, `listRuns(query, before)` — the sessions of a plan, a ticket or a project's triages beside a session, `GET /api/runs?planId|ticketKey|projectId&actorType`), which `usePagedQuery` is handed as its `readPage` ([server-state](server-state.md)): the path stays in `api.ts`, and the page's type is the contract's, inferred.

A body type is the `z.infer` of the module's request schema (`UpdateWorkspaceBody`, `TicketDraftBody`, `CreatePlanBody`…, in `<module>.types.ts`), so the compiler refuses a body wider than the API accepts; a query is the module's query type (`LogsQuery`, `TicketsQuery`, `HumanActionsQuery`), narrowed with `Pick`/`Omit` where the feature sends part of it (`ScopeQuery` of [`runs/run-scope.ts`](../apps/web/src/features/runs/run-scope.ts), a `Pick` of `ListRunsQuery`). Path parameters are interpolated without `encodeURIComponent` (`/plans/${id}`, `/actors/${id}/slots`): they are ids, Jira keys and closed enums.

The contract files come in through `@tillerly/contracts/*` (D177; `ErrorAnswer`, `INTERNAL_ERROR` and the units of time among them, from `@tillerly/contracts/common/*`), and the few values of the wire between the API and the Runner (a run's status, a harness's login) through the Runner's protocol, `@tillerly/runner/protocol/*` (D96, [web-architecture](web-architecture.md#the-aliases)): their types only, plus the request schemas of `*.validators.ts` and the constants of `*.constants.ts`. What the dashboard needs of a vendor comes in a view, never from a vendor's folder: the page of a ticket (`ticketUrlTemplate`, filled with `TICKET_KEY_SLOT`, D102) as the page of a pull request (`pullRequestUrl`), and what the Connectors page says of a built-in connector (`ConnectorView.guidance`, keys of the bundle typed by the contract's unions, D100). No file of the dashboard imports `@tillerly/contracts/connectors/<vendor>/…`.

**What each route answers, and its schema** (D177). The type an `api.ts` gives `http.get<T>` is
`z.infer` of a schema of the module's validators, never an interface; the dashboard parses nothing in
production, the compiler holding the shapes. Each route the dashboard reads is a row of
[`answers.constants.ts`](../apps/api/src/answers.constants.ts) (`ANSWERS`, keyed by
`METHOD /api/path/:param` as Nest declares it): the
schema of its answer, by reference only — a list or a page is a schema named in its module's validators
(`actorViewsSchema`, `runViewPageSchema`…: no schema is built in a constants file, which the lint
refuses) —, 107 routes, the control panel's left out (D178), Tillerly Desktop's reads among them
(`GET` and `PUT /api/runner/notification-mutes`, with the Runner's token, D161, D200) — and unnamed, even in the table's comment: a published
file naming `/api/platform` is refused by `npm run boundaries` ([build-and-tooling](build-and-tooling.md#the-platform-out-of-the-published-closure)) —; a refusal on any of them is `errorAnswerSchema`. The
tests parse what the API answers with it, and with each published version's
([testing](testing.md#the-answers-parsed-d177)). A route an `api.ts` reads with a type other than
`void` is a row of the table, in the same change.

## A refusal on screen

[`ErrorNotice`](../packages/ui/src/molecules/ErrorNotice.tsx) is the one component that shows a failure, beside the control whose action failed (one per mutation, [server-state](server-state.md)), and `Async` uses it for a read that failed with nothing to show. It renders a `FieldError` (`role="alert"`) with the application's sentence of the error — the interface's package knows no `ApiError` (D178): `Providers` gives it the dashboard's [`errorSentence`](../apps/web/src/lib/http/error-sentence.ts) through `ErrorSentenceContext` ([design-system](design-system.md#the-interfaces-package-d178)), as `test/render.tsx` does for the tests:

| The error | The sentence |
| --- | --- |
| an `ApiError` whose `code` has an entry in the errors bundle | that sentence (`errors:<code>`) |
| any other `ApiError` | its `message`: the API's English sentence, which names what was refused |
| an `UpdateRequiredError` (`lib/http`, D173: a `426 UPDATE_REQUIRED`, its `version` and `minimum` read from the answer by the API's `desktop-versions` contract, `@tillerly/contracts/desktop-versions/*`) | never shown as a sentence: `UpdateGate` puts the update screen in the dashboard's place ([desktop](desktop.md#the-update-on-the-dashboard-d173)) |
| another `Error` | its `message` (a bug of the dashboard, shown as it is) |
| anything else | `String(error)` |

[`en/errors.ts`](../apps/web/src/lib/i18n/en/errors.ts) holds **one sentence, by decision** (row "A refusal is shown in the API's own English message", [CONTEXT.md](../CONTEXT.md#decisions), amended by D122): the API sends the names and values of a refusal only inside its `message`, so a sentence of the dashboard keyed by code could only be vaguer. Every refusal reaches the member in the API's words but `BUSY_TRY_AGAIN` (`503`, D122), which has none, and whose sentence says what to do: "The service is busy with other work right now. Try again in a moment." ([http-edge](http-edge.md#errors-on-the-wire)).

**Too many codes**: `TOO_MANY_CODES_SENT` has its sentence in the errors bundle ([`errors.ts`](../apps/web/src/lib/i18n/en/errors.ts)) — wait, then ask for a new code —, the API's message saying the minutes; the pages that send a code by email (a registration, a password reset) show it.

## A form checked before it is sent

A form checked by the contract's schema is one module of the interface's package (D191), which the dashboard and the control panel both use: [`packages/ui/src/lib/form/`](../packages/ui/src/lib/form/form.ts) and [`SchemaField`](../packages/ui/src/molecules/SchemaField.tsx). [`form.ts`](../packages/ui/src/lib/form/form.ts):

- `parseWith(schema, body, fieldOf = FIRST_SEGMENT)` runs the contract's request schema (`createPlanBodySchema`, `createConnectorBodySchema`, `teamBodySchema`, …) on what the member typed, and answers `{ ok: true, body }` or `{ ok: false, invalid }`, the set of refused fields, so a form refuses what the API would refuse with `400 REQUEST_REJECTED`, field by field. The package takes the schema by the little it calls — a `Schema<T>` whose `safeParse` answers the data or issues with their path —, so a contract's zod schema fits and the package depends on no library of validation. A refused field is named by `fieldOf` of its issue's path: the first segment for a flat body, `LAST_SEGMENT` for a nested one, whose input is named after its leaf (a project's connectors, `projectBody` of [workspace](workspace.md); its triage, `scheduleBody` of [triage](triage.md));
- `focusFirstInvalid(scope, invalid)` moves the focus to the first refused field's control (`focusTargetOf`): the one found by its `name` (the body field it fills), never one hidden from the person; else the first control shown in the `SchemaField` named after it (`data-field`) — a group of Radix checkboxes, which give their name only to a hidden input;
- `oneOf(options, value)` is the value of a closed list a select, a toggle or the URL names, none when it names none of them — never a throw on what was typed (no `schema.parse` on a user's value); `optionOf(options, value, current)` the same with the current one for none: the one parse of a `NativeSelect`'s string, whose options come from the contract's constants (`ORGANIZATION_ROLES`, `TEAM_ROLES`, `TICKET_TYPES`, `PRIORITIES`, a schema's `options`);
- `NOTHING_INVALID` is the empty set of refused fields a form starts with.

[`bounds.ts`](../packages/ui/src/lib/form/bounds.ts) reads a bound from the schema for the sentence beside the field, so `5` and `240` are written once, by the API: `maxLengthOf` and `lengthOf` (a string's `maxLength`, `minLength`), `boundsOf` (a number's `minValue`, `maxValue`), each as a `Bounds`; an array's, read off its JSON Schema, is the dashboard's `itemsOf` ([`lib/form/bounds.ts`](../apps/web/src/lib/form/bounds.ts)), the one reader that calls zod.

`useSchemaForm(parse, onValid, issues, refusal)` ([`use-schema-form.ts`](../packages/ui/src/lib/form/use-schema-form.ts)) answers `{ fieldsRef, invalid, issues, submit, onSubmit }`: `submit` parses, and on a refusal sets `invalid` and focuses the first refused input under the element `fieldsRef` is given (a callback ref: a `<form>` or a `<div>`), else forgets the last refusal and hands the body to `onValid` (the mutation) — once: a second valid submit in the frames before the request shows is refused (`useOneAtATime`, D217); a refused one holds nothing back; `onSubmit` is the same for a `<form>`, the browser's submit prevented. `refusal` is the API's refusal of the last body sent, a `LastRefusal` of [`form.ts`](../packages/ui/src/lib/form/form.ts) — `{ isError, reset }`, which a mutation is, given whole. It is forgotten once it no longer speaks of what the form says: when the schema refuses a submit, and when a field under `fieldsRef` is edited (an `input` or `change` event, listened to on that element) — a command refused, then another typed, no longer shows the first one's refusal. **The edited field's own refusal by the schema goes with it** (D230): `editedFieldOf` names the field by its control's `name` or its group's `data-field`, and it is taken out of `invalid`, the other fields keeping theirs — the schema judges it again at the next submit. That forgetting is drawn after the event (a timer at zero, as TanStack notifies): the listener runs before React's own handler of the change, and a render in between would put a controlled control back to its value before the edit; and it takes out only from the refusal the edit saw (`forgottenOf`), so that a submit made since, which judged the field as it is, keeps its refusal. **Only a refusal that stands is forgotten** (`forgetSettled`: `reset` while `isError`): a body still on its way is never reset — TanStack's `reset` detaches the mutation from the form, its pending state gone while the request runs, Save offered again, and what its `mutate(body, { onSuccess })` was to do once answered — a page opened, a dialog closed, its refusal said — never done. Every form of both applications gives it — its mutation; a team's name dialog and the credential form, handed their write's error and its `reset` (the dialog's `onOpen`, the caller's `forgetError`), make one of them (`refusalOf`); the block dialog both writes' (`useSaveBlock`'s `refusal`) —, but the expiry's editor, whose refusal its caller says; a form given none keeps the refusal until its next send. Every form of both applications uses it but the planner's composer, whose empty message is no submit at all and which holds its refusal itself.

**A field is a [`SchemaField`](../packages/ui/src/molecules/SchemaField.tsx)**, its name written once and typed by the form's issues (`FieldIssues<F>` of [`field-issues.ts`](../packages/ui/src/lib/form/field-issues.ts): a table written `satisfies FieldIssues`, so a field named after none of its rows does not compile). It draws the label (or a legend over a group of controls, or nothing for a control that names itself), the description and, while the schema refuses the field, the table's sentence (a full key of the feature's bundle, `'plans:invalid.title'`, with the schema's bounds written in the current locale, `issueValuesOf`), announced. It hands its control a `SchemaControl` — `id`, `name`, `invalid` and `describedBy`, the description and, while refused, the sentence ([`schema-field.ts`](../packages/ui/src/lib/form/schema-field.ts)) —, which the control takes prop by prop: a screen reader back on a refused field reads what it needs after its label. Each feature keeps its tables (`FIELD_ISSUES`, `PLAN_ISSUES`, `SCHEDULE_FIELD_ISSUES`…, or a function writing one by what it says: `projectFieldIssuesOf`, the tracker’s key in its own words) in its `form.ts` (the triage's in `schedule-form.ts`); a sub-component of a form takes the form's `SchemaFields<F>`.

```mermaid
sequenceDiagram
  participant Form as a form (component)
  participant Hook as useSchemaForm
  participant Parse as the feature's parse (form.ts)
  participant Schema as the contract's schema
  participant Field as SchemaField
  Form->>Hook: submit()
  Hook->>Parse: parse()
  Parse->>Schema: parseWith(schema, body, fieldOf)
  alt refused
    Schema-->>Hook: { ok: false, invalid }
    Hook->>Form: invalid, focus on the first refused input
    Form->>Field: the form (invalid, issues)
    Field-->>Form: aria-invalid, the sentence announced and in aria-describedby
  else accepted
    Schema-->>Hook: { ok: true, body }
    Hook->>Form: onValid(body): the mutation
  end
```

What only the dashboard's forms use stays in its [`lib/form/`](../apps/web/src/lib/form/): [`form.ts`](../apps/web/src/lib/form/form.ts) holds `orNull` / `inputValueOf`, the two directions of "an empty input is the API's `null`", and `soleOptionOf(options)`, the one option of a closed list that has only one: a choice of one is no choice, so the form takes it and shows no select (the tracker of a new site when the API brings one, `soleSiteTrackerOf` of connectors; the role of an invitation when the inviter may give only one). Three hooks hold a form's state, or guard it ([`use-edits.ts`](../apps/web/src/lib/form/use-edits.ts)):

- `useEdits(start)` answers `{ edits, edit, reset, saved }`: `edit(field)(value)` changes one field (`withField`: a copy with the field written on it, no spread), `reset()` goes back to the start (Discard), and `saved(sent)` is what follows a save, given the edits it sent: a field changed since keeps what was typed, every other goes back to the start — a form stays open to typing while its save is on its way. Over what the API answered, the start is no edits (`NO_PLAN_EDITS`), so a field nobody touched follows the read;
- `useKeyedEdits(key)` (the form of the record chosen in a detail pane, held by the page) is the same, keyed by the record: another key starts from no edits, so a sheet closed keeps them and another record chosen starts from what is saved; its `reset` and its `saved` clear only its own record's, so a save that ends once another is chosen leaves the other's form alone;
- `useLeaveGuard(changed)` ([`use-leave-guard.ts`](../apps/web/src/lib/form/use-leave-guard.ts)) holds a navigation of the router to another path while `changed` (`leavesForm`: a change of the search alone is not one), and answers `{ asking, stay, leave }` for `LeaveChangesDialog` of `ui/molecules`; a reload or a closed tab is not held.

Beside them, `useDebouncedValue` ([`use-debounced-value.ts`](../apps/web/src/lib/form/use-debounced-value.ts)): a value typed, once it stopped changing for `SEARCH_DEBOUNCE_MS`, so that a search asks the API once (the epics of a plan, the repositories of an import); and the two steps of a page that sends a code by email ([`code-steps.ts`](../apps/web/src/lib/form/code-steps.ts): `CodeStep` and `codeStepAfter`, a state machine; the code's length and life read from the one-time codes' constants, `CODE_DIGITS` and `CODE_MINUTES`, D189; `codeDigitsOf`, the digits of what was typed). A text on screen copied on a click is `useCopyText` ([`use-copy-text.ts`](../apps/web/src/lib/clipboard/use-copy-text.ts), each application's over its own query client), over the package's `copyText` ([`clipboard.ts`](../packages/ui/src/lib/clipboard/clipboard.ts), its refusal in the package's words): its failure is the mutation's error — the link of an invitation just made, a member's password link.

The contract the dashboard imports is each API module's `<module>.{validators,types,interface,errors,constants}.ts`, and the few files of `apps/runner/src/protocol/<module>/` it reads, each owned by its feature's node; `ANSWERS` ([`answers.constants.ts`](../apps/api/src/answers.constants.ts)) names each route the dashboard reads and the schema of its answer, which the tests parse with (D177).

## Gotchas

- **A mutation's `reset()` detaches the request on its way.** TanStack's `MutationObserver.reset()` lets
  go of a mutation still running: `isPending` turns false while the request flies, the button is
  offered again, the per-call `onSuccess` of `mutate(body, { onSuccess })` never runs, and a refusal of
  that request is never shown. So a form forgets only a refusal already received
  (`forgetSettled` of `packages/ui/src/lib/form/form.ts`, reset while `isError` alone), never a write
  on its way — `NewPlanPage.test.tsx` types during a held start and the plan still opens.

- **Every POST carries a JSON body.** `post` sends `{}` when given nothing. The API refuses a write under `/api` whose `Content-Type` is not `application/json` (`415 JSON_REQUIRED`, [security](security.md)): a request built outside the client must send it too.
- **`parsed as T` trusts the contract.** The compiler checks that the web and the API agree on a type; nothing checks that the API answers it. A view whose mapper drifts from its interface is invisible to the web.
- **A refused body is zod's report.** A `400 REQUEST_REJECTED` that gets past the form (a bound the form does not check) shows the pipe's `z.prettifyError(…)` message, multi-line, with field paths; the `issues` beside it are dropped by the client.
- **A write a page awaits is settled with `saidBeside`** ([`client.ts`](../apps/web/src/lib/http/client.ts)): `mutateAsync(…).then(done, saidBeside)` owes nothing more for an `ApiError` — its mutation's error says it beside the control —, and throws again anything else, a bug, which an empty handler would swallow.
- **A response that is not JSON is logged.** `readBody` writes the status and the first 200 characters of the body to the browser console before refusing it. What reaches that branch is a proxy's error page, not an API answer; a body that could carry a secret must never take it.

## Against the standards

None left. The errors bundle of one sentence and `ApiError.issues` never read are decided (row "A refusal is shown in the API's own English message", [CONTEXT.md](../CONTEXT.md#decisions)); a refused field is one molecule, `SchemaField` (D191); `projectBody` and `scheduleBody` name a refused field by the last segment of its path through `parseWith` (`LAST_SEGMENT`), the form's submit is written once (`useSchemaForm`), and no `schema.parse` is left on a value a member chose.

## Tests

The client has no unit test of its own: its branches (204, empty body, not JSON, a refusal, a network failure) are exercised through the screens' tests, which answer with MSW where the API serves each route, a route of the work under the tenant of the tests (`apiUrl`, [testing](testing.md)): every page test (`*Page.test.tsx`) has a case where the API refuses (`refusal(status, { code, message })`) and asserts what the member reads. The form helpers are tested through each feature's `form.test.ts`, and on their own in `lib/form/`.

Every spec, what it proves and its describes: [generated/api-boundary.md](generated/api-boundary.md#tests).
