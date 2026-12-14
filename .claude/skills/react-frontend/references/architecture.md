# Architecture

## Where things go, and which way dependencies run

The folder shape of `apps/web/src` — today's and the target one, file by file —
is in `documents/web-architecture.md`. Read it rather than a tree reproduced
here: a folder listing in two places goes stale in one of them.

The short version, for orientation only:

```text
app → features → ui/organisms → ui/molecules → ui/atoms → ui/global.css
             ↘ lib ↗
features ──import type──▶ @tillerly/contracts/<module>/<module>.{interface,types}   (apps/api)
         ──import──────▶ @tillerly/contracts/<module>/<module>.{validators,constants} (a form's schema, a bound, a closed list)
         ──import──────▶ @tillerly/runner/protocol/<module>/<module>.*  (the Runner's protocol: the API–Runner wire, D96)
         ✗ the rest of apps/runner                                      (npm run boundaries)
```

Group by domain (`features/runs/`), never by technical layer. `packages/ui/src/` is the
one exception, because it has no domain to group by.

### A feature folder

```text
features/runs/
├── index.ts               # the barrel: what other features and app/ may import
├── api.ts                 # one function per endpoint, typed by @tillerly/contracts/runs/views/views.types
├── queries.ts             # every hook of the feature
├── pages.tsx              # RUN_PAGE, its descriptor, which app/pages.ts lists
├── RunPage.tsx            # markup and wiring
├── run-status.ts          # a rule the page reads: active, stoppable, waiting, its badge
├── labels.ts              # the label and tone table of every closed set the feature owns
└── components/
    ├── RunLogCard.tsx
    └── StopRunButton.tsx
```

Its key object and its paths are not in the folder either: they are
`lib/query/keys/runs.ts` (`runKeys`, every key derived from its `all`) and
`lib/pages/paths/runs.ts` (`RUN_ROUTE`, `runPath(id)`: the one place its path is
written), below every feature, so that no feature imports another for a key or a
link (D197, D198).

Its words are not in the folder: they are the feature's namespace of the
translation bundle, `src/lib/i18n/en/runs.ts` in the first language, so that a
translator works on one folder and never opens a component.

**A page is a descriptor, listed once.** Each feature's `pages.tsx` declares its
pages with `pageOf` or `parsedPageOf` (`lib/pages/page.ts`): path, place
(`outside`, `frame`, `settings`), its sidebar entry or Settings section, and what
renders there. `PAGES` (`app/pages.ts`) lists them in the frame's order, and the
router, the sidebar and Settings all read that list — a page cannot be routed
and not offered, or the reverse.

A feature imports another feature **only through its barrel**, and only a
feature of a lower layer in `FEATURE_LAYERS` (`eslint.config.mjs`, D198): ESLint
refuses an import of a feature above or beside, of one the order does not list,
or past a barrel. What a feature needs of one above it moves down to where its
concept lives — a feature of its own when it is one (`credentials`, `tickets`,
`my-runner`). The barrels are acyclic, so their exports need no order.

## Working with shadcn/ui

**Finding the primitive, which is the step that gets skipped.** Before writing
any UI that is not domain vocabulary, open the list:

> **<https://ui.shadcn.com/docs/components>**

Read down it. It is the only reliable answer to "does this exist already?",
because the registry names things after **what they are**, not after what you
mean to do with them. `npx shadcn@latest search` confirms a name you already
suspect; it is **not** the check.

| You are looking for | It is called |
| --- | --- |
| a row with media, a title, a description and an action | `item` |
| a designed empty state | `empty` |
| a labelled input with a description and an error | `field` |
| an input with something attached to it | `input-group` |
| buttons that belong together | `button-group` |
| a loading indicator | `spinner` |
| a key or shortcut | `kbd` |
| a confirmation before something hard to undo | `alert-dialog` |
| a chat transcript (the planner conversation) | `message`, `bubble`, `message-scroller` |

**Adding one**, from `apps/web`:

