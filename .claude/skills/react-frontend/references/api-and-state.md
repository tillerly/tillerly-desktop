# API and state

**The facts are not here.** Endpoints, bodies, refusals, key objects, the
invalidation of each write and the polling cadences live in the documentation
graph, kept current by the commits that change them:

- the **feature's node** — its endpoints, refusals, keys and invalidations
- `documents/api-boundary.md` — the one `fetch`, `ApiError`, how shapes are typed
- `documents/server-state.md` — the query client, keys, invalidation, polling
- `apps/api/src/<module>/<module>.{validators,types,interface,errors}.ts` — **the authority** for every shape

This file is the *procedure*, and the rules the UI must never pretend around.

## Calling an endpoint

1. **Read the backend first**: the module's controller (the route, the pipes)
   and its contract (the body schema, the view). Do not infer a shape from an
   existing hook or from a type somewhere in `apps/web` — that is what somebody
   believed last time, and it is how a body drifts.
2. **Import the types from the contract**, `import type`, through `@tillerly/contracts/*` —
   or `@tillerly/runner/protocol/*` for the few the Runner's
   protocol states (`apps/runner/src/protocol/`, D96). If
   the contract does not state the shape yet, adding it is a backend change:
   ask first.
3. **One function per endpoint in the feature's `api.ts`**, calling the
   `lib/http` helpers. It is the only place the path is written. Nothing else
   calls `fetch`.
4. **Add the hook in the feature's `queries.ts`**, with a key from that
   feature's key object (`lib/query/keys/<feature>.ts`, below every feature,
   D197). A literal array at a call site is a key no invalidation will match.
5. **Name the write's effects** (`lib/query/effects.ts`): what it changed, never
   the keys of another feature — a planner turn is `['plan', 'session']`
   (`PLAN_WRITE` in `features/plans/queries.ts`), and the table says once which
   prefixes each effect reads again, a prefix over precision. A new kind of
   change is a new effect, with its row in the table and in `effects.test.ts`.
   Write the write's effects in the node.
6. **Handle every refusal the route can answer** by its `code`, including the
   ones no screen reaches yet: a sentence in the errors bundle saying what the
   member reads and what they can do next.
7. **Teach the mock to refuse**, not just to succeed (`testing.md`).
8. **Update the node**, in the same change.

## Key objects

```ts
// lib/query/keys/runs.ts
const RUNS = ['runs'] as const;
const detailOf = (id: string) => [...RUNS, 'detail', id] as const;

export const runKeys = {
  all: RUNS,
  costs: [...RUNS, 'costs'] as const,
  detail: detailOf,
  log: (id: string, live: boolean) => [...detailOf(id), 'log', { live }] as const,
};
```

- Hierarchical, **every key derived from `all`** (or from a key derived from
  it), never a second literal `'runs'`: a prefix invalidates a subtree, and a
  rename is one line.
- **Every key is built by its feature's object, across features too** — and a
  write reaches another feature's reads only through an effect: the plans
  feature reading the sessions again after a planner turn states `session`,
  whose row in `lib/query/effects.ts` reads `runKeys.all`. A literal that happens to equal the key today
  goes on matching nothing after a rename — silently, because invalidating a
  key that exists nowhere is not an error.
- A filter object in a key is part of the key: two filters, two cache entries.

## Polling

The dashboard is live by polling; there is no socket and no server-sent event.

- **One named cadence per kind of data**, as a constant in `queries.ts`
  (`LIVE_MS` for what moves while an agent works, a slower one for alerts and
  usage). A number written in a hook is a cadence nobody can find.
- **Poll what moves, not what the member edits.** A configuration form that
  refetches under the cursor overwrites what is being typed; settings,
  projects and connectors are fetched on mount and on invalidation.
- `refetchInterval` pauses in a hidden tab; leave it so. A local dashboard
  polling in a background tab is load the member's laptop pays for nothing.
- **A paged list polls every page it has loaded** (`useInfiniteQuery`): keep
  the page size modest, and never poll a list the member is scrolling at a
  higher rate than its first page needs.

## Rules the UI must not pretend around

- **The API decides; the dashboard shows.** Hiding a button is presentation. A
  disabled **Run now** on a disabled project is a hint; the API refuses it
  regardless, and the page must render that refusal.
