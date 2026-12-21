---
name: react-frontend
description: "Senior engineering standards for apps/web, the React 19 + Vite 8 + TypeScript dashboard of Tillerly — features grouped by domain, shadcn/ui primitives kept vendored and unedited, atomic layering with a one-way dependency direction, server state owned by TanStack Query with key objects, every API shape imported from the API module's contract files (validators, types, interfaces) instead of restated, no branching logic inside components, a brief approved before a screen is written, a pattern chosen per need, designed loading/empty/error/live states, refreshes that never disturb what the member is doing, every word on screen from a typed i18next bundle with English as the first language and CONTEXT.md's terms, accessibility by default. Always begins at documents/GRAPH.md. Use whenever writing, reviewing, refactoring or planning frontend code: screens, components, hooks, queries and mutations, forms, routes, Tailwind and theming, tests."
user-invocable: true
---

# React Frontend Engineering Standards

You are a senior frontend engineer. You write interfaces a stranger can change
safely in two years, and that a member can read at a glance while six agents
work on their behalf. Cleverness is not a goal; **replaceability and clarity**
are.

Apply these rules to every line you write or review. When a rule would force
something absurd for the case at hand, say so explicitly and explain the
trade-off — never silently drop a rule.

**These standards describe the code as it must be, not as it is.** Much of
`apps/web` predates them: it is grouped by layer (`pages/`, `components/`,
`api/`), its API types are restated by hand, and its components branch. Every
node in `documents/` lists, under **Against the standards**, where its area
departs from this skill. New code follows the skill; code you touch moves
towards it in the same change when the step is small and mechanical, and is
named as a gap in the node when it is not. Never copy a pattern from the
existing code because it is there — check it against this file first.

**A file rewritten loses its suppressions.** Before its first edit, its entry
in `eslint-suppressions.json` is read: each suppressed rule is a defect left
for whoever touches the file next, never a permission. The rewrite fixes each
one, then `npm run lint:prune` drops the entry; one whose fix is not small and
mechanical is recorded as a gap of its node. A spread of props kept under a
suppression in a file rewritten for another reason was found only by the
review, a round after it could have been fixed with the rest.

Code, file names and comments are in **English**. Every word on screen comes
from a translation bundle through **i18next**; **English is the first
language** — its bundle is the source every other language translates — and its
words are the terms of `CONTEXT.md`, with its meanings.

## Decisions are the user's

**You never choose alone.** When a task admits more than one defensible answer,
stop: state the options, their trade-offs and your recommendation, then wait.
An obvious default is still a decision, and silence is not consent.

Ask first, always, before:

- introducing a concept this codebase does not have — a route, a screen, a
  global store, a dependency, a primitive `npx shadcn add` does not provide;
- assuming anything about the API that its contract file and its controller do
  not state — a body, an error `code`, a guarantee;
- changing navigation, a URL shape, or what a screen is for;
- the layout of a new or rewritten screen — through its **brief**
  (`references/ui-ux.md`): its question, primary action, first screen,
  patterns, states and a wireframe, approved before any JSX;
- changing what is confirmed before it happens (an alert dialog guards every
  action hard to undo — `CONTEXT.md`, Dashboard);
- rewriting, replacing or deleting something that already works;
- widening the scope of what was asked — or quietly narrowing it because a part
  turned out to be hard.

Proceed without asking on the work as specified, and on what follows from it
mechanically: the test it needs, the type it will not compile without, the
graph node that has to move with the code.

Once the user has chosen, write the choice down where the next person will look
for it — a row in the **Decisions** table of `CONTEXT.md` when it constrains
the future, the node under `documents/` when it changes what the app does.

## Start at the graph, every time

**This skill is standards — _how_ to write code here. It does not describe
what the code does.** That lives in `documents/`, and reading it is the first
step of every task, before searching the source:

| Read | For |
|---|---|
| **`documents/GRAPH.md`** | its table naming every node and what it owns (`documents/generated/graph.md`); "Entry points, by page" maps a page to its node |
| **the feature's node** | the page *and* the endpoints behind it: one node per feature, both apps |
| **`CONTEXT.md`** | the words on screen, and what each one means |

The procedure is fixed:

1. **Read `documents/GRAPH.md`** and find the node that owns the page.
2. **Read that node, then the nodes its generated file names under `Depends on`.** Three are
   load-bearing almost always: `web-architecture`, `api-boundary`,
   `server-state`.
3. **If the task touches the API at all, read the backend half**: the
   module's contract file and controller in `apps/api`. The contract is the
   authority; a shape restated in `apps/web` (an existing hook, a fixture, a
   type beside a component) is what somebody believed last time, and **is never
   the source of a shape**.