```bash
npx shadcn@latest add item              # lands in the components alias of components.json
npx shadcn@latest add dialog --overwrite  # pull a newer version
```

`components.json` points the CLI at the atoms folder and at `@/lib/utils` for
`cn`, so no flags are needed. It skips files that are byte-identical, so adding
one primitive cannot quietly rewrite another.

**Read the file it wrote before using it.** The docs describe the component;
the vendored file is what this project runs, and the two can differ by a
version. Then **check that every class it references exists** in the theme: a
utility the theme never defined resolves to nothing, silently. The fix is a
variable in `global.css`, never an edit of the vendored file.

**Overriding one.** `cn()` is tailwind-merge: your class wins over the
primitive's conflicting one.

```tsx
<Item className="items-start gap-x-4 px-0 py-3">
<Button variant="outline" size="sm" className="h-9">
```

Traps worth knowing:

- **Anything built on `Button` inherits no `type`.** The vendored `Button`
  declares none, so inside a `<form>` it is `submit`. A primitive whose action
  is a `Button` underneath needs `type="button"` stated, or removing a row
  saves the form.
- **`line-clamp-none` sets `display: block`**, which silently kills a `flex`
  container and its gaps. Put wrapping text in its own element instead.
- Some primitives ship opinionated defaults (`ItemTitle` is `w-fit
  line-clamp-1`). Override deliberately, or compose around them.

**When an override becomes a molecule**: the second time you write the same
`className` on the same primitive, wrap it in `ui/molecules/` and give the
result a name.

## Worked replacements for the no-ternary table

### A closed set → tone, label, everything

```ts
// features/runs/labels.ts — data, not branching; keys, not sentences
export const RUN_STATUS: Record<RunStatus, ToneLabel<'runs'>> = {
  queued:    { tone: 'waiting', label: 'status.queued' },
  running:   { tone: 'accent', label: 'status.running' },
  succeeded: { tone: 'ok',     label: 'status.succeeded' },
  failed:    { tone: 'err',    label: 'status.failed' },
  cancelled: { tone: 'neutral', label: 'status.cancelled' },
};
```

```ts
// lib/i18n/en/runs.ts — the source bundle; the words are CONTEXT.md's
export const runs = {
  status: {
    queued: 'Queued',
    running: 'Running',
    succeeded: 'Succeeded',
    failed: 'Failed',
    cancelled: 'Cancelled',
  },
  sessions_one: '{{count}} session',
  sessions_other: '{{count}} sessions',
} as const;
```

```tsx
// features/runs/components/RunStatusBadge.tsx — LabelledBadge is the one place a tone and a key become a badge
<LabelledBadge ns="runs" badge={runStatusBadge({ status, blocked })} />
```

`RunStatus` comes from the contract. Adding a status in the API breaks the
build of the dashboard until its tone and its key are written, and a key the
English bundle does not have does not compile either — an `if/else` would have
shipped a blank badge instead.

### The tone is a variant, not a branch

```tsx
// ui/molecules/StatusBadge.tsx — three badge shapes, as CONTEXT.md requires:
// in progress is the primary badge, a problem the destructive one, every other
// state an outline badge with a coloured dot
const statusBadge = cva('', {
  variants: {
    tone: {
      accent:  '',                              // the primary badge
      err:     '',                              // the destructive badge
      ok:      'status-dot status-dot-ok',
      warn:    'status-dot status-dot-warn',
      info:    'status-dot status-dot-info',
      neutral: 'status-dot status-dot-neutral',
    },
  },
});

const BADGE_VARIANT: Record<Tone, BadgeVariant> = {
  accent: 'default', err: 'destructive', ok: 'outline', warn: 'outline', info: 'outline', neutral: 'outline',
};
```

Four `if`s returning four `<Badge>` trees become two tables. The dot colours
are theme tokens (`--success`, `--warning`, `--info`, `--muted-foreground`), not
`bg-emerald-500`. **One state, one tone, everywhere**: the table that gives a
state its tone is the only one, so *Merged* cannot be grey on one page and green
on the next.