- **A claim is atomic server-side.** Two resolvers, or the scheduler and a
  click, may race for the same slot or ticket. The dashboard never checks
  "is the slot free?" before asking: it asks, and renders the answer.
- **An action hard to undo is confirmed first**, in an alert dialog: publishing
  a plan, deleting a plan or a draft, removing a credential, a connector or a
  tracked ticket (`CONTEXT.md`, Dashboard). The confirmation
  names what will be lost.
- **A secret never comes back.** A credential's view carries a `hint`; the form
  to change it starts empty, and "unchanged" is the absence of a value, not the
  old value echoed.
- **`query.data ?? []` is not a default, it is three states collapsed.**
  Pending, failed and empty become one silently empty table. Route it through
  `Async`, or say which of the three it is.
- **Never retry a 4xx.** The answer will not change. Mutations are never
  retried at all: a publish that may have reached Jira must not be sent twice.
- **A calendar day is not an instant.** A sprint's end, an expiry date: reduce
  both sides to a day before comparing, or the answer is wrong for the hours of
  the offset.
- **Optimistic updates need a rollback or they do not ship.** Polling corrects a
  lie within five seconds; a rollback corrects it at once.

## Errors

- `lib/http` turns every non-2xx into an `ApiError` carrying `status`, `code`
  and `message` from the API's `{ code, message }` body.
- A component never inspects an error: `ErrorNotice` renders it, beside the
  control whose action failed, with a title from the bundle saying what did not
  happen.
- **Every refusal `code` has a sentence in the bundle**, in `lib/i18n/en/errors.ts`,
  including the codes no screen reaches yet. The API's `message` is English for
  logs and agents; the dashboard shows its own translated sentence, and falls
  back to the `message` only for a code it does not know yet.
- Behaviour that depends on *which* refusal it was — a busy slot shown as
  "already queued" rather than as an error — reads `code`, never `message`.
  The message is for a human; it may change.
- A response the dashboard cannot read (not JSON, not the expected shape) is
  our bug: loud in the console, an ordinary error on screen.

## Forms

- A form's values are local state — `useEdits` (`lib/form/use-edits.ts`): only
  the fields the member changed, over what the API answered —, never the
  server's cache.
- The body is built by a function in the feature (`form.ts`) and validated with
  **the contract's request schema** through `parseWith`
  (`@tillerly/ui/lib/form/form`) before it is sent; `useSchemaForm`
  (`@tillerly/ui/lib/form/use-schema-form`) marks the refused fields and focuses
  the first, and each field is a `SchemaField` that names it once
  (`features/plans/components/AdrForm.tsx`).
- Build request objects without an explicit `undefined` where the schema says
  *optional*, and without a spread (`...(cond ? { field } : {})`, `{ ...a, b }`):
  what only some cases send is built by a named function of the feature's
  `form.ts`, which writes the whole body for each case.
- After a successful save, the query is invalidated and the form reads the new
  value from it — not from what it sent.
- **A component keyed by a query's answer does not own a mutation whose own
  callbacks matter.** The save re-reads the query before the mutation's own
  `onSuccess` runs; a new answer changes the `key`, React mounts a new
  component, and TanStack Query does not call an unmounted component's
  callbacks — so what they were to do never happens. `PairAnother`
  (`features/runner/components/`) renders its `PairingForm` for the Runner it
  replaces: keyed by the Runner's `pairedAt`, a pairing would mount a new form
  before the old one's `onSuccess` ran, the code would never leave the URL, and
  the new form would read it again and show "This code is not one a machine is
  asking with." under a spent code. Key by what identifies the thing edited,
  never by a value the save changes.
- **What must follow a write never depends on a component the write makes
  disappear.** It is no `onSuccess` handed to `mutate`, which a component
  unmounted never runs: a pairing turns the page without a machine into the
  page of one, its form goes as the queries are read again, and the code it was
  to clear stayed in the URL, spent, for "Pair another machine" to open on. So
  the hook takes what follows as its argument and calls it inside the
  `mutationFn`, as the API answers and before any query is read again
  (`usePairRunner(onPaired)`, `features/runner/queries.ts`). Its test serves the
  answer that unmounts the component, and asserts what had to follow.
