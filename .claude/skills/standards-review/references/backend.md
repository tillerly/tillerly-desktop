# Backend checklist — `apps/api`, `apps/runner`, the protocol

Each check is a question about the change, the home of its rule in
[`nestjs-backend`](../../nestjs-backend/SKILL.md), and the shapes that are
**allowed** and must not be reported. The scan's rule id is given where it
points at candidates; where none is given, only reading finds it.

## Placement and shape

- **One module, one concept, at the root of `src/`.** Does every new file live in
  the domain whose concept it is — not under another module, not in a folder by
  layer (`services/`, `guards/`)? A family of a module is a sub-folder with its
  own contract (D103). *Home: "Module shape".*
- **One kind per file** (`be-declaration-kind`, `be-schema-kind`). No
  `interface`, `type` or zod schema declared in a service, controller,
  repository, mapper or util. An inline object type in a parameter list that has
  a name in your head is one too. *Allowed:* a `*.d.ts`; a test's local types.
- **A helper is an `@Injectable()` `<Name>Utils` class** in `utils/`, received
  through the constructor, with a unit test that builds it with `new`
  (`be-util-shape`). *Allowed:* the assertion primitives of `common/assert.ts`
  (`raise`, `assertFound`, `assertNoRefusal`, `assertAffected`, `assertAffectedOr`,
  `assertFoundOr`), which are plain functions on purpose.
- **The file suffix names the kind**: `.port.ts`, `.adapter.ts`, `.client.ts`,
  `.plugin.ts`, `.strategy.ts`, `-queries.service.ts`, `prisma/prisma-*.queries.ts`,
  `actors/definitions/<actor>.actor.ts`. *Home: the table under "One kind per file".*
- **The contract imports only contract.** `*.validators.ts`, `*.types.ts`,
  `*.interface.ts`, `*.errors.ts`, `*.constants.ts` reach no Nest, Prisma,
  service or util, even type-only: the dashboard typechecks what they import.

## Services decide; nothing else does

- **No branching on identity, type, role, status or state in a service,
  repository or mapper** (`be-branch`). *Allowed, do not
  report:* one guard line at the top through `common/assert`; a guard that leaves — an
  early return before the work, when a value it needs is missing or a condition leaves
  nothing to do, with no `else`
  and nothing in it but the return (D208); a rule table whose
  refusal is asserted with `assertNoRefusal` (the shape of `common/local-access.ts`);
  an exhaustive `Record<Closed, …>`; a `switch` mapping one value to one value with
  a `never` check; branching inside an **edge adapter** (a client, the harness
  adapter, the event parser, a retry, a timeout, a cache hit). *Report:* an `if`
  disguised as a list — a loop, a `forEach` or an `.at(0)` over `listOf`, `itemsWhen`
  or a literal of one item, a variable holding one included, which ESLint
  (`NO_LIST_AS_IF`) does not see. *Home: "The no-`if` rule".*
- **No spread, no destructuring rest** (`no-spread`), in the sources and the
  tests: `{ ...a, b }`, `[...a, b]`, `fn(...args)`, `const { a, ...rest } = row`,
  and `Object.assign` used to merge. Every field is written by the method that
  owns the shape. *Allowed, do not report:* a function's rest parameter in its
  signature. A spread on a line the change did not write is a gap (the
  alignment is planned), not a finding. *Home: "The no-spread rule".*
- **Does the new service decide something?** If every method forwards to a
  repository, the controller injects the repository token instead. *Home:
  "A service earns its place by deciding something".*
- **The controller and the MCP tool are edges**: they parse with the module's
  validators (`ZodValidationPipe`), call one service method, and return what it
  returned. No rule, no Prisma, no shaping.
- **A derived value is asked for, never repeated**: a default stated once, in
  the module that owns the row; a derivation in a util that every reader asks.

## Data: invariants, mappers, migrations

- **Which statements can reach the state the change protects?** List them. A
  read, then a decision, then a write is a race with many writers (the queue,
  the loops, the agents through MCP, the dashboard): the rule belongs to PostgreSQL —
  a unique or partial unique index, a `CHECK`, a conditional `updateMany` with
  `assertAffected`. Every statement that can reach the state carries it. *Home:
  "Ask which statements can reach the state", "Re-claiming is a claim too".*
- **One module writes one table.** Does the change write a table another module
  owns? It asks that module's exported service instead.
- **No Prisma outside `prisma/` and the mapper's `select`** (`be-prisma-outside`).
  No `PrismaService` in a service or controller; no generated model, payload or
  enum crossing out of the repository.
- **Another module's repository or `prisma/` is not imported**
  (`be-cross-module`). *Allowed:* what a node records — the domain events'
  writer (`PrismaDomainEventWriter`) used inside a module's transaction
  (`documents/domain-events.md`).
- **Every row leaves through the mapper**: the mapper owns the `select` (a
  secret is never in it by accident), converts once (ISO dates, zod enums, a JSON
  column parsed by its one reader), decides nothing, and has a unit test row in →
  contract out.