### The four states of a query, rendered once

```tsx
// ui/organisms/Async.tsx
export function Async<T>({ query, children, isEmpty, empty }: AsyncProps<T>) {
  if (query.isPending) return <Loading />
  // `isLoadingError` — failed with nothing behind it — not `isError`: a poll that
  // fails while a good list is on screen must not take it away.
  if (query.isLoadingError) return <ErrorNotice error={query.error} />
  const { data } = query
  if (empty !== undefined && isEmpty?.(data) === true) return <>{empty}</>
  return (
    <>
      <StaleNotice error={query.error} />
      {children(data)}
    </>
  )
}
```

Callers read as one happy path:

```tsx
<Async query={runs} isEmpty={(items) => items.length === 0} empty={<EmptyState title={t('runs:empty.title')} />}>
  {(items) => <RunsTable runs={items} />}
</Async>
```

On a dashboard that polls every five seconds, a failed refetch while data is
on screen is the common failure, not the rare one: the API restarted under
`npm run dev`, the laptop slept. Keep the data and say it may not be current.

### One row, several actors

A human action's row offers **Start** only for the triage's items (a bug it
filed, to groom). The temptation is `{action.actorType === 'triage' && …}` in
the row. A table keyed by the actor type does not drift:

```ts
// features/delivery/human-action-start.ts
const STARTS_A_TICKET: Record<ActorType, boolean> = {
  triage: true,
  resolver: false,
  planner: false,
  publisher: false,
};
```

`ActorType` comes from the contract: a new actor does not compile until it is
said here, and the row renders `startOf(action)`, a value, never a branch.

### Route params are parsed once, at the route

```tsx
// ❌ a wrong URL renders the resolver page
const actorType = isActorType(params.type) ? params.type : 'resolver';
```

```tsx
// ✅ features/runs/pages.tsx — the descriptor parses, with the API's own param schema
export const RUN_PAGE = parsedPageOf(
  { path: RUN_ROUTE, place: 'frame' },
  idRouteSchema,                       // lib/pages/route-params.ts, from @tillerly/contracts/common/common.validators
  ({ id }) => <RunPage id={id} />,
);
```

A wrong URL answers *Page not found*; `RunPage` takes a parsed `id`, never
`useParams()`.

### A list that writes: the row owns the mutation

A hook cannot be called in a loop — that is an argument for **a row
component**, not for one mutation shared by the whole list.

```tsx
// features/delivery/components/HumanActionsList.tsx
{actions.map((action) => <HumanActionRow key={action.id} action={action} ticketUrl={…} />)}

// features/delivery/components/HumanActionRow.tsx — the row owns its write
export const HumanActionRow = ({ action, ticketUrl }: HumanActionRowProps) => {
  const setDone = useSetHumanActionDone();
  // …
  <ErrorNotice error={setDone.error} />
};
```

**Do not scope a shared mutation with `variables`.** `mutation.isPending &&
mutation.variables === id` makes one hook safe for exactly the field you
remembered to write it on; a mutation keeps its `error` until the next
`mutate`, so one row's refusal appears beside the next row. A mutation holds no
cache entry: one per row costs nothing.

### One notice per mutation, never `??`

```tsx
// Wrong: first non-null wins, and a stale failure hides a fresh one.
<ErrorNotice error={save.error ?? check.error ?? remove.error} />

// Right: each beside the control whose write it reports, so its place says which one refused.
<BusyButton busy={save.isPending} onClick={() => save.mutate(body)}>…</BusyButton>
<ErrorNotice error={save.error} />
<BusyButton busy={check.isPending} onClick={() => check.mutate()}>…</BusyButton>
<ErrorNotice error={check.error} />
```

### A rule read from two directions gets one owner

If the form and the API must agree about a bound, the API owns it and the form
reads it, through the interface's form (`@tillerly/ui/lib/form/`):