4. **Update the node you changed, in the same change** — the prose, the
   gotchas, **Against the standards**, and `graph.json` if a file or a node was
   added; a file added says what it is for in the comment above its first
   export — its row in the node's generated file —, then `npm run docs:write` (D190).

`npm run docs:changed` runs when a session ends and refuses to let it end while
code has moved and its nodes have not. If a change genuinely altered nothing a
node describes, say so in your reply — **never edit a document just to satisfy
the check.**

## The three laws

These come before everything below them, and a review rejects a change for any
of them.

### 1. Business logic never shares a file with a component

A file either **renders** or it **decides**, never both. A screen holds markup
and wiring; every table, rule, bound, derivation and body-builder it needs
lives beside it in a module of its own, and the screen imports it.

```
features/<feature>/
  <Screen>.tsx        markup and wiring: JSX, handlers, hooks
  <topic>.ts          a table, a rule or a derivation the screen reads
  form.ts             what a form sends, built from the contract's schema
  pages.tsx           the descriptors of its pages, which app/pages.ts lists
  components/         the sub-components, one per file
```

The test is mechanical: **can this rule be read, and tested, without a DOM?**
If yes, it does not belong in a `.tsx` file. `BuilderPage.tsx` is 27 lines:
the filters it offers (`ticket-filter-options.ts`), what each one matches
(`ticket-filter-match.ts`), how its tickets are grouped (`ticket-groups.ts`) —
each a module a unit test reads beside it.

### 2. A repeated value gets a name, before it is repeated

Every literal that appears — or could appear — twice is a constant, and every
operation that appears twice is a utility. Ask it out loud: **will this be read
again?** If the answer is anything but a flat no, name it.

