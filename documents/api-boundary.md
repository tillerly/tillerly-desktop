# API boundary

> **Owns** the one HTTP client of the dashboard (`lib/http/client.ts`: `fetch`, `ApiError`, `searchParams`), the features' `api.ts` (one function per endpoint, typed by the API's contract files), how a refusal becomes a sentence on screen, and the form helpers that validate a body with the contract's own schema before it is sent.
> **Depends on** [http-edge](http-edge.md), [api-architecture](api-architecture.md), [web-architecture](web-architecture.md).
> **Depended on by** [server-state](server-state.md), [design-system](design-system.md), [testing](testing.md), [teams](teams.md).

Every request of the dashboard to the API goes through one function, and every request and response is typed by the API module's own contract files. This node is the seam between the two apps: what goes on the wire, how a refusal reaches the screen, and how a form refuses what the API would refuse. It belongs to no bounded context; it carries all of them.

## The client

[`lib/http/client.ts`](../apps/web/src/lib/http/client.ts) holds the only `fetch` of the dashboard. **One `fetch` per application** (D178, CLAUDE.md §5): the control panel has its own copy, its one `fetch`, in `apps/admin` ([admin](admin.md)), and the interface's package has none.

`request<T>(method, path, body?)`:

1. `fetch('/api' + requestPathOf(path))`: **in the tenant shown** ([`lib/http/tenant.ts`](../apps/web/src/lib/http/tenant.ts)), a route of the work is sent under the tenant's mount, `/tenants/<id><path>`, at its own path — the API serves the work there and nowhere else (D174): the member's workspace is `/workspace`, the tenant's settings `/settings` —, but for the person's own routes, sent as they are: those outside every tenant, named once in the API's contract (`ROUTES_OF_THE_PERSON`, [`tenants.constants.ts`](../apps/api/src/tenants/tenants.constants.ts)) and held to the API's routes by the isolation suite's inventory ([tenancy](tenancy.md#the-member-guard)). Outside every tenant (the sign-in, a registration, an invitation's link) a path is sent as it is. The tenant is the one the frame shows ([app-shell](app-shell.md#the-tenant-in-the-url)), so a feature's `api.ts` never names it. The prefix is the API's global prefix ([`edge.ts`](../apps/api/src/common/edge.ts), which `main.ts` calls: `setGlobalPrefix('api', { exclude: ['mcp'] })`). Behind the proxy (D93) the dashboard is served at `TILLERLY_PUBLIC_URL` with the API, one origin, and `/api` goes to the API there ([http-edge](http-edge.md#behind-a-proxy-d93)). In development Vite proxies `/api` to `127.0.0.1:<TILLERLY_PORT>` and holds the call while the API restarts (`wait-for-api` in [`vite.config.ts`](../apps/web/vite.config.ts), up to 30 s); the API never serves the dashboard ([D106](../CONTEXT.md#decisions), [build-and-tooling](build-and-tooling.md)).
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
refuses) —, 108 routes, the control panel's left out (D178) — and unnamed, even in the table's comment: a published
file naming `/api/platform` is refused by the export ([build-and-tooling](build-and-tooling.md#the-export)) —; a refusal on any of them is `errorAnswerSchema`. The
tests parse what the API answers with it, and with each published version's
([testing](testing.md#the-answers-parsed-d177)). A route an `api.ts` reads with a type other than
`void` is a row of the table, in the same change.

## A refusal on screen

[`ErrorNotice`](../packages/ui/src/molecules/ErrorNotice.tsx) is the one component that shows a failure, beside the control whose action failed (one per mutation, [server-state](server-state.md)), and `Async` uses it for a read that failed with nothing to show. It renders a `FieldError` (`role="alert"`) with the application's sentence of the error — the interface's package knows no `ApiError` (D178): `Providers` gives it the dashboard's [`errorSentence`](../apps/web/src/lib/http/error-sentence.ts) through `ErrorSentenceContext` ([design-system](design-system.md#the-interfaces-package-d178)), as `test/render.tsx` does for the tests:

| The error | The sentence |
| --- | --- |
| an `ApiError` whose `code` has an entry in the errors bundle | that sentence (`errors:<code>`) |
| any other `ApiError` | its `message`: the API's English sentence, which names what was refused |
| an `UpdateRequiredError` (`lib/http`, D173: a `426 UPDATE_REQUIRED`, its `version` and `minimum` read from the answer) | never shown as a sentence: `UpdateGate` puts the update screen in the dashboard's place ([runner-app](runner-app.md#the-update-on-the-dashboard-d173)) |
| another `Error` | its `message` (a bug of the dashboard, shown as it is) |
| anything else | `String(error)` |

[`en/errors.ts`](../apps/web/src/lib/i18n/en/errors.ts) holds **one sentence, by decision** (row "A refusal is shown in the API's own English message", [CONTEXT.md](../CONTEXT.md#decisions), amended by D122): the API sends the names and values of a refusal only inside its `message`, so a sentence of the dashboard keyed by code could only be vaguer. Every refusal reaches the member in the API's words but `BUSY_TRY_AGAIN` (`503`, D122), which has none, and whose sentence says what to do: "The service is busy with other work right now. Try again in a moment." ([http-edge](http-edge.md#errors-on-the-wire)).

**Too many codes**: `TOO_MANY_CODES_SENT` has its sentence in the errors bundle ([`errors.ts`](../apps/web/src/lib/i18n/en/errors.ts)) — wait, then ask for a new code —, the API's message saying the minutes; the pages that send a code by email (a registration, a password reset) show it.

## A form checked before it is sent

[`lib/form/`](../apps/web/src/lib/form/) holds what every feature's `form.ts` and every form use. [`form.ts`](../apps/web/src/lib/form/form.ts):

- `parseWith(schema, body, fieldOf = FIRST_SEGMENT)` runs the contract's request schema (`createPlanBodySchema`, `createConnectorBodySchema`, `teamBodySchema`, …) on what the member typed, and answers `{ ok: true, body }` or `{ ok: false, invalid }`, the set of refused fields, so a form refuses what the API would refuse with `400 REQUEST_REJECTED`, field by field. A refused field is named by `fieldOf` of its issue's path: the first segment for a flat body, `LAST_SEGMENT` for a nested one, whose input is named after its leaf (a project's connectors, `projectBody` of [workspace](workspace.md); its triage, `scheduleBody` of [triage](triage.md));
- `focusFirstInvalid(scope, invalid)` moves the focus to the first refused input, found by its `name` (the body field it fills);
- `orNull` / `inputValueOf` are the two directions of "an empty input is the API's `null`";
- `oneOf(options, value)` is the value of a closed list a select, a toggle or the URL names, none when it names none of them — never a throw on what was typed (no `schema.parse` on a user's value); `optionOf(options, value, current)` the same with the current one for none: the one parse of a `NativeSelect`'s string, whose options come from the contract's constants (`ORGANIZATION_ROLES`, `TEAM_ROLES`, `TICKET_TYPES`, `PRIORITIES`, a schema's `options`);
- `soleOptionOf(options)` is the one option of a closed list that has only one: a choice of one is no choice, so the form takes it and shows no select (the tracker of a new site when the API brings one, `soleSiteTrackerOf` of connectors; the role of an invitation when the inviter may give only one);
- `NOTHING_INVALID` is the empty set of refused fields a form starts with.

[`bounds.ts`](../apps/web/src/lib/form/bounds.ts) reads a bound from the schema for the sentence beside the field, so `5` and `240` are written once, by the API: `maxLengthOf` and `lengthOf` (a string's `maxLength`, `minLength`, read as a `StringMaxLength` and a `StringLength`), `boundsOf` (a number's `minValue`, `maxValue`), `itemsOf` (an array's, from its JSON Schema), each as a `Bounds`.

Three hooks hold a form's state, and one guards it, so that no form writes it again ([`use-schema-form.ts`](../apps/web/src/lib/form/use-schema-form.ts), [`use-edits.ts`](../apps/web/src/lib/form/use-edits.ts)):

- `useSchemaForm(parse, onValid)` answers `{ fieldsRef, invalid, submit, onSubmit }`: `submit` parses, and on a refusal sets `invalid` and focuses the first refused input under `fieldsRef`, else forgets the last refusal and hands the body to `onValid` (the mutation); `onSubmit` is the same for a `<form>`, the browser's submit prevented. Every form of the dashboard uses it but the planner's composer, whose empty message is no submit at all;
- `useEdits(start)` answers `{ edits, edit, reset }`: `edit(field)(value)` changes one field (`withField`: a copy with the field written on it, no spread), `reset()` goes back to the start. Over what the API answered, the start is no edits (`NO_PLAN_EDITS`), so a field nobody touched follows the read;
- `useKeyedEdits(key)` (the form of the record chosen in a detail pane, held by the page) is the same, keyed by the record: another key starts from no edits, so a sheet closed keeps them and another record chosen starts from what is saved; its `reset` clears only its own record's, so a save that ends once another is chosen leaves the other's form alone;
- `useLeaveGuard(changed)` ([`use-leave-guard.ts`](../apps/web/src/lib/form/use-leave-guard.ts)) holds a navigation of the router to another path while `changed` (`leavesForm`: a change of the search alone is not one), and answers `{ asking, stay, leave }` for `LeaveChangesDialog` of `ui/molecules`; a reload or a closed tab is not held.

```mermaid
sequenceDiagram
  participant Form as a form (component)
  participant Hook as useSchemaForm
  participant Parse as the feature's parse (form.ts)
  participant Schema as the contract's schema
  Form->>Hook: submit()
  Hook->>Parse: parse()
  Parse->>Schema: parseWith(schema, body, fieldOf)
  alt refused
    Schema-->>Hook: { ok: false, invalid }
    Hook->>Form: invalid, focus on the first refused input
  else accepted
    Schema-->>Hook: { ok: true, body }
    Hook->>Form: onValid(body): the mutation
  end
```

The refused field's sentence is rendered by one molecule, [`InvalidField`](../packages/ui/src/molecules/InvalidField.tsx): given the field, the refused set and the form's issue table, it shows the table's sentence (a full key of the feature's bundle, `'plans:invalid.title'`) with the schema's bounds written in the current locale (`issueValuesOf`, [`field-issues.ts`](../packages/ui/src/molecules/field-issues.ts)). Each feature keeps its tables (`FIELD_ISSUES`, `PLAN_ISSUES`, `PROJECT_FIELD_ISSUES`, `SCHEDULE_FIELD_ISSUES`…) in its `form.ts` (the triage's in `schedule-form.ts`).

## Where it lives

| File | Role |
| --- | --- |
| [`apps/web/src/lib/http/client.ts`](../apps/web/src/lib/http/client.ts) | the one `fetch`, `ApiError`, `CLIENT_ERROR_CODES`, `http`, `searchParams` |
| [`apps/web/src/lib/http/tenant.ts`](../apps/web/src/lib/http/tenant.ts) | the tenant shown (`showTenant`, `shownTenant`), and the path a request is sent at in it (`isOfThePerson`, `pathInTenant`, `requestPathOf`), its test |
| [`apps/web/src/lib/form/code-steps.ts`](../apps/web/src/lib/form/code-steps.ts) | the two steps of a page that sends a code by email (`CodeStep`, `codeStepAfter`, a state machine), the code's length and life from the contract (`CODE_DIGITS`, `CODE_MINUTES`, read from the one-time codes' constants, D189), `codeDigitsOf` |
| `apps/web/src/features/*/api.ts` | one function per endpoint, e.g. [`features/runs/api.ts`](../apps/web/src/features/runs/api.ts) |
| [`apps/api/src/answers.constants.ts`](../apps/api/src/answers.constants.ts) | `ANSWERS`: each route the dashboard reads and the schema of its answer, which the tests parse with (D177) |
| [`apps/web/src/lib/form/form.ts`](../apps/web/src/lib/form/form.ts) | `parseWith`, `FieldOf`, `FIRST_SEGMENT`, `LAST_SEGMENT`, `FormResult`, `NOTHING_INVALID`, `focusFirstInvalid`, `orNull`, `inputValueOf`, `soleOptionOf`, `oneOf`, `optionOf` |
| [`apps/web/src/lib/form/bounds.ts`](../apps/web/src/lib/form/bounds.ts) | `Bounds`, `StringMaxLength`, `StringLength`, `maxLengthOf`, `lengthOf`, `boundsOf`, `itemsOf`: a schema's bounds for a sentence |
| [`apps/web/src/lib/form/use-schema-form.ts`](../apps/web/src/lib/form/use-schema-form.ts), [`use-edits.ts`](../apps/web/src/lib/form/use-edits.ts), [`use-leave-guard.ts`](../apps/web/src/lib/form/use-leave-guard.ts) | `useSchemaForm`, `useEdits`, `useKeyedEdits`, `withField`, `useLeaveGuard`, `leavesForm`: a form's refused fields and its submit, its values field by field, those of the record chosen, and the question before leaving them |
| [`apps/web/src/lib/form/use-debounced-value.ts`](../apps/web/src/lib/form/use-debounced-value.ts) | `useDebouncedValue`: a value typed, once it stopped changing for `SEARCH_DEBOUNCE_MS`, so a search asks the API once (the epics of a plan, the repositories of an import) |
| [`apps/web/src/lib/clipboard/clipboard.ts`](../apps/web/src/lib/clipboard/clipboard.ts) | `copyText`: the one way text reaches the clipboard, a browser's refusal said in the bundle's words (`common:clipboard.unavailable`), a text still to be read handed over within the click ([teams](teams.md#the-writes-and-what-they-make-the-dashboard-read-again)); [`use-copy-text.ts`](../apps/web/src/lib/clipboard/use-copy-text.ts), `useCopyText`: a text on screen copied on a click, its failure the mutation's error — the link of an invitation just made, a member's password link (the control panel has its own copy, D178) |
| [`apps/web/src/lib/http/error-sentence.ts`](../apps/web/src/lib/http/error-sentence.ts), [`ErrorNotice.tsx`](../packages/ui/src/molecules/ErrorNotice.tsx) | what a failure says, and where ([design-system](design-system.md)) |
| [`apps/web/src/lib/http/error-sentence.test.ts`](../apps/web/src/lib/http/error-sentence.test.ts) | the bundle's sentence or the API's message |
| [`apps/web/src/lib/i18n/en/errors.ts`](../apps/web/src/lib/i18n/en/errors.ts) | the sentences by refusal code: `BUSY_TRY_AGAIN` alone |
| [`apps/web/vite.config.ts`](../apps/web/vite.config.ts) | the `/api` proxy and `wait-for-api` in development |
| [`apps/api/src/common/edge.ts`](../apps/api/src/common/edge.ts) | the `/api` prefix (`setUpEdge`, which `main.ts` calls) |
| [`apps/api/src/common/pipes/zod-validation.pipe.ts`](../apps/api/src/common/pipes/zod-validation.pipe.ts), [`apps/api/src/common/filters/domain-exception.filter.ts`](../apps/api/src/common/filters/domain-exception.filter.ts) | what a refused request answers ([http-edge](http-edge.md)) |
| `apps/api/src/<module>/<module>.{validators,types,interface,errors,constants}.ts`, and the few of `apps/runner/src/protocol/<module>/` the web reads | the contract the web imports (each owned by its feature node) |

## Gotchas

- **Every POST carries a JSON body.** `post` sends `{}` when given nothing. The API refuses a write under `/api` whose `Content-Type` is not `application/json` (`415 JSON_REQUIRED`, [security](security.md)): a request built outside the client must send it too.
- **`parsed as T` trusts the contract.** The compiler checks that the web and the API agree on a type; nothing checks that the API answers it. A view whose mapper drifts from its interface is invisible to the web.
- **A refused body is zod's report.** A `400 REQUEST_REJECTED` that gets past the form (a bound the form does not check) shows the pipe's `z.prettifyError(…)` message, multi-line, with field paths; the `issues` beside it are dropped by the client.
- **A response that is not JSON is logged.** `readBody` writes the status and the first 200 characters of the body to the browser console before refusing it. What reaches that branch is a proxy's error page, not an API answer; a body that could carry a secret must never take it.

## Against the standards

None left. The errors bundle of one sentence and `ApiError.issues` never read are decided (row "A refusal is shown in the API's own English message", [CONTEXT.md](../CONTEXT.md#decisions)); `InvalidField` is one molecule; `projectBody` and `scheduleBody` name a refused field by the last segment of its path through `parseWith` (`LAST_SEGMENT`), the form's submit is written once (`useSchemaForm`), and no `schema.parse` is left on a value a member chose.

## Tests

[`tenant.test.ts`](../apps/web/src/lib/http/tenant.test.ts): in a tenant, a route of the work goes under its mount at its own path, `/workspace` and `/settings` among them, its query kept, the tenant's id encoded; a route of the person's own is sent as it is, and a path that only starts like one is not one; with no tenant shown, a path is sent as it is. [`error-sentence.test.ts`](../apps/web/src/lib/http/error-sentence.test.ts): a refusal whose code the errors bundle has shows the bundle's sentence (`BUSY_TRY_AGAIN`), any other the API's `message`. The client has no unit test of its own: its branches (204, empty body, not JSON, a refusal, a network failure) are exercised through the screens' tests, which answer with MSW where the API serves each route, a route of the work under the tenant of the tests (`apiUrl`, [testing](testing.md)): every page test (`*Page.test.tsx`) has a case where the API refuses (`refusal(status, { code, message })`) and asserts what the member reads. The form helpers are tested through each feature's `form.test.ts`, and on their own: `soleOptionOf`, `parseWith` by the first and the last segment, `oneOf` and `optionOf` in [`lib/form/form.test.ts`](../apps/web/src/lib/form/form.test.ts); the bounds in [`bounds.test.ts`](../apps/web/src/lib/form/bounds.test.ts); `useEdits` in [`use-edits.test.ts`](../apps/web/src/lib/form/use-edits.test.ts); `useSchemaForm` in [`use-schema-form.test.tsx`](../apps/web/src/lib/form/use-schema-form.test.tsx) (a refused field said and focused, nothing sent; fixed, the body sent and the refusal forgotten). [`clipboard.test.ts`](../apps/web/src/lib/clipboard/clipboard.test.ts): a browser with no clipboard refused in the bundle's words, never the browser's; a text still to be read written once it is read.