- **A migration**: new, never a committed one edited (`migration-edited`); a
  table or a column dropped or retyped, or an enum redefined, read line by line
  — no row lost, every hand-written rule of its table written again
  (`migration-drops-data`); a column dropped, renamed or rewritten on a database
  holding the person's data is an **Ask**. `npm run db:migrate` was run
  against a copy. *Home:
  `references/database.md`.*

## Input, output, errors, typing

- **Every input is parsed by a zod schema at the edge**: body, query, param, an
  MCP tool's arguments, a vendor's payload, a line of a harness's output, a JSON
  column, a file read. A hand-written guard per field is the shape this replaces.
- **No `any`** (`ts-any`, blocker). **`unknown` and `never` only where the
  language or a framework dictates them** (`ts-unknown`, `ts-never-param`):
  a `catch` variable, `PipeTransform.transform(value: unknown)`,
  `ExceptionFilter.catch`, `JSON.parse`, a child's stdout, a third-party body —
  each narrowed at once, in one named place, by a schema. A private
  `failed(error: unknown)` that only formats a caught error through `ErrorUtils`
  is the `catch` position carried one call further: allowed.
- **Domain errors only** (`be-http-exception`): a `DomainError` subclass in the
  module's `*.errors.ts`, with a stable `SCREAMING_SNAKE_CASE` `code` and a kind;
  the one filter maps it. A new `code` is translated by the dashboard's errors
  bundle (cross-cutting).
- **No secret in a message, a log or a view** (`be-secret-in-log`): a token, a
  key, a credential, a full payload, a stack.

## Dependency injection and wiring

- Constructor injection, `private readonly`, an abstract class or an exported
  `Symbol` as token (`be-inject-string`), the concrete class named only in the
  module's providers. No `forwardRef` (`be-forward-ref`): the boundary is wrong.
- **No `new`** for anything holding state, doing I/O, or that a test would
  replace. *Allowed:* value objects, errors, `new Date()` where the clock is not
  the subject (prefer it as an argument in a util).
- `process.env` is read in `config/` only, through `APP_CONFIG` or the Runner's
  `RUNNER_CONFIG` (`be-process-env`). *Allowed:* the Runner building a child's
  environment (`EnvironmentUtils`, `run-environment.utils.ts`, the harness
  adapter) — built from what the child needs.

## Ports, plug-ins, the Runner

- **No vendor, harness or actor named outside its plug-in or definition**: the
  core speaks tracker, code host, CI, harness, control plane. A new vendor is its
  folder and one line of `CONNECTOR_PLUGINS`; a harness three halves of one key
  (descriptor in the API, adapter in the Runner, plug-in), held together by a
  spec; an actor its definition and one line of `ACTOR_DEFINITIONS`. A
  `Registry<T>`, never a `switch` on a key. *Home: "Ports and plug-ins".*
- **The Runner reaches the API through `ControlPlane` only**
  (`be-control-plane-concrete`), and imports nothing of another package
  (`npm run boundaries` proves the imports; the review checks the intent: no
  code copied from the API that should have been the protocol, and the reverse).
- **The protocol is contract only** (`protocol-code`, blocker): zod schemas,
  types, interfaces and constants, with a contract's suffixes; nothing but `zod`
  and itself. Generic code is each package's own copy, never moved into the
  protocol because both use it (D96).
- **A protocol change is a change of both sides**: the API and the Runner read
  the new shape, and their tests run the two together (`@runner/*` in the API's
  tests). An older Runner talking to the newer API is considered (cross-cutting).

## Processes, loops, the edge

- **Never a shell** (`be-shell`, blocker): `ProcessUtils`
  (`apps/runner/src/common/utils/process.utils.ts`), `execFile`/`spawn` with an
  argument array; a prompt, a branch, a path is an argument. **The environment is
  built** (`be-env-inherited`, blocker): never `{ ...process.env }`. Every process
  has a timeout and a stop. What it prints is parsed line by line; a line that
  does not parse is a log line.
- **A background loop** extends `PeriodicJob` (`common/periodic-job.ts`) or
  coalesces like the dispatcher; it is idempotent, cannot overlap itself, never
  throws out of a tick, and its interval is a named constant (`be-interval-literal`)
  whose node says why. A new loop is an **Ask**.
- **Logs** go through a Nest `Logger` named for its class or loop (`be-console`).
- **The HTTP edge** (`documents/http-edge.md`): a new route is admitted by
  exactly one rule of the local-access policy (`common/local-access.ts`) — the
  dashboard's origin, a Runner's token, or tokenless and throttled tight
  (`@TokenlessRoute()`); it is never a `GET` that writes; it registers no body
  parser and no CORS. A new endpoint is an **Ask** unless it was approved.

## Tests

- A unit test for every new util and mapper; an integration test on a real
  PostgreSQL database for anything with a constraint or a transaction; a **concurrency**
  test (`Promise.allSettled` over N callers) for every claim, slot or uniqueness
  rule. A double that reimplements the rule under test proves nothing: the test
  asserts through the real edge — HTTP or the MCP tool — with the real repository.
- Invert the rule the change adds and run its spec: something must fail.