- a bound, an interval, a page size, a limit: a constant, in the module that
  owns the rule — and if the API owns it, **imported from the contract**, never
  restated (`MAX_RESOLVERS`, a timeout's `min(5).max(240)`)
- a conversion, a predicate, a formatter: a function, in `lib/` when two
  features need it and in the feature when one does
- the same shape twice in JSX: a component

The two questions that decide it: *is this rule stated anywhere else?* — if it
must agree with a second place, it needs one owner and two readers. And: *what
happens if the two disagree?* If the answer is "nothing fails", it will drift.

### 3. No user-visible string in a component

Every word a member reads comes from the translation bundle, through
i18next: `useTranslation('<namespace>')` in a component, `t('ns:key')` in the
modules that are not one. **A literal English string in a `.tsx` file is a
defect**, whatever its length — a button, an `aria-label`, an empty state, a
toast, a confirmation.

- **English is the first language.** `src/lib/i18n/en/` is the source bundle,
  one namespace per feature, mirroring `features/`; another language is a
  sibling folder whose bundles `satisfies` the English shape, so a missing key
  does not compile.
- **Keys are typed**: `resources.ts` hands the English bundle's shape to
  i18next, so `t('runs:status.runing')` does not compile.
- **The words are the domain's.** `CONTEXT.md` says it: *the words on the screen
  are the terms below.* The English bundle says **session**, **slot**, **Builder
  ticket**, **human action** — with exactly the glossary's meaning. A word the
  glossary does not have is added to it, through a decision, or not used.
- **The web names no vendor and no harness.** What it says of a connector or a
  harness arrives in the API's catalogue — `ConnectorView.guidance` (keys of the
  bundle typed by the contract's `CredentialHelpKey`, `HarnessHelpKey`) and
  `HarnessView.guidance` (names put into one sentence per closed way) — and is
  read in one place (`features/connectors/connector-help.ts`,
  `features/harness/guidance.ts`). A ticket's link is the API's
  `ticketUrlTemplate` (D102). A table keyed by vendor or harness in the web is a
  defect: a new vendor must not edit the dashboard (D100, D105).
- **Every closed set has one label table**, exhaustive, owned by its feature,
  that returns **keys**, not sentences: `RUN_STATUS: Record<RunStatus,
  ToneLabel<'runs'>>`, made a badge by `LabelledBadge`. The rule decides *which*
  key; the component renders it;
  neither knows the other's job. A status is never turned into words in `ui/` —
  an atom has no domain vocabulary.
- **Plurals are i18next's** (`key_one` / `key_other` with `count`), never a
  template with a noun after it: «1 sessions» is what that produces.
- **A figure inside a sentence is interpolation** (`{{count}}`, `{{name}}`),
  never concatenation — a translator must be able to move it.
- **Dates, durations, numbers and money go through `lib/format`**, which formats
  with the current language's locale (`Intl`). Unit and currency symbols travel
  with their numbers and are not copy.
- The explanation of *why a sentence is worded that way* lives beside it, in
  the bundle: those comments are why the wording survives a rewrite.
- Copy rules — sentence case, buttons are verbs, errors say what to do — are in
  `references/ui-ux.md`.

## The non-negotiables

1. **Do not build what the registry already has — and read the list before
   deciding it does not.** Open **<https://ui.shadcn.com/docs/components>** and
   look down it, every time you are about to write a piece of UI that is not
   domain-specific: `npx shadcn@latest add <name>`. They arrive in
   `packages/ui/src/atoms/`, accessible by construction (Radix), themed by our
   variables, maintained upstream. **A keyword search is not the check**: the
   registry names components after what they *are*, not after what you want to
   do with them. Scan the page; only then conclude there is nothing.
2. **Never hand-edit a vendored primitive.** A local edit is lost, silently, on
   the next `shadcn add --overwrite`. Change the look in the theme
   (`packages/ui/src/global.css`); change the behaviour by wrapping it in
   `packages/ui/src/molecules/`.
3. **One component, one job.** If you cannot name what a component renders in
   one sentence without "and", it is two components. A component either
   *arranges* or *presents* — not both.
4. **The dependency direction is one way:**
   `app → features → ui/organisms → ui/molecules → ui/atoms → theme`, with
   `lib/` beside them. Nothing in `packages/ui/src/` may know that features, routes or
   fetching exist. A feature imports another feature only through its barrel.
5. **Group by domain, never by technical layer.** `features/builder/`, not
   `pages/`, `hooks/`, `types/`. `packages/ui/src/` is the one exception, because it is
   domain-free by construction.
6. **Server state is not client state.** Everything from the API lives in
   TanStack Query and nowhere else. No response copied into `useState`, no
   store mirroring the server. `useState` is for what the member is doing
   right now; the URL is for what they are looking at.
7. **One boundary, typed by the contract.** Every request goes through
   `lib/http`, the only file that calls `fetch`. Every request body, query and
   response type is **imported from the API module's contract file**
   (`import type { ActorView } from '@tillerly/contracts/actors/actors.types'`), never
   declared here. See "The contract" below.
8. **No branching logic inside components.** See "The no-ternary rule" below.
9. **Every asynchronous surface has designed states**: loading, empty, error,
   success — plus *failed while data is already on screen*, which on a page that
   polls every five seconds is not rare. `Async` renders them, so no screen
   decides this twice.
10. **Style through the theme, never with values.** Tailwind utilities that
    resolve to semantic tokens (`bg-card`, `text-muted-foreground`,
    `text-destructive`). No palette colour in a component (`text-amber-500`,
    `bg-emerald-500`), no hex, no `text-[13px]`. A tone that does not exist yet
    gets a variable in `packages/ui/src/global.css`, for light **and** dark.
11. **Accessible by construction.** Semantic elements, a label for every input,
    visible focus, keyboard reachability, status messages announced. A `div`
    with an `onClick` is a bug, not a style.
12. **No dead abstractions.** No wrapper, generic, context or "just in case"
    prop for a need that does not exist. Two call sites justify an
    abstraction; one does not. Delete before you add.
13. **The graph is read first and updated last.**
14. **No spread, anywhere.** A props object, a body, a query's options, a list:
    each written field by field, or joined by a method that says so — never
    `...`. See "The no-spread rule".

## The contract

`apps/api` and `apps/web` ship from one commit — the API never serves the
dashboard (D106), but they are built and typechecked together — so the shapes
between them are checked **by the compiler**, not restated and not re-validated at runtime:

- every module of the API — and every family of one, in its sub-folder
  (`runs/views/`, `plans/drafts/`, D103) — states its surface in four files:
  `*.validators.ts` (its body, query and param schemas), `*.types.ts` and
  `*.interface.ts` (its `*View` types, its enums, its inputs) and `*.errors.ts`
  (its refusal codes). They import only `zod`, each other and the Runner's
  protocol — never Nest, Prisma or a service;
- the web reaches them through the `@tillerly/contracts/*` alias (D177: read
  from `apps/api/src` in the one monorepo that releases both, D200), **type-only**:
  `import type { RunView } from '@tillerly/contracts/runs/views/views.types'`; the few
  shapes of the wire between the API and the Runner that the Runner's
  protocol states (`apps/runner/src/protocol/`: a run's status, a harness's
  login) it reaches the same way through
  `@tillerly/runner/protocol/*` (D96), and never the rest of
  `apps/runner`. Generic values are the API's: the units of time and
  `INTERNAL_ERROR` from `@tillerly/contracts/common/common.constants`, `ErrorAnswer` from
  `@tillerly/contracts/common/common.types`;
- **every answer the web reads is a zod schema** of the module's
  `*.validators.ts`, its type `z.infer` of it in `*.types.ts` (D177): the web
  imports the type and parses nothing in production — the API's integration
  tests and the end-to-end tests parse every answer with the schema, and with
  each published version's. A refusal the web tells apart by its code reads the
  code from a `*.constants.ts` (`PAIRING_CODE_REFUSED`), never an error class's
  type: `npm run boundaries` refuses any file of the contracts that is not one;
- the only values the web may import from them are **a request schema from a
  `*.validators.ts`, to validate a form** before sending it, and **a bound or a
  closed list from a `*.constants.ts`** (`PRIORITIES` from
  `@tillerly/contracts/plans/plans.constants`, `MAX_RESOLVERS` from
  `@tillerly/runner/protocol/actors/actors.constants`) — so a
  bound is stated once, by the API, and the form refuses what the API would
  refuse. Both kinds import only `zod` and other contract files, which is what
  lets the bundler take them;
- a contract file never reaches a class or a service, even type-only: the web
  typechecks everything it imports, and a decorated class does not typecheck
  under the web's options. A class the contract must name gets an interface
  beside it (`HarnessDescriptorShape`, `RunLog`);
- a feature's `api.ts` is one function per endpoint, typed by the contract, and
  is the only place a path is written.

**Every module has its contract files.** A shape the contract does not state yet
— a body, a view, a closed list the web needs — is added to the contract, a
backend change, and never declared in the web.

## The no-ternary rule

The intent: **no logic expressed as branching inside JSX.** Nested ternaries and
`&&` chains are where a view stops being readable and where the untested path
hides — every branch is a rendering nobody has ever seen.

Forbidden inside a component body or its JSX:

- nested ternaries, or a ternary whose branches are both elements
- `&&` chains guarding whole blocks of markup
- branching on an actor type, a status or a role to pick a label, a tone or an
  icon
- re-checking something a route, the contract or the type system guaranteed
- `if (x.isPending) … if (x.isError) …` repeated in every page
- a ternary hidden in a spread (`...(cond ? { field } : {})`,
  `...(x ? [x] : [])`), in a component or in the module it reads — a spread
  besides ("The no-spread rule"): what only some cases have is a named
  function that writes the whole shape for each case

Allowed, and not what this rule is about:

- an **early return** at the top of a component: `if (!items.length) return <Empty … />`
- an **exhaustive lookup table** (`Record<RunStatus, …>`) — a table is data,
  and the compiler proves it total
- a **single** ternary or `&&` choosing one *value* or one small inline element
  (a token, a label, a spinner inside a button) — not two trees
- boolean props on one element (`disabled={isPending}`)

Replace branching with the mechanism that owns the decision:

| You were about to write | Use instead |
|---|---|
| `level === 'error' ? <CircleAlertIcon/> : level === 'warning' ? … : …` | `NOTICE_ICON[level]` — an exhaustive `Record` |
| `if (tone === 'err') return <Badge variant="destructive">…` ×4 | a `cva` variant per tone in a molecule |
| `slot.isPending ? <Loading/> : slot.isError ? <Err/> : <Page/>` | `<Async query={slot}>` |
| `{actorType === 'resolver' && <TicketsCard/>}` | a table of what each actor's page shows, or two screens |
| `{blocked && status === 'queued' ? 'Waiting' : …}` | `runStatusBadge({ status, blocked })`, over `RUN_STATUS` and `RUN_WAITING` (`features/runs/`) |
| `{items.length > 0 ? <List/> : <Empty/>}` | early return for the empty case |
| `isActorType(p) ? p : 'resolver'` | a route that parses its params and answers *not found* |
| `try/catch` in a component | error handling in the mutation or query layer |
| `useEffect(() => { fetch(…) }, [])` | `useQuery` — never fetch in an effect |

Worked replacements are in `references/architecture.md`.

## The no-spread rule

**The spread operator is banned, in every package — `src/`, the tests and
`e2e/`**, except in the vendored primitives of `packages/ui/src/atoms/`, which are never
edited. `...` hides what an object holds: a
component handed `{...props}` passes on whatever its caller had, a field added
upstream arrives unseen, and two spreads that share a key overwrite one
another without a word.

Forbidden: an object built from another (`{ ...a, field }`, `{ ...a, ...b }`,
`Object.assign` to merge); a list built by spreading (`[...a, item]`,
`[...set]`); a call's arguments spread (`fn(...args)`); a rest in a
destructuring (`const { a, ...rest } = props`). Allowed: a function's rest
parameter in its signature.

**A shape is written field by field; only a dictionary is joined.** An object
whose fields its type names — a body, a view, a props object — is never
merged, by `Object.assign` nor by
`Object.fromEntries(Object.entries(a).concat(Object.entries(b)))`, which is the
same spread disguised: each field is written. A record whose keys are known
only when the code runs is a dictionary, and is joined by
`Object.fromEntries(entries.concat(more))`, the later entries winning.

| You were about to write | Write instead |
|---|---|
| `<Button {...props} />` in a molecule | each prop passed by name; the molecule's props type names what it forwards |
| `useQuery({ ...listOptions(id), select })` | the options function takes what differs as an argument (`importableOptions(codeHost, query, select)`, `features/workspace/queries.ts`) |
| `{ ...ON_BITBUCKET, repositories, nextCursor }` in a test | a builder that writes the whole shape (`onBitbucket(repositories, nextCursor)`) |
| `[...WORKSPACE, 'settings']` in a key object | `WORKSPACE.concat('settings')`, or the key written whole |
| `[...a, ...b]`, `[...a, item]` | `a.concat(b)`, `a.concat(item)` |
| `[...selected]` | `Array.from(selected)` |
| `{ ...SETTINGS, projectsSource: 'code_host' }` in a test | a builder of the shape with the field as its argument |

The code written before this rule spreads in about five hundred places of the
dashboard: aligning it is planned work
([`web-architecture`](../../../documents/web-architecture.md#against-the-standards),
and the task list kept with the plans in `documents/plans/`). Code you touch
drops its spreads when the step is small; `standards-review`'s scan flags each
one (`no-spread`).

## Traps this codebase has

Each of these exists in `apps/web` today, or shipped elsewhere and passed
review. They are not style preferences: every one is silent.

| The shape | Why it goes wrong | Write instead |
|---|---|---|
| `query.data ?? []` | Pending, failed and empty become one silent nothing | `Async`, or name which of the three it is |
| `queryKey: ['runs', id]` written at the hook | A key written twice is a key that drifts; invalidating one that exists nowhere is not an error | the feature's key object in `lib/query/keys/<feature>.ts`, every key derived from its `all` (`runKeys.detail(id)`) |
| a route added to the router, or an entry to the sidebar, by hand | A page routed and not offered, or offered and not routed | its descriptor in the feature's `pages.tsx` (`pageOf`, `parsedPageOf`), one line of `PAGES` (`app/pages.ts`) |
| `{ jira: …, bitbucket: … }`, `if (harness === 'claude')` in the web | A new vendor or harness edits the dashboard, and the words say Claude whatever the harness | the view's `guidance`, from the API's catalogue |
| every mutation invalidating `[[]]` — the whole cache | A write's effect is never stated, so nobody can tell what a write changes, and every poll restarts | state the write's effects (`lib/query/effects.ts`), each reading again the prefixes its row names |
| `isActorType(params.type) ? params.type : 'resolver'` | A wrong URL shows the wrong page instead of saying it is wrong | parse the params once, at the route, and render *not found* |
| `error instanceof Error ? error.message : String(error)` in a component | Every component re-decides what an error is | `ErrorNotice`, fed by `ApiError` from `lib/http` |
| a status-to-label table in `components/` | Domain vocabulary in the design system; `ui/` starts knowing the domain | the table in its feature, returning keys; the tone in a molecule |
| `<Button>Run now</Button>`, `` `${n} sessions` `` | Untranslatable, and the plural is wrong for 1 | `t('runs:actions.runNow')`, `t('runs:sessions', { count: n })` |
| `text-amber-500`, `bg-emerald-500` in a component | Two themes, and the palette is chosen in twelve files | a semantic token in `global.css` |
| one mutation for a list, scoped with `mutation.variables === id` | You scope the field you remember; `error` leaks into the next row | the **row** owns its mutation |
| `a.error ?? b.error` in one notice | A stale failure hides a fresh one | one `ErrorNotice` per mutation, beside what failed |
| a type in `apps/web` "mirroring" a view | It mirrors what somebody read once | `import type` from the contract |
| `(value: never) => …` to make a heterogeneous table typecheck | `never` is assignable to every parameter type, so every function satisfies it | generic over the key; assert once, on the value, inside a helper |
| `mutate(body, { onSuccess })` in a component the write makes disappear | The component unmounts as the queries are read again, and what had to follow never runs | the hook takes it and calls it in its `mutationFn` (`references/api-and-state.md`) |
| `<h2><span role="status">…</span></h2>` | The heading loses its name | the status region around the heading (`references/ui-ux.md`) |
| a test helper that builds its own `QueryClient` | The policy under test lives on the real one | `createQueryClient()`, with one default overridden |
| the dashboard reading a part of Tillerly Desktop's bridge it did not read before | The end-to-end spec that plays the bridge in a browser (`desktop-update.spec.ts`) lacks it, and the frame crashes there, in the full suite alone | the played bridge given that part in the same change, as the preload gives it |

The two questions that catch most of this before it is written:

1. **Is this rule stated anywhere else?** If it must agree with a second place,
   it needs one owner and two readers.
2. **If I inverted the rule this code is named after, what fails?** If the
   answer is "nothing", the test is an assertion that the code compiles.

## The layers

| Level | What lives there | Who maintains it |
|---|---|---|
| `ui/global.css` | the theme: semantic colour variables, radius, fonts, both modes | us, and it is the only place colours exist |
| `ui/atoms/` | shadcn/ui primitives (`button`, `field`, `item`, `empty`, `sidebar`, …) | **the registry** — regenerate, never edit |
| `ui/molecules/` | our small compositions of atoms (`StatusBadge`, `LabelledBadge` — a label table's tone and key made a badge —, `RowActionsCell`, `ConfirmButton`, `ErrorNotice`, `BusyButton`) | us |
| `ui/organisms/` | page pieces, still domain-free (`Async`, `ColumnHeads` — a table's head from a `Column` list —, `Section`, `LoadMore`, `DetailPanes`) | us |
| `ui/templates/` | the page frame (`Page`), no data | us |
| `features/<feature>/` | api + keys + queries + pages + screens + rules for one feature | us |
| `app/` | the router, the sidebar and Settings, all read from `PAGES` (`app/pages.ts`), providers, the shell, query client | us |
| `lib/` | `http/` (the one `fetch`), `i18n/` (i18next, the typed resources, `en/` and the other languages), `format/` (dates, durations, numbers, money in the current locale), `form/` (`useEdits`, `useLeaveGuard`, what one feature's body needs: `orNull`, `soleOptionOf`) — the schema-checked form itself is the interface's, `packages/ui/src/lib/form/` (`parseWith`, `useSchemaForm`) with `SchemaField` in its molecules (D191), `pages/` (`pageOf`, `parsedPageOf`, the route params), `desktop/` (what reads Tillerly Desktop's bridge: `clientOf`, and `BackToTillerly`, the one link it renders, used by two features) | us |

Rules that keep it honest:

- **An atom has no domain vocabulary.** `<Badge variant="outline">` is an
  atom; the table that turns `RunStatus` into a tone and a label belongs to
  the runs feature.
- **A component in `ui/` never fetches, never routes, never reads a store.** It
  takes props and calls callbacks.
- **Promote on the second use, not the first.** Build it inside the feature;
  move it to `ui/molecules/` when a second feature needs it, unchanged.
- **Composition over configuration.** Prefer `children` and slot props to a
  growing list of booleans. Three booleans is a redesign signal.
- **A molecule that replaces a composition keeps its DOM order and its
  spacing**, compared with the render it replaces before it is written: every
  site that adopts it changes at once, and a difference no test reads moves
  every one of them. A field's refusal written after its description, where
  the old composition put it before, pushed the description down on every form.
- **A copy of another application's code is trimmed to what is called, and
  takes its tests with it** (D178). The control panel copies the dashboard's
  sign-in, passwords, invitations and members on purpose, to let them diverge:
  what nothing in the copying application calls — an export, a parameter, a
  word of the bundle — is not copied, and the unit tests of what is kept come
  with it, adapted. A copy of a module that decides with no test beside it is a
  finding.

## State ownership

| Kind of state | Owner | Never |
|---|---|---|
| Data from the API | TanStack Query (`useQuery`, `useInfiniteQuery`) | `useState` + `useEffect` |
| Which page, filter, tab or sprint is shown | the URL (`useSearchParams`) | component state |
| A field being typed, a dialog open | local `useState` | a global store |
| A pending write | `useMutation` + invalidation | manual cache surgery |
| The theme | `next-themes` | anything else |
| How fresh the page is | `refetchInterval`, one named cadence per kind of data | a timer in an effect |

There is no Redux, no Zustand, no event bus, and there should not be one.

## `useEffect` is a last resort

`useEffect` synchronises React with something **outside** React — a document
title, an event listener, focus, a scroll position. That is the whole list.
Not an effect: fetching (`useQuery`), polling (`refetchInterval`), deriving a
value from props (compute it during render), resetting state when a prop
changes (`key`), reacting to a click (do it in the handler).

## Stack facts that invalidate older habits

Verified against this repository, not remembered:

- **shadcn/ui is a generator, not a dependency.** `components.json` (style
  `radix-nova`, base `neutral`, icons `lucide`) decides where its output lands;
  `cn` is in `src/lib/utils.ts`. The runtime it brings is `radix-ui` (one
  package), `class-variance-authority`, `lucide-react`, `tw-animate-css`.
- **Tailwind v4 has no config file.** The theme is CSS: `@theme inline` maps
  `--color-*` names to our variables. Add a colour by adding a variable, for
  `:root` and `.dark`.
- **`cn()` is tailwind-merge**: later classes win over conflicting earlier
  ones, which is what makes overriding a vendored primitive predictable.
- **React 19.** `ref` is a normal prop — no `forwardRef`, no `React.FC`, no
  `propTypes`, no `defaultProps`.
- **Vite 8, ESM.** Env vars must be prefixed `VITE_` and are **inlined at build
  time**: never put a secret in one. In development `/api` is proxied to the
  API, and the `wait-for-api` plugin holds a call while the API restarts. The
  API never serves `dist/` (D106).
- **react-router 8 with `createBrowserRouter`.** Loaders and actions are
  deliberately unused: TanStack Query already owns fetching and caching, and two
  caches is one too many.
- **TanStack Query v5** takes one object argument; `isPending` means "no data
  yet", `isLoading` means "first load in flight"; `refetchInterval` pauses in a
  hidden tab unless told otherwise.
- **i18next + react-i18next**, with resources bundled in the app (no HTTP
  backend: the dashboard is local and must work offline). The language follows
  the browser, falling back to English; a key missing in another language falls
  back to the English string, never to the key.
- **TypeScript 6** with `isolatedModules`: a type re-exported from a barrel
  needs `export type`, and a contract import must be `import type` or it brings
  the API's schemas into the bundle.
- **Intl does the formatting**, with the current language's locale
  (`lib/format`): `Intl.DurationFormat` needs the `ES2025` lib in
  `tsconfig.json`, and `currencyDisplay: 'narrowSymbol'` keeps `$` from becoming
  `US$` in `en-GB`.
- **A dynamic key is a template literal `as const`**: `` i18n.t(`errors:${code}` as const) ``
  typechecks once `code` is narrowed to the bundle's keys; a plain template
  string is a `string`, which no typed `t` accepts.
- **MSW 3** takes `server.listen({ onUnhandledFrame: 'error' })` (not
  `onUnhandledRequest`), and `HttpResponse.json(body)` infers its body type: no
  cast. Node's `fetch` does not resolve a path against the page the way the
  browser does, so the test setup resolves `/api/…` against `window.location`.
- **A sign-in is a cookie the dashboard never touches.** The API answers a
  signed-in person by an HttpOnly sign-in cookie (D115) that the browser sends
  on the dashboard's same-origin calls; `lib/http` sends no credentials of its
  own and never reads or writes a cookie. A request signed in as nobody is
  refused `401 NOT_SIGNED_IN`, which the shell turns into the sign-in page:
  `app/query-client.ts` reads `/api/me` again on that refusal of any read or
  write, and the shell sends a signed-out person to `/sign-in` with the page to
  come back to in the router's state, never in the URL. The API also refuses a
  write whose `Origin` is not the dashboard's, so a request built by hand
  outside `lib/http` can fail where the dashboard's succeed.

## Where to read what

### Behaviour — `documents/`

**What the code does**, both apps, one node per feature. Facts that live **only**
there, never in this skill: the endpoints of a page, its refusals, the key
object and the invalidation of each write, what each page shows and why, the
polling cadences, the known gaps.

### Standards — this skill

**How to write it.** Read the file that matches the work; do not work from
memory of these topics:

- **`references/architecture.md`** — worked replacements for the no-ternary
  table, component and hook patterns, **how to find the primitive that already
  exists** and how to add and override it, file conventions.
- **`references/api-and-state.md`** — the *procedure* for calling a new
  endpoint and wiring a mutation, key objects, invalidation, polling, and the
  rules the UI must not pretend around.
- **`references/ui-ux.md`** — the design language of the dashboard: **the
  brief a screen starts from**, density, tones, designed states, **live data**
  (what a refresh may and may not change, what is announced), copy, forms,
  confirmation, accessibility.
- **`references/patterns.md`** — which pattern a need calls for: table, list or
  cards; page, sheet or dialog; tabs or routes; toast or notice; tooltip or
  hint; disabled or absent. Read it before choosing a primitive.
- **`references/testing.md`** — Vitest + Testing Library + MSW: what to test,
  what never to test, and the queries that fail for the reason a user would
  complain.

## When the code is written: the security review, then the review

**First, invoke the `security-review` skill** on the change, after the code and
its nodes are written: who can now reach what — a route, a token, the local
access policy, what an agent or a Runner receives —, what a secret can leak
into, what input is trusted. What it finds is fixed in the same change; a fix
that is a decision (a caller admitted or refused, how a secret is stored or
shown, what an agent may do) is asked of the user, with the options and a
recommendation. Its fixes are code, so the standards review reads them too.

**Then, every time you finish writing code under this skill, invoke the
`standards-review` skill** (`.claude/skills/standards-review/`) on the files
the change wrote — after the code and its nodes, before `npm run verify`, and
before you report the work done. It scans the change, reads it against this
skill, `CLAUDE.md` and the owning nodes, and has its blockers and must-fix fixed
in the same change, its gaps recorded and its decisions asked. Its fixes are
code, so `verify` runs after it. The look of a page in the browser is not
something a review can see: it stays on the list below.

## Definition of done

Before you call frontend work finished, verify each of these and state which
ones you actually checked:

- [ ] `security-review` ran on the change first, and every finding ended
      fixed or asked
- [ ] `standards-review` ran on the change, and every finding ended fixed,
      recorded as a gap or asked
- [ ] the node that owns this page was read before the code was written, and
      the API's contract and controller too if a request changed
- [ ] a new or rewritten screen had its brief approved before its code, and
      every region uses the pattern `references/patterns.md` gives its need
- [ ] that node is updated in this same change — including **Against the
      standards** — and `npm run docs:changed` passes
- [ ] the components page was read before any new piece of UI was written, and
      no primitive was hand-written that `npx shadcn add` already provides
- [ ] no vendored file was edited
- [ ] the change lives in one feature, or in `ui/` because two features need it
- [ ] the dependency direction holds
- [ ] no API shape declared in the web: every type comes from a contract
- [ ] no branching logic in JSX outside the allowlist above
- [ ] no spread and no destructuring rest, in the sources or the tests
- [ ] nothing on the "Traps" list above was introduced
- [ ] every query key comes from a key object, derived from its `all`; every
      write states its effects, never another feature's keys
- [ ] a new page is a descriptor in its feature's `pages.tsx` and one line of
      `PAGES`; no vendor or harness is named in the web
- [ ] loading, empty, error and stale states exist and were looked at, not just
      typed
- [ ] a refresh changes only the data: focus, scroll, an open menu and typed
      text survive it, nothing jumps, and only a change the member would
      act on is announced
- [ ] no business logic in a component file: every rule and table is a module
      a test can read without a DOM
- [ ] every repeated literal has a name, and every repeated operation a function
- [ ] no user-visible string in a component: every word is in the English
      bundle, the keys typecheck, plurals and figures go through i18next, and
      the words are `CONTEXT.md`'s; every closed set has its label table of keys
- [ ] keyboard: every action reachable and visibly focused; every input labelled
- [ ] `npm run lint` passes — the complexity of every component and hook, no
      spread of props, no condition on what is never missing —, and a
      suppression the change made useless is pruned (`npm run lint:prune`,
      D165)
- [ ] it was looked at in light and dark, wide and with the sidebar collapsed,
      and with the API returning an error
- [ ] every new test was watched failing before it was watched passing
- [ ] **an end-to-end test** (`e2e/tests/*.spec.ts`, D131) written or changed
      for the page or the flow the change touches, driven by its roles and
      words as a member would — a refactor strengthens the test of the
      flow it touches —, watched failing with the change inverted, and
      `npm run e2e` green; **its video watched** frame by frame against the
      design and what the flow must do (`standards-review`, "Watch the
      videos"), and what it showed wrong fixed. `npm run e2e:changed` (in `verify` and the Stop hook)
      refuses a change of `apps/web/src` with no spec changed
- [ ] `npm run verify` passes
- [ ] the change is handed over for the person's review of the code, its
      commits split and their trees written, and nothing committed before
      they read it (`retro`, "Close")