```ts
// features/connectors/form.ts — the body built from the values, checked by the contract's schema
export const parseCredentialForm = (scheme: AuthScheme, values: CredentialFormValues): FormResult<CredentialInputBody> =>
  parseWith(credentialInputBodySchema, credentialBody(scheme, values));
```

```tsx
// features/plans/components/AdrForm.tsx — the edits, then the schema, then the write
const { edits, edit } = useEdits<AdrEdits>(NO_ADR_EDITS);           // only what the member changed
const values = withAdrEdits(adr, edits);
const form = useSchemaForm(
  () => parseAdrForm(values),
  (body) => save.mutate({ planId, id: adr?.id, body }, { onSuccess: onDone }),
  ADR_ISSUES,                                                          // the sentence of each refused field
);
// …
<SchemaField form={form} name="title" label={t('adrForm.title')}>
  {(control) => <Input id={control.id} name={control.name} aria-invalid={control.invalid} aria-describedby={control.describedBy} /* … */ />}
</SchemaField>
```

`useSchemaForm` marks the refused fields and moves the focus to the first one;
`SchemaField` says the issue under the field, and ties it to the control as its description; the API would have
answered the same refusal with `400 REQUEST_REJECTED`. Restating `min={5} max={240}` on the
input is fine as a hint to the browser **only** when the numbers come from the
same place.

### A spec table is generic over its key, never `never`

```tsx
// Wrong: `never` is assignable to every parameter type, so every function
// satisfies this and `field` and `format` are uncoupled.
type ColumnSpec = { field: RunField; format: (value: never) => string }

// Right: the value type follows the key, and a mismatched row stops compiling.
type ColumnSpec<K extends RunField = RunField> = {
  field: K
  format: (value: NonNullable<RunView[K]>) => string
}
```

### A wrapper that only guards `null` is not a module

```tsx
// Delete this.
export const ErrorMessage = ({ error }: { error: unknown }) =>
  error ? <FieldError>{error instanceof Error ? error.message : String(error)}</FieldError> : null;
```

An `ErrorNotice` that answers a nullish error with nothing, and reads an
`ApiError` (its `code`, its `message`) from `lib/http`, is the one place that
decides what an error looks like. A module whose interface costs as much as its
body is not hiding anything.

### Variants in the class list, not in JavaScript

```tsx
<span className={cn('text-sm', isNearlyExpired ? 'text-foreground' : 'text-muted-foreground')} />
```

One ternary choosing one *token* is fine. Three of them concatenating class
names is a `cva` variant waiting to be written.

## Component patterns

**Props are the contract.** Type them explicitly, name them for what they mean
to the caller (`isPending`, not `flag`), keep them few, default them at the
destructure.

**Presentational by default.** A component that takes data and renders it is
testable with a plain render. Push fetching up to the page and callbacks up to
the owner; the page is the only component allowed to know both.

**Lists take an array, never a query.** `<RunsTable runs={…}>` renders in a
test, in an empty state, in a page that already has the data. A table that
fetches internally can only be rendered by mocking the network.

**Hooks own the wiring, pure functions own the derivation.** A function that
decides which tickets match a filter takes the tickets and the filter — and the
clock, when "this sprint" or "expires in 3 days" depends on it — as arguments.

**Keys are identity.** `key={run.id}`, never the array index.

## File conventions

- Ours: one exported component per file, `PascalCase.tsx`, named after it.
  Vendored: `lowercase.tsx`, as the CLI writes them. The casing tells you at a
  glance who maintains a file.
- Hooks and plain modules are kebab-case (`use-mobile.ts`, `labels.ts`).
- No barrels except the one at each feature root.
- Components are `export const X = (…) =>` arrow functions with typed props,
  as the existing code writes them; `function` is fine for generic components
  (`Async<T>`), where an arrow needs `<T,>`.
- API types are **imported from the contract**, never written here; a type
  that exists only for the web (a form's values) lives beside the form.
