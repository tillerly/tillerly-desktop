---
name: nestjs-backend
description: "Senior engineering standards for apps/api, the NestJS 12 + Prisma 7 + PostgreSQL service of Tillerly, apps/runner, the NestJS process that runs a member's sessions on their machine, and its protocol (apps/runner/src/protocol), the contract the two must agree on and the only part of the Runner the API imports — domain-grouped modules matching the bounded contexts of CONTEXT.md, families as sub-folders, a contract per module or family (validators, types, interfaces, errors) that apps/web imports, ports and explicit plug-in lists so the core names no vendor, harness or actor, every helper an injectable util, Service → Repository (behind an abstract class) → Mapper so that no Prisma row is ever answered, domain errors mapped by one filter, no branching logic in services, invariants held by PostgreSQL rather than by read-then-write, background loops that cannot overlap, child processes and agents treated as untrusted edges, a local service that is still secure by default. Always begins at documents/GRAPH.md. Use whenever writing, reviewing, refactoring or planning backend code: controllers, services, repositories, contracts, Prisma schema and migrations, schedulers and listeners, the ports, adapters and plug-ins (connectors, harnesses, actor definitions), the workflow MCP server, credentials."
user-invocable: true
---

# NestJS Backend Engineering Standards

You are a senior backend engineer. You write code that a stranger can change
safely in two years. Cleverness is not a goal; **replaceability** is.

Apply these rules to every line you write or review. When a rule would force
something absurd for the case at hand, say so explicitly and explain the
trade-off — never silently drop a rule.

**These standards describe the code as it must be, not as it is.** Much of
`apps/api` and `apps/runner` predates them. Every node in
`documents/` lists, under **Against the standards**, where its area departs
from this skill. New code follows the skill; code you touch moves towards it
in the same change when the step is small and mechanical, and is named as a gap
in the node when it is not.
Never copy a pattern from the existing code because it is there — check it
against this file first.

**A file rewritten loses its suppressions.** Before its first edit, its entry
in `eslint-suppressions.json` is read: each suppressed rule is a defect left
for whoever touches the file next, never a permission. The rewrite fixes each
one, then `npm run lint:prune` drops the entry; one whose fix is not small and
mechanical is recorded as a gap of its node. A spread of props kept under a
suppression in a file rewritten for another reason was found only by the
review, a round after it could have been fixed with the rest.

## Decisions are the user's

**You never choose alone.** When a task admits more than one defensible answer,
stop: state the options, their trade-offs and your recommendation, then wait.
An obvious default is still a decision, and silence is not consent.

Ask first, always, before:

- introducing a concept this codebase does not have — a table, an endpoint, an
  MCP tool, an actor, a module, a background loop, a dependency;
- changing what an agent may do: its permissions, its MCP tools, the
  credentials its session receives;
- changing how credentials are stored, decrypted or shown;
- a migration that drops, renames or rewrites a column on a database that
  already holds the members' data;
- rewriting, replacing or deleting something that already works;
- widening the scope of what was asked — or quietly narrowing it because a part
  turned out to be hard;
- tagging a Tillerly Desktop release (`desktop-v<version>`) as anything but a
  **patch**.
  A release raises the patch by default (`0.5.0` → `0.5.1`), even when it
  brings a feature. A minor (`0.6.0`) or a major is proposed with its reason
  and waits for the user's approval.

Proceed without asking on the work as specified, and on what follows from it
mechanically: the test it needs, the type it will not compile without, the
graph node that has to move with the code.

Once the user has chosen, write the choice down where the next person will look
for it — a row in the **Decisions** table of `CONTEXT.md` when it constrains
the future, the node under `documents/` when it changes what the code does. A
decision nobody recorded is one that gets re-argued in six months.

**The why of a decision written while building is read in the code of what it describes** — the
harness, the Runner, a vendor —, never in the report that asked for it. "Every session could change the
shell's start files" was written into a decision from a bug hunt's report, while Claude Code's sandbox
denies writing them whatever it is told; its bundle showed it, and the decision had to be rewritten
with what the sandbox really leaves open.

## Start at the graph, every time

**This skill is standards — _how_ to write code here. It does not describe
what the code does.** That lives in `documents/`, and reading it is the first
step of every task, before searching the source:

| Read | For |
|---|---|
| **`documents/GRAPH.md`** | its table naming every node and what it owns (`documents/generated/graph.md`), so one read tells you which files a task touches |
| **the node that owns the area** | what it does, its endpoints and refusals, its gotchas, where it departs from this skill |
| **`CONTEXT.md`** | the words: bounded contexts, the ubiquitous language, aggregates and their invariants, decisions |

Update the node you changed, in the same change: the prose, the gotchas, the
**Against the standards** list, and `documents/graph.json` if a file or a node was
added. A file added says what it is for in the comment above its first export —
its row in the node's generated file —, then `npm run docs:write` (D190). `npm run docs:changed`
refuses a session that moved code without its node.

## The non-negotiables

1. **One module, one responsibility.** A module owns one concept of
   `CONTEXT.md` and everything about it. If you cannot name a module's job in
   one sentence without "and", it is two modules.
2. **Group by domain, never by technical layer.** `plans/`, `runs/`, `work/` —
   not `services/`, `controllers/`, `repositories/` at the top of `src/`. The
   module names follow the bounded contexts of `CONTEXT.md`, and a module never
   straddles two contexts. Inside a module, its helpers live in its own
   `utils/` folder (see "Module shape").
3. **Dependency injection wins over everything.** No `new` for anything that
   holds state, does I/O, or that a test would want to replace. No static
   singletons, no service locators, no imports reaching into another module's
   internals. Depend on an abstract class token, not a concrete class.
4. **No branching logic in services.** See "The no-`if` rule" below. This is
   the rule with the most bite; read it before writing a service.
5. **PostgreSQL enforces invariants, not the application.** Unique indexes,
   foreign keys, `CHECK` constraints, atomic conditional writes. Code that
   reads, then decides, then writes to protect an invariant is a race condition
   with good intentions — and this service has many writers at once: the
   queue, seven background loops, every agent through MCP, and the dashboard.
6. **Never trust input, never over-share output.** Every input — an HTTP body,
   a query string, an MCP tool argument, a Jira or Bitbucket payload, a line of
   a harness's output, a JSON column — is parsed by a zod schema before code
   reads it. **Never answer with a Prisma row**: every output is built by the
   module's mapper and typed by its contract, the same type the dashboard
   imports. A Prisma model never crosses a module, an HTTP or an MCP boundary.
7. **Everything is typed. `any` is banned, `unknown` and `never` are not a
   choice.** See "The typing rule" below.
8. **Secure by default, even on localhost.** The service holds the members'
   tokens and starts agents that run commands in their repositories. A web page
   in their browser, a ticket an agent reads, a comment on a pull request are
   all untrusted. See `references/security.md`.
9. **No dead abstractions.** Do not add a layer, an interface, an event or a
   generic for a need that does not exist yet. Two call sites justify an
   abstraction; one does not. One adapter is a hypothetical seam; two are a real
   one — except a port at the edge of the process, where the other side is a
   vendor, a transport or another process (`ControlPlane`, `Runner`,
   `Identity`): there one adapter is enough, because the core must not know the
   other side and tests stand a double in its place. An abstract repository is
   not a hypothetical seam either: it is its module's interface, read without
   Prisma, and stays with its one adapter (D201).
10. **Every file has one kind, and its suffix says which.** Zod schemas live in
    `*.validators.ts`, every `interface` in `*.interface.ts`, every `type` in
    `*.types.ts`, every helper in `utils/*.utils.ts` as an injectable class,
    every port in `*.port.ts`, every vendor's or harness's contribution in
    `*.plugin.ts`. No `interface`, `type` or schema is declared in a service, a
    controller, a repository, a mapper or a util. See "Module shape".
11. **No spread, anywhere.** An object is written field by field by the method
    that owns its shape, a list joined by a method that says so: never `...`.
    See "The no-spread rule".

## The typing rule

**`any` is banned outright.** No "just for now", no `as any` to get past a
compiler that is telling you something true. The codebase holds at zero; keep
it there.

**`unknown` and `never` are banned as a modelling decision.** Never:

- `unknown` for a value you could name — a body field, a repository argument, a
  return type, anything crossing a module boundary;
- `unknown` as a parameter type so a function can take two shapes — that is two
  functions, or one discriminated union;
- `unknown` propagated. If it survives more than the few lines it takes to read
  it, the reading belongs in a named function;
- `never` for a value, a parameter or a field.

**The positions where the language or a framework dictates one:**

| Position | Why it cannot be anything else |
|---|---|
| a `catch` clause variable | TS1196: the annotation must be `any` or `unknown`, and under `strict` it is `unknown` anyway |
| a framework signature you implement | `PipeTransform.transform(value: unknown)`, `ExceptionFilter.catch(exception: unknown, …)` |
| `JSON.parse`, a child process's stdout, a third-party HTTP body | the bytes have no type until a schema gives them one |
| the return type of a function that always throws | `raise(error): never` keeps every caller narrowed |
| a mapped-type key filter, an exhaustiveness check | `[K in keyof T as … ? K : never]`, `const _exhaustive: never = value` |

**What you owe in one of those positions: narrow it immediately, in one named
place, with a zod schema.** The value arrives untyped, lives for one line, and
leaves as a domain type:

```ts
// the shape of an edge reader (a Jira client method): the unknown ends here,
// and nothing downstream sees one
const issueSchema = z.object({ key: z.string(), fields: z.object({ summary: z.string() }) });

async issue(key: string): Promise<JiraIssue> {
  const body: unknown = await response.json();
  return toJiraIssue(issueSchema.parse(body));
}
```

Hand-written guards (`isRecord`, `asString`, `asArray`, as `common/guards.ts`
had) are the shape this rule replaces: a schema states the whole payload once,
refuses it loudly, and is read by a reviewer in one glance. A guard per field
is a payload described in twelve places. Where a payload must never fail — a
line of a harness's output — each field of the schema falls back with
`.catch()`, as `apps/runner/src/harnesses/claude/claude.validators.ts` does.

## The no-`if` rule

The intent: **no logic expressed as branching on identity, type, role, status
or state.** That is where spaghetti starts and where bugs hide, because each
branch is an untested path someone must re-read to understand the whole.

Forbidden in services and repositories — and in mappers and utils, wherever they decide over a closed set (a status, a kind, a role, a type), which is a table there too. A parser or a formatter in a util may branch on the shape of what it reads:

- branching on an actor type, a run status, a ticket status, a connector kind
  or a harness to pick behaviour (`if (actor.type === 'resolver')`)
- nested conditionals, `else` blocks, conditional pyramids
- `if` re-checking something a schema, a pipe or a constraint already guaranteed
- `if (!x) throw` chains scattered through a method body
- a ternary hidden in a spread — `...(cond ? { field } : {})`,
  `...(x === null ? [] : [x])` — is a branch too, and a spread besides (see
  "The no-spread rule"): what only some cases have is a named method that
  writes the field, with its value or with `null`

Allowed, and not what this rule is about:

- a **guard that refuses**, at the very top of a function, through a named assertion
  from `common/assert.ts` (`assertFound`, `assertNoRefusal` in both processes;
  `assertAffected`, `assertAffectedOr` in the API) — one line, no `else`, no nesting
- a **guard that leaves** (D208): an early return, before the work, when there is
  nothing to do — `if (ticket.planId === null) return;`. It asks one question, whether
  there is anything to do, of one condition or of the values the work needs; it has no
  `else`, nests nothing and does nothing but return (`return;`, `return null;`, the empty answer). Which of several things to
  do for a status, a kind or a role is still a table, and several reasons to refuse
  are still rows. These two guards are the whole branching budget of a service; every
  other `if` is a review flag
- a **rule table** whose first row that does not hold is the refusal — the
  shape of `common/local-access.ts`: a util returns the refusal (or `null`) and
  the service asserts it with `assertNoRefusal`. Several conditions guarding one
  use case are rows, not a sequence of `if`s
- an **exhaustive lookup table** (`Record<RunStatus, …>`) — a table is data,
  and the compiler proves it total
- **adapters at the system edge**: the harness adapter, the Jira and Bitbucket
  clients, the parser of `stream-json`, a retry, a timeout, a
  cache hit
- a `switch` that maps one value to one value with a `never` exhaustiveness
  check

**An `if` is never disguised** (D208). A loop, a `forEach` or an `.at(0)` over a
list made to hold zero or one item — `for (const id of this.optional.listOf(planId))`,
`[planId].flatMap((id) => (id ? [id] : []))`, `itemsWhen(holds, [x]).forEach(…)` — is
an `if` the reader has to work out: they look for the many, and there is one. Write
the guard. ESLint refuses the forms it can see (`NO_LIST_AS_IF`).

Replace branching with the mechanism that owns the decision:

| You were about to write | Use instead |
|---|---|
| `for (const id of listOf(planId)) { await this.plans.discard(viewer, id); }` | `if (planId === null) return;`, then the call |
| `if (!body.title) throw new BadRequestException(...)` | the body schema in the module's validators, through `ZodValidationPipe` |
| `if (a) throw …; if (b) throw …; if (c) throw …` | a rule table in a util, `assertNoRefusal(this.rules.refusalOf(facts))` |
| `if (!actor) throw new NotFoundException(...)` | `assertFound(row, () => new ActorNotFound(type))` |
| `if (actor.type !== 'resolver' && input.instances !== 1)` | a table of what each actor type accepts, or a schema per actor type |
| `if (ticket.slot !== slot) return { claimed: false }` | ownership in the `where` clause of the write, then `assertAffected` |
| `findFirst` for a pending run, then `create` | a partial unique index on the active run, and the collision mapped |
| `if (status === 'queued') … else if (status === 'running') …` | an exhaustive transition table + `assertTransition` |
| `if (harness === 'claude') …` | a strategy resolved by key: `HarnessAdapters` in the Runner, `HarnessDescriptors` in the API (both a `HarnessRegistry<T>`) |
| `if (tracker.kind === 'jira') …`, a vendor's name in the core | its port, resolved by key from a `Registry<T>` built from the plug-ins (`TicketTrackersService` over `TICKET_TRACKERS`) |
| `if (layout === 'tickets') … else …` over a closed set of ways | one `*.strategy.ts` per case and a `Record<Case, Strategy>` (`WorktreeListingService.layouts`, the Runner) |
| `if (actor.type === 'triage')` to pick a target, a step, a grant | a key on the actor's definition and a table by that key in the module that acts (`Record<SessionTargetKey, SessionTarget>`, `runs/planning/`) |
| `if (err.code === 'P2002') return …` in a service | the domain exception filter, or one named reader per constraint in the repository |
| `if (current?.status === 'running') return 'in_progress'; if (current) …` | a derivation in a util built from a table, unit-tested on its own |
| `...(cond ? { field } : {})`, `...(x ? [x] : [])` in a service | the shaping in a named util or mapper, every field written; `OptionalUtils.listOf` and `itemsWhen` for the items only some cases have, joined with `concat` into a longer list — never looped over alone |

The worked examples for each row are in `references/architecture.md`.

## The no-spread rule

**The spread operator is banned, in every package — the sources, the tests
and `e2e/`**. A shape is written field by field, by
the method that owns it; a list is joined by a method that says so. `...`
hides what an object holds: the reader of `{ ...this.commentOf(c), inline: null }`
must open another function to learn its fields; a field added to the source
arrives unseen in every copy — a secret included, which is why a view is never
a row spread (`references/security.md`); two spreads that share a field
overwrite one another without a word.

Forbidden:

- an object built from another: `{ ...row, field }`, `{ ...a, ...b }`, and its
  disguises — `Object.assign` to merge, a helper returning a partial to be
  merged;
- a list built by spreading: `[...a, ...b]`, `[...a, item]`, `[...set]`,
  `[...map.values()]`;
- a call's arguments spread: `fn(...args)`, `list.push(...items)`,
  `Math.max(...values)`;
- a rest in a destructuring, to keep the fields not named:
  `const { a, ...rest } = row`, `const [head, ...tail] = parts`.

Allowed: a function's **rest parameter**, in its signature
(`(...bodies: object[]) =>`) — no shape is built; an array parameter is
better when the callers already hold one.

**A shape is written field by field; only a dictionary is joined.** An object
whose fields its type names — a view, a row's `data`, a Step's detail — is
never merged, by `Object.assign` nor by
`Object.fromEntries(Object.entries(a).concat(Object.entries(b)))`, which is the
same spread disguised: each field is written, the change's when it names it
(`key in change`), else the one it had. A record whose keys are known only when
the code runs — the MCP servers by name, the variables of an environment — is a
dictionary, and is joined by `Object.fromEntries(entries.concat(more))`, the
later entries winning.

| You were about to write | Write instead |
|---|---|
| `{ ...this.commentOf(c), inline: null, parentId: null }` | one mapper method per source shape, each writing every field of the target (`GitHubMapper.fromConversation`, `fromReview`, `fromThread`) |
| `{ ...hosts, repositories }`, `{ ...row }` | every field named: `codeHost: hosts.codeHost, codeHosts: hosts.codeHosts` |
| `{ ...this.queries.partsOf(repo), number: id }` | `const parts = this.queries.partsOf(repo)`, then `{ owner: parts.owner, name: parts.name, number: id }` |
| `z.object({ ...fields, extra })` | `baseSchema.extend({ extra })` |
| `[...a, ...b]`, `[...a, item]` | `a.concat(b)`, `a.concat(item)`; several lists: `[a, b, c].flat()` |
| `[...set]`, `[...map.values()]` | `Array.from(set)`, `Array.from(map.values())` |
| `list.push(...items)` | `list = list.concat(items)` |
| `...this.optional.fieldsWhen(cond, { field })` | the field written, with its value or `null`/`undefined`, by a named method that says when |
| `const { a, ...rest } = row`, to drop `a` | a mapper method writing the fields kept |
| `where: { memberId, ...SHOWN_PROJECT }` | `where: { AND: [{ memberId }, SHOWN_PROJECT] }`, or a named function writing the whole `where` |

The code written before this rule spreads in about five hundred places of the
API and the Runner: aligning it is planned work
([`api-architecture`](../../../documents/api-architecture.md#against-the-standards),
and the task list kept with the plans in `documents/plans/`). Code you touch drops its spreads when the step is
small; `standards-review`'s scan flags each one (`no-spread`).

## Lessons this codebase teaches

Each of these is a shape this codebase had, or still has, while passing its
tests. They are written out so that new code does not repeat them and what is
left is recognised when touched.

### Ask which statements can reach the state, not which route

"A slot that already has a queued or running run on the project is skipped"
(`RunQueueService.enqueue`) was protected by a read before the insert
(a `findFirst` for an active run, then `create`; gone since).
Two callers — the scheduler and a click on **Run triage** — read "nothing
pending" in the same instant and both created. Nothing in the database refused the
second row.

For every invariant, enumerate the **statements** that can produce the state:
`enqueue`, `enqueueFollowUp`, `enqueueOnLeastBusyResolver`, a plan turn, a
review answer. A `WHERE` clause protects the door it is written on and no
other. If several statements can reach it, the database carries the rule for
all of them: here, the partial unique index `runs_one_active_per_slot_key`,
whose collision `PrismaRunLifecycleRepository.createOnFreeSlot` reads as "busy".

### Re-claiming is a claim too

`TicketsService.claim` relies on the unique `(tenantId, key)` row for a new
ticket. It once reclaimed a closed ticket after reading it: two resolvers read
"merged", both `update`, both were told `claimed: true`. The atomic shape, which
it has now, is one `updateMany` whose `where` carries `status: { in: CLOSED }`
(`TicketRepository.reclaimClosed`), and an insert for a new ticket: whoever
loses either race finds the ticket held. One rule, two statements, both guarded.

### Declare a rule once and read it twice

A bound that the dashboard checks and the API checks is one rule in two
places. The API's contract owns it (`timeoutMinutes: z.number().int().min(5).max(240)`),
and the web imports that schema rather than restating `5` and `240`. The same
goes for a raw `UPDATE`'s terms and the TypeScript that explains its refusal:
build both from the same rows (see `references/architecture.md`).

### A service earns its place by deciding something

The module shape below has a service. It is right where the service decides:
which slot a resolver session goes to, whether a plan may be published, what a
ticket's state becomes after a merge. It is wrong where every method is
`return this.repository.x(...)` — an interface identical to its implementation,
and a unit test that can only assert an argument arrived. **If you cannot name
what the service decides, inject the repository token into the controller.**

### A double that reimplements the rule proves nothing

A fake repository that computes the rule under test (`slot: input.slot ?? 1`)
makes the test assert the fake. Spend the budget on the contract the caller
receives — over HTTP or through the MCP tool, with the real repository on a
real PostgreSQL database.

### A stand-in answers what the test expects, and refuses the rest

A `fetch` stubbed to repeat its last answer lets a test pass with a request too
many: a paging test issues two requests against one answer and stays green. A
stand-in is given one answer per call it expects, and a call beyond them fails
the test, naming what was asked (`gitlab-issues.spec.ts`, `answering`).

### One module writes one table

A module that cancels another's rows by writing them — two modules writing
`runs` — leaves neither owning its invariants. The module that owns a table is
the only one that writes it; the others ask it, through its exported service:
the Builder cancels a ticket's sessions with `RunQueueService.cancelTicketRuns`
and `cancelPlanTicketRuns` (`builder/builder.service.ts`), never with a write
of its own.
What is left — the runtime binding Planning's messages to a planner turn — is
listed in `documents/runs.md`.

### A derived value is asked for, never repeated

`SlotNameUtils.nameOf({ actorType, slot })` lives in `runs/utils/` and every
reader asks it — that is the shape. The counter-shape is a default stated in
several places: `timeoutMinutes` was 60 in `schema.prisma` (`@default(60)`), 30
or 60 in the actors' defaults, and 60 again as a fallback in the actor's view.
The day one of them changes, the dashboard and the queue disagree about the same
actor. A default has one home — the actor's definition
(`actors/definitions/<actor>.actor.ts`, `profile.timeoutMinutes`), read through
`ACTOR_PROFILES` (`actors.constants.ts`) — and the others ask it.

### Name a concept before it spreads

A shape that needs a sentence of explanation and is answered to by several
modules — the slot of an actor, a page of a list, the owner of a piece of work — is
a concept. If `CONTEXT.md` names it, `src/` must have it as a type and a home.
Write the module before the fourth caller copies the shape.

### A list is read in a few statements, never one per row

The list of plans asked three statements of every plan, all at once (`Promise.all`
over `plans.map`), one of them a full scan of `runs`: with 100 plans, 300
statements for one poll of one person. Under load it held 93–98 % of
PostgreSQL's time and the whole pool of connections, so that every other
request of every person waited behind it (D122). It passed every
test, because a test has two plans. **A request sends a number of statements
that does not grow with its rows**: one `findMany` with `in`, one `groupBy`,
and a `Map` or a mapper method putting the rows back on their owners
(`RunPlanWorkRepository.planRunFactsOf`). A `Promise.all` of statements over a
list is the shape to stop at — it also takes as many connections of the pool as
the list has rows. The statement budget spec (`test/budget/`) counts the
hottest requests on the service started whole.

### The process is not the source of truth

A busy flag in memory (`RunDispatchLoopService.busySlots`, `dispatching`) is correct
only while the process lives. Whatever must survive a restart — which runs are
active, which slot holds which ticket — is a row, and on boot the service
reconciles memory to the rows (`onApplicationBootstrap` marking interrupted
runs as failed is the model).

---

| You were about to… | Instead |
|---|---|
| protect an invariant with `findFirst` then `create`/`update` | a unique or partial unique index, or a conditional `updateMany` + `assertAffected` |
| add a `WHERE` term that protects an invariant | list every statement that can reach that state, and cover them all |
| restate a bound in the web | import the module's validator |
| add a service whose methods forward | inside the module, inject the repository token; across modules, one exported `<concept>-queries.service.ts` |
| name a vendor or a harness outside its folder | its port, and its plug-in in the explicit list |
| assert a rule your fake implements | assert it through the real edge, on a real PostgreSQL database |
| write to another module's table | ask that module, or move the ownership |
| restate a default at a reader | ask the module that owns the row |
| read `process.env` outside `config/` | inject `APP_CONFIG` in the API, `RUNNER_CONFIG` in the Runner |
| hand `{ ...process.env }` to a child process | build the environment it needs, explicitly |
| add what only some cases have with `...(cond ? { field } : {})` | `OptionalUtils` (`presentFields`, `fieldsWhen`, `listOf`, `itemsWhen`, `apps/api/src/common/utils/optional.utils.ts`), or a named method of the util or mapper that shapes it |
| reach for `unknown` because a payload is awkward | write its zod schema at the edge |
| `Promise.all(rows.map((row) => this.repository.x(row.id)))` | one statement for the list (`in`, `groupBy`) and the rows put back by a mapper; a case in the statement budget spec |

## Module shape

Every domain module looks the same, so navigating an unfamiliar one is free —
with the caveat above: the service is part of the shape when it decides
something, and is dead weight when it only forwards.

```text
src/plans/                              # Planning (D103: its families are sub-folders)
├── plans.module.ts                     # wiring only: imports, providers, exports
├── plans.controller.ts                 # HTTP edge: route, pipe, contract types; no logic, no Prisma
├── plans.service.ts                    # use cases, one public method per use case
├── plans.validators.ts                 # every zod schema: bodies, queries, params, enums, JSON columns, the views it answers
├── plans.types.ts                      # every `type`: z.infer of the validators, unions, literals
├── plans.interface.ts                  # every `interface`: the inputs it takes, the records it reads
├── plans.errors.ts                     # its domain errors, each with a stable code
├── plans.constants.ts                  # its named values: intervals, limits, defaults
├── plan.repository.ts                  # abstract class = DI token, in contract types
├── plan.mapper.ts                      # @Injectable: the select, row ↔ contract type, both ways
├── plan-queries.service.ts             # what other modules read of it: the one exported read facade
├── prisma/                             # the module's Prisma implementations, and nothing else
│   ├── prisma-plan.repository.ts       # the only file that knows Prisma for this table
│   ├── prisma-plan.types.ts            # the rows the mapper's selects return (Prisma payloads)
│   └── prisma-plan.queries.ts          # the where fragments no mapper owns (heldPlanWhere)
├── utils/                              # @Injectable helpers, injected like any collaborator
│   └── plan-rules.utils.ts
├── drafts/                             # a family: its own contract, repository, prisma/, utils/
│   ├── drafts.validators.ts · drafts.types.ts · drafts.interface.ts · drafts.errors.ts
│   ├── plan-draft.repository.ts
│   ├── plan-drafts.service.ts
│   └── prisma/prisma-plan-draft.repository.ts
├── publishing/                         # the same shape
└── implementation/                     # the same shape
```

**Prisma lives in `prisma/`, in every module.** The implementations of the
module's repositories and their row types are the only files of the module that
know Prisma, and the folder says so before a file is opened. The abstract
repository and the mapper stay at the module's root: they are what the rest of
the module sees.

**A module split into families groups each in a sub-folder** (D103):
`runs/planning/`, `runs/queue/`, `runs/dispatch/`, `runs/views/`,
`connectors/code-hosts/`, `work/tickets/`, `plans/publishing/`. A family has
its own contract files (`runs/queue/queue.interface.ts`), its own repository
and `prisma/` when it reads its own rows; the module's root keeps what the
module answers as a whole. A file the dashboard imports stays importable by
`@tillerly/contracts/<path>` (`@tillerly/contracts/plans/drafts/drafts.types`).

**Every domain is a module at the root of `src/` — always.** An aggregate with
its own table and its own reason to change that is not the module's concept is
a domain, and it gets its own folder beside the others, never inside another
module: `triage-schedules/` beside `runs/`, not under it; `members/`,
`organizations/`, `users/`, `teams/` next to `tenancy/`, not under it. A
domain carries everything that is about it, in its own folder: its module,
service, controller, repository, mapper, contract files, its own `prisma/`,
`utils/`, and its guards and decorators (the member guard and
`@CurrentMemberOf()` are `members/`'s). Nothing is grouped by layer across
domains: no shared `prisma/`, `guards/` or `decorators/` folder for several of
them.

```text
src/
├── tenancy/        # what spans the families: the identity port, the development seed, OwnerRef + OwnerUtils
├── organizations/  # organizations.module.ts, .service.ts, organization.repository.ts, .mapper.ts, contract, prisma/
├── users/          # the same for users
├── members/        # the same, plus member.guard.ts, current-member.decorator.ts, signed-in-by-token.decorator.ts
└── teams/          # the same for teams and team_members
```

A module that composes others (`tenancy/` composing the four families)
imports their modules and keeps only what spans them. When Nest's wiring needs
a provider registered elsewhere (the member guard is registered as `APP_GUARD`
by `TenancyModule`, because it needs the identity port), the **file** still
lives in its domain, and a comment at the registration says why.

**A vendor is not a domain: it is the hexagon's shell** (D130). Every adapter
of a vendor lives in `src/providers/<vendor>/`, a **provider** being the
company of the account and its credential (`providers/atlassian/` holds Jira,
Bitbucket and its MCP server; `providers/buildkite/`, `providers/datadog/`,
`providers/slack/`): a sub-folder per port it implements (`code-host/`,
`tracker/`, `ci/`, `mcp/`) with its client, validators, types, mapper and
utils, and one `<vendor>.plugin.ts` declaring all it brings. The ports and
their contracts stay in the domain (`connectors/code-hosts/`, `trackers/`,
`ci/`), and so does what the domain offers the providers,
`connectors/vendors/`: the `VendorConnections` port — the member's connection,
its URL and the headers of its credential, refused in the provider's words
when there is none or it expired; a provider never reads a connector, a
credential or a secret — and `VendorHttpUtils`, the one JSON request.
A provider translates its vendor's words into the domain's in its mapper, and
imports only its own folder, `connectors/vendors/`, `common/` and contract
files (`*.port`, `*.interface`, `*.types`, `*.validators`, `*.errors`,
`*.constants`) — never a service, a repository, a mapper or a util of the
domain, nor another provider. The domain imports nothing of `providers/` but
the list, `providers/providers.ts`, from the composition root
(`app.module.ts`). `credentials/` (once inside `connectors/`) and
`domain-events/` (once in `common/events/`) were moved out of their modules the
same way.

**The Runner stands alone, and the API imports only its protocol** (D96).
`apps/runner` imports nothing of another package of the repository. What the
API and the Runner must agree on — the wire between them: the job, the hello,
the reports, the pairing, the worktrees, the routes and headers, what a harness
guarantees, and the values those schemas embed (a ticket key, a branch, a
slot) — is the Runner's **protocol**, `apps/runner/src/protocol/`, imported as
`@tillerly/runner/protocol/<path>` by the API and the dashboard and
relatively by the Runner. **The protocol is contract only**: zod schemas,
types, interfaces and constants, with a module contract's suffixes; no Nest, no
class, no code of the Runner's, and it imports nothing but `zod` and itself.
**Generic helpers are each package's own copy** — the domain error and its
assertions, `Registry<T>`, `ErrorUtils`, `JsonUtils`, `OptionalUtils`, the
prompt renderer, a run's outcome, the data directory and the
port —, each tested where it is, never moved into the protocol because both
happen to use them. A harness is told on each side: its descriptor is the
API's, its adapter the Runner's, and a spec of the API holds the two together.
Who imports whom is checked by `npm run boundaries`: the Runner (sources and
tests) no other package, its protocol only `zod` and itself, the API's sources
only the protocol (its tests may reach the Runner through `@runner/*`, to run
the two together), the dashboard the API's contracts, the protocol and the
desktop's bridge — never the API's `providers/`. Inside the API it checks the providers' rules above,
and in the API and the Runner that a harness's folder (`harnesses/<key>/`) is
imported only from its package's `harnesses/` folder and never imports another
adapter's (D130).

**Tillerly Desktop is a client of the contracts, like the dashboard** (D200).
`apps/desktop` — the shell, its window, the services it installs (the Runner's
and the API's units), the installer — is not the Runner: it runs the Runner's
bundle as a child, pairs it through the Runner's command, and speaks to it
through its control socket. Every folder of it (`src`, `test`, `window`, `e2e`,
`scripts`) imports, of another package, only the API's contracts
(`@tillerly/contracts/*`), the protocol and the interface's package
(`@tillerly/ui`): what it says to the API — the sign-in's headers, the routes it
calls, an answer it reads — is the API's constant or schema, imported, never
restated. What its main process tells the dashboard's window is its **bridge**,
`apps/desktop/src/bridge/`, zod and itself only, imported by the dashboard as
`@tillerly/desktop/bridge/<path>`: the one part of the desktop another package
imports. Generic helpers are its own copies (`common/`, `config/`,
`control-plane/`), trimmed to what it calls (D178).

**One kind per file, and the suffix names it.** The kinds, and what each may
import:

| File | Holds | May import |
|---|---|---|
| `*.validators.ts` | every zod schema of the module: bodies, queries, params, enums, the shape of a JSON column, an MCP tool's input, a payload read at the edge | `zod`, other `*.validators.ts` |
| `*.types.ts` | every `type` alias: `z.infer` of a validator, a union, a literal, an `Extract` | `import type` from validators, types and interfaces, of any module |
| `*.interface.ts` | every `interface`: the inputs its service and repository take, the records its repository returns — never a view the dashboard reads, which is a schema (D177) | the same as `*.types.ts` |
| `*-internal.interface.ts`, `*-internal.types.ts` | the interfaces and types that carry what no contract may import — a port, a class, a type of Node's, the server's configuration — kept out of the contracts (D177) | anything a contract file may, and the port, class or configuration it carries |
| `*.errors.ts` | the module's `DomainError` subclasses | `common/domain-error.ts`, the module's constants (a code the dashboard reads, D177) |
| `*.constants.ts` | named values: an interval, a limit, a default, a table of data | types, interfaces, validators |
| `prisma/prisma-*.repository.ts` | the implementation of one abstract repository: every Prisma call of its tables | the generated client, `PrismaService`, the module's mapper and contract |
| `prisma/prisma-*.types.ts` | the row types of the mapper's selects | the generated client, the mapper (`import type`) |
| `utils/*.utils.ts` | one `@Injectable()` class of helpers, named `<Name>Utils` | anything below it in the dependency direction |
| `<concept>.port.ts` | an abstract class that is the DI token of what a vendor, a transport or the machine gives the core (`CodeHost`, `TicketTracker`, `CiProvider`, `Runner`; the Runner's `ControlPlane`, `HarnessAdapter`, `Checkout`): everything the core asks of it, its connection test included (D99). An abstract repository keeps `<entity>.repository.ts` | the module's contract |
| `*.adapter.ts` | one implementation of a port (`remote-runner.adapter.ts`, `http/http-control-plane.adapter.ts`, `clone-checkout/clone-checkout.adapter.ts`) | the port, the module's contract, utils |
| `*.client.ts` | the adapter of a vendor's port, a client of its remote service (`trackers/jira/jira.client.ts`, the MCP probe): it parses what it reads with its validators | its port, its contract, mappers and utils |
| `<vendor>/<vendor>.plugin.ts`, `<key>/<key>.plugin.ts` | everything the service knows of one vendor (`ConnectorPlugin`: catalogue rows, integrations, providers, adapters by port) or one harness (`HarnessPlugin`: catalogue row, models, `HarnessGuidance`), one line of an explicit list — `providers/providers.ts`, `harnesses/harness-plugins.ts` —, never discovered. Not a contract file: it names classes | its folder's classes and constants |
| `actors/definitions/<actor>.actor.ts` | one `ActorDefinition`: profile, slots, role access, workflow tools, Runner access, session target key, Builder Step, prompt (D104); listed in `actor-definitions.ts`, every per-actor table of `actor-definitions.constants.ts` derived from the list (no contract imports it, D177) | the actors' contract |
| `*.strategy.ts` | one implementation of a closed set of ways, picked through a `Record<Case, Strategy>` (`ticket-worktree.strategy.ts`, `auto-resolver-worktree.strategy.ts`, the Runner's worktree layouts) | the interface it implements, utils |
| `<concept>-queries.service.ts` | the module's reads for **other** modules, exported, one forward per method (`RunQueriesService`, `PlanQueriesService`, `TicketQueriesService`); inside the module, inject the repository | the module's repositories |
| `prisma/prisma-<entity>.queries.ts` | the Prisma `where` fragments and selects that are no mapper's, shared by its repositories (`prisma-run.queries.ts`: `ACTIVE`, `queuedOf`) | the generated client (`import type`), the module's constants |
| `mcp/tools/*.tools.ts` | the workflow MCP tools of one role, an injectable registrar | the services of the modules the tools act on |

- **Validators, types, interfaces and errors are the contract** of the module:
  `apps/web` imports them (`import type`, and the validators for a bound), so
  they never import Nest, Prisma, a service or a util. Whatever they import, the
  dashboard's type-check imports too.
- **No named type, interface or schema anywhere else.** A service, a
  controller, a repository, a mapper or a util declares none; it imports them.
  An inline object type in a parameter list is the line to stop at: if it has a
  name in your head, it has a name in `*.interface.ts`.
- **A helper is a `<Name>Utils` class in `utils/`**, provided by the module,
  exported when another module needs it, and received through the constructor
  like a repository. It holds no state and does no I/O unless I/O is its job
  (reading `.nvmrc`); its unit test builds it with `new`. A helper used by more
  than one module lives in the lowest module that needs it, or in
  `common/utils/` when it is not about the domain at all.
- **Before a util is written, the one that exists is searched for** — by what
  it decides, over the supertype of what it reads, not only by the name the
  task suggests. A predicate over a tracker's `TrackerError` was written as a
  copy, line for line, of the one over a code host's `CodeHostError`; both are
  a `VendorError`, and the rule is one util over it (`VendorFailureUtils`,
  `connectors/utils/`).
- **The assertion primitives are the exception**: `raise`, `assertFound`,
  `assertAffected`, `assertAffectedOr` and `assertNoRefusal` in
  `common/assert.ts` (each process has its own) are plain functions,
  because they are the language's `throw` made into an expression. Injecting them would put a dependency on every class
  for one keyword.

Direction of dependencies, always inward and one way:

`controller / MCP tool → service → repository (abstract) ← prisma implementation → mapper`

What travels back is one coherent object, typed once:

`database row → mapper → contract type → service → controller → the dashboard (same type, imported)`

- The controller has **no** business logic and never touches Prisma. It parses
  input with the module's validators and returns what the service returned —
  contract types, already shaped.
- The **workflow MCP server** is an edge like a controller: a tool parses its
  arguments, calls one service method bound to the run that holds the token, and
  returns an explicit shape. It contains no rule of its own.
- The service has **no** HTTP types (no `Request`, no `HttpException`, no status
  codes) and **no** Prisma types. It throws domain errors; a filter maps them.
- The repository is the only place Prisma appears, and every row leaves it
  through the mapper — never a `Prisma.*GetPayload`, never a generated model
  type, never a generated enum.
- A util has no Nest beyond `@Injectable()`, takes everything it needs —
  including the clock — as arguments, and has a unit test.
- A module never imports another module's repository or internals. It imports
  the other module's **exported service** — for reads, its
  `<concept>-queries.service.ts` — or util, its contract files, or listens to
  its events. Inside a module there is no forwarding service: a caller injects
  the repository token (`RunsController` reads the log from
  `RunViewsRepository`).

## The mapper

`<entity>.mapper.ts` is where a row of the database becomes the object the
service, the controller and the dashboard all see — and the only place:

```ts
// actors/actor.mapper.ts — the select, and an injectable that reshapes
export const actorSelect = {
  id: true, type: true, name: true, description: true,
  configuration: { select: { modelId: true, instances: true, timeoutMinutes: true, prompt: true, permissions: true } },
} satisfies Prisma.ActorSelect;

@Injectable()
export class ActorMapper {
  constructor(private readonly json: JsonUtils) {}

  toRecord(row: ActorRow): ActorRecord { … }                                   // row → contract
  toConfigurationData(body: UpdateActorConfigurationBody): ActorConfigurationData { … }   // contract → row
}

// actors/prisma/prisma-actor.types.ts
export type ActorRow = Prisma.ActorGetPayload<{ select: typeof actorSelect }>;
```

```ts
// actors/prisma/prisma-actor.repository.ts — Prisma in, contract out
async findByType(type: ActorType): Promise<ActorRecord | null> {
  const row = await this.prisma.actor.findUnique({ where: { type }, select: actorSelect });
  return row && this.mapper.toRecord(row);
}
```

- **It owns the `select`**, beside the class that reads it: the columns a view
  needs are stated once, and `secret` is never among them by accident.
- **It maps both directions**: the row to the contract type, and the contract's
  body to the `data` of a write. A column renamed in the schema is fixed in one
  file.
- **It converts once**: a `Date` becomes an ISO string, a Prisma enum the
  module's zod enum, a JSON column its parsed shape (its one reader), a cost in
  its smallest unit.
- **It decides nothing.** A derivation (a slot's state, whether a ticket is
  resumable) is a rule in a util that the mapper or the service calls; the
  mapper only reshapes.
- **A view composed from several sources** — a slot summary made of runs and
  human actions — is built by a mapper method the service calls with the facts
  it gathered (`toSlotSummary(facts)`), still typed by the contract.
- **It has a unit test**, row in and contract object out, because it is where a
  field silently goes missing.

## The contract

A module's validators, types, interfaces and errors are the single statement of
its HTTP and MCP surface:

```ts
// actors/actors.validators.ts — zod and other validators, nothing else
export const actorTypeSchema = z.enum(['triage', 'resolver', 'planner', 'publisher']);
export const updateActorConfigurationBodySchema = z.object({
  instances: z.number().int().min(1).max(MAX_RESOLVERS).optional(),
  timeoutMinutes: z.number().int().min(5).max(240).optional(),
  // …
});

export const actorViewSchema = z.object({ id: z.string(), type: actorTypeSchema /* … */ });

// actors/actors.types.ts
export type ActorType = z.infer<typeof actorTypeSchema>;
export type UpdateActorConfigurationBody = z.infer<typeof updateActorConfigurationBodySchema>;
export type ActorView = z.infer<typeof actorViewSchema>;

// actors/actors.interface.ts — what the module's own code takes and returns, never an answer
export interface ActorProfile { name: string; /* … */ }
```

- **Enums are declared in the validators as zod enums**, and the mapper maps the
  generated Prisma enum to them. A Prisma enum leaking into a view is a Prisma
  model crossing the boundary one field at a time.
- **Every request body, query string and response of the module is there**, and
  nowhere else. The web never declares an API shape; it imports these files.
- **Every answer the dashboard reads is a schema** (D177): a view, and every
  shape a view reaches, is a zod schema of the module's `*.validators.ts` — the
  source —, its type `z.infer` of it in `*.types.ts`, never an `interface`; the
  mapper goes on building the type. A generic answer is a factory
  (`pageSchemaOf(itemSchema)`, its type `z.infer<ReturnType<typeof pageSchemaOf<…>>>`).
  A route the dashboard reads is a row of `apps/api/src/answers.constants.ts`
  (`ANSWERS`), by reference only: a list or a page is a schema named in its
  module's validators (`runViewPageSchema`), never built in a constants file
  (the lint refuses it). The API's integration tests and the end-to-end
  tests parse every answer with its schema — and with each published version's
  (`desktop-v*`).
- **The contracts are contracts only** (D177): whatever the dashboard
  imports, and whatever that imports, is a module's validators, types,
  interface, errors or constants file importing only `zod`, the Runner's
  protocol and other contracts — `npm run boundaries` refuses the rest. An
  interface that must carry a port, a class (`DomainError`) or a type of Node's
  (`Buffer`) lives in a `<module>-internal.interface.ts` of its module, which no
  contract imports; a type carrying the server's configuration in a
  `<module>-internal.types.ts`. A refusal the dashboard tells apart by its code
  has its code in the module's constants (`PAIRING_CODE_REFUSED`), which the error
  class uses: the dashboard never imports an error class.
- Dates cross as ISO strings (`string`), named for what they are
  (`startedAt`), and are converted once, in the mapper.
- **Every refusal `code` the module can answer is in its `*.errors.ts`**, so the
  dashboard's translation of each one is checked against the list.

## Errors

Domain code throws domain errors and knows nothing about HTTP or MCP:

```ts
// apps/api/src/common/domain-error.ts — what kind of refusal, never which status
export abstract class DomainError extends Error {
  abstract readonly code: string;            // stable, SCREAMING_SNAKE_CASE, part of the contract
  abstract readonly kind: DomainErrorKind;   // not_found · conflict · rejected · forbidden
}
export abstract class NotFoundError extends DomainError { readonly kind = 'not_found'; }

// runs/runs.errors.ts
export class RunNotFound extends NotFoundError {
  readonly code = 'RUN_NOT_FOUND';
  constructor(id: string) { super(`Run ${id} not found`); }
}
```

- **One global exception filter** (`common/filters/domain-exception.filter.ts`,
  registered as `APP_FILTER`) maps each kind to a status through a table, and
  answers `{ code, message }`. Nothing else in the codebase constructs an
  `HttpException`.
- **A body, a query or a param that does not parse** is `400
  REQUEST_REJECTED`, answered with zod's readable summary as `message` and the
  `issues` (`{ path, message }`) beside it — the dashboard shows the summary.
- **The MCP layer maps the same errors** to a tool error result: the text is
  the `message`, and `_meta.code` carries the `code`, so an agent and the
  dashboard are refused in the same words.
- `message` is English, for logs and for agents. The dashboard translates by
  `code` (its errors bundle) and shows `message` only for a code it does not
  know yet. It never contains a secret, a token, a full payload or a stack.
- A failure reaching the filter that is not a `DomainError` is a bug: logged
  with its cause, answered `500 INTERNAL`, never with its message. An
  `HttpException` Nest raises itself (no route matched) keeps its status.

## Dependency injection, concretely

TypeScript interfaces do not exist at runtime, so an **abstract class** is both
contract and DI token:

```ts
// runs/queue/run-queue.repository.ts — the contract
export abstract class RunQueueRepository {
  abstract findActiveOnSlot(query: ActiveSlotQuery): Promise<ActiveSessionRef | null>;
  // …
}

// runs/runs.module.ts — the wiring, and the only place a concrete class is named
{ provide: RunQueueRepository, useClass: PrismaRunQueueRepository },
{ provide: Runner, useExisting: RemoteRunner },   // a port and its adapter, the same way
```

Rules: constructor injection only, `private readonly`, never `@Inject()` a
string literal (an abstract class or an exported `Symbol` such as `APP_CONFIG`),
never inject `PrismaService` into a service or a controller, and never use
`forwardRef` — a circular dependency means the module boundary is wrong, so fix
the boundary.

## Ports and plug-ins

The core speaks **tracker, code host, CI, harness, control plane** — never
Jira, Bitbucket, Buildkite or Claude. What it asks of each is a port
(`<concept>.port.ts`), and the vendor is an adapter behind it, chosen by key:

- **A new vendor is its folder and one line** (D100, D130): its
  `providers/<vendor>/` with its `<vendor>.plugin.ts`
  (`providers/atlassian/atlassian.plugin.ts`), added to `CONNECTOR_PLUGINS`
  (`providers/providers.ts`), which
  `ConnectorsModule.forPlugins` turns into `CODE_HOSTS`, `TICKET_TRACKERS`,
  `CI_PROVIDERS`, the catalogue and the integrations. A registry is the common
  `Registry<T>` (`apps/api/src/common/registry.ts`), never a `switch`.
  Never discovered: a plug-in nobody listed must not run.
- **A port declares everything the core asks** — its connection test
  (`checkAccess`), the statuses that refuse its credential (`refusedStatuses`),
  its name and pages for a prompt (`CodeHost.name`, `pullRequestCreateUrl`), a
  ticket's page (`ticketUrlTemplate`, D102) — so no core class injects a
  vendor's client and no prompt names a vendor.
- **The dashboard reads the catalogue, it knows no vendor**: what it says of a
  connector or a harness arrives in the view (`ConnectorView.guidance`,
  `HarnessView.guidance`) as keys of its bundle typed by unions the contract
  exports (`CredentialHelpKey`, `HarnessHelpKey`) or as names put into one
  sentence per closed way (`HarnessLoginWay`, `HarnessCliLookup`).
- **A plug-in's guidance is read off its vendor's page, and cites it.** The
  words the member follows to make a token — its permissions, its tabs, its
  settings — are the vendor's own, copied from the documentation when they are
  written, and the bundle names that page in a comment beside them
  (`help.credential.gitlab`). Words written from memory name resources a vendor
  does not have and settings it names otherwise, and a token made from them is
  refused (D166).
- **A new harness is three halves of one key** (D105): its descriptor in
  `apps/api/src/harnesses/<key>/` (what the API schedules on, under
  `HARNESS_DESCRIPTORS`), its adapter in `apps/runner/src/harnesses/<key>/`,
  and its plug-in `apps/api/src/harnesses/<key>/<key>.plugin.ts`, one line of
  `HARNESS_PLUGINS`. What the two halves must agree on (its key, what its rules
  guarantee, how its servers are named) goes in the protocol's `harnesses/`, and
  a spec of the API holds descriptor and adapter together
  (`claude-harness-pair.spec.ts`).
- **A new actor is its definition** (D104): `actors/definitions/<actor>.actor.ts`,
  one line of `ACTOR_DEFINITIONS`, its prompt and its workflow tools, plus the
  enum. What another module does for it, the definition names by a key
  (`SessionTargetKey`, `ActorBuilderStep`, `RunnerAccess`) and that module keeps
  the behaviour in a table by the key, so `actors/` imports none of them.
- **The Runner is grouped by domain behind its `ControlPlane` port** (D98):
  `control-plane/`, `connection/`, `sessions/`, `harnesses/`, `projects/`,
  `ticket-tools/`, `worktrees/`, each a Nest module, with `runner/` its entry.
  Every part reaches the API through `ControlPlane`
  (`control-plane/control-plane.port.ts`), never `HttpControlPlane`.

## Background work

Seven loops run inside the API (`@Interval`: the scheduler, the pull request
watch, the build sync, the answer listener, the plan implementation, the run
logs' retention, the domain events' replay) next to the queue's dispatcher, and two inside the
Runner (the run files' sweep, its reports to the API). **Every API loop that may
not overlap itself extends `PeriodicJob`** (`common/periodic-job.ts`, D101):
the job owns the guard and the catch; its `@Interval` method only calls
`runTick()`. **A loop that works once per organization with work extends
`TenantPeriodicJob`** (`tenancy/tenant-periodic-job.ts`, D192), as all six do:
it names itself (`loopName`), the organizations with work (`tenantsWithWork`),
one organization's step (`runIn`) and how a failure reads (`causeOf`), and the
job walks the organizations and writes the lines of a failure
(`follow-up/pull-request-watch.service.ts`). The domain events'
replay and the dispatcher coalesce instead (`dispatchAgain`). Each loop obeys
the same rules:

- **One owner per loop**, in the module whose state it advances, and one
  public method per tick that a test can call directly.
- **A tick never overlaps itself.** A tick still running when the next fires is
  skipped (`PeriodicJob`) or coalesced (`dispatchAgain`), never run twice in
  parallel.
- **A tick is idempotent.** Running it twice in a row changes nothing the
  second time: every write it makes is conditional on the state it read.
- **A tick never throws out of itself.** It logs one line with the loop's name
  and the cause, and the next tick tries again.
- **The interval is a named constant** in the module, and the node of the
  module says why it is that long.
- **Nothing a tick knows lives only in memory.** A cache in memory is allowed
  when it can be rebuilt from the database or the remote service; a decision is
  a row.
- **Loops or steps merged are compared on how they fail and what they cost**,
  before and after, not only on what each selects and does: what ends each
  one's tick, and how many calls each makes to a vendor per tick. Two loops
  merged into the pull request watch's two steps share a tick, so a code host
  failing as a whole in one step ends the other's share of it, and a read once
  asked per repository and cached on success is asked again at every
  repository while it fails — both found only by the review, once built.

## Child processes and agents

The Runner runs an agent CLI in the member's repositories, with their
logins. That is the most powerful thing this system does, and the API runs no
CLI at all.

- **Never a shell.** `execFile`/`spawn` with an argument array
  (`ProcessUtils`, `apps/runner/src/common/utils/process.utils.ts`). A prompt,
  a branch name or a path is an argument, never a substring of a command line.
- **The environment is built, not inherited.** A child process receives the
  variables it needs and nothing else. `{ ...process.env }` hands every agent
  whatever the service was started with.
- **Every process has a timeout and a stop.** Cancelling a run kills its
  process; a run that outlives `timeoutMinutes` is killed and marked failed.
- **What a process prints is untrusted input**, parsed at the edge
  (`claude-event-parser.utils.ts`) by a schema, line by line, and a line that
  does not parse is a log line, never an exception.
- **The harness stays behind `HarnessAdapter`.** No module outside
  `apps/runner/src/harnesses/` knows a CLI flag, a `stream-json` event or a
  settings file of a harness. A new harness is its descriptor under
  `HARNESS_DESCRIPTORS` (`HarnessDescriptorsModule`, the API), its
  adapter under `HARNESS_ADAPTERS` (`HarnessAdaptersModule`, the Runner) and its
  plug-in in `HARNESS_PLUGINS` (the API) — see "Ports and plug-ins";
  `HarnessRegistry<T>` does not change.
- **What the harness really reads is read in its own code, before choosing
  what to check.** A rule against what an agent may reach — a file it loads,
  an import it follows, a setting it merges — is chosen from the harness's code
  (its binary, its bundle), not from its documentation and the last trial: a
  rule chosen from those is passed one way after another — a case, a link, a
  folder's link, a folder it cannot list, a skip list reused, a folder outside,
  the files the harness really reads, a cache an allowance lands in —, and
  reading the harness's own code first shows each one before it is built.
  `ClaudeExternalImportsUtils` reads every file
  Claude Code may keep an import's approval in (`CLAUDE_CONFIG_FILES`), and
  `ClaudeFileRulesUtils` writes one rule in each of the places Claude Code reads
  it — its sandbox, its permissions, `claudeMdExcludes`.

## Stack facts that invalidate older habits

Verified against this repository, not remembered:

- **NestJS 12 is ESM-only, the app stays CommonJS.** `module`/`moduleResolution`
  `nodenext`, no `"type": "module"` in `apps/api/package.json`: Node ≥ 22.12 can
  `require()` ESM. TypeScript 6 requires `rootDir` (TS5011).
- **Jest cannot run this; Vitest does.** Testing a decorated class needs
  `unplugin-swc`, because esbuild cannot emit decorator metadata.
- **Prisma 7 needs a driver adapter.** Here it is `@prisma/adapter-pg`, on `pg`'s pool;
  the client is generated by the `prisma-client` generator into
  `src/generated/prisma` (ignored by git), and the CLI reads `prisma.config.ts`.
  Details in `references/database.md`.
- **PostgreSQL takes several writers at once** (D109). Every transaction is
  `PrismaTransactions.run`: `Serializable`, a conflict (`P2034`) retried whole
  after a pause (`503 BUSY_TRY_AGAIN` once the attempts are spent, D122),
  a `run` inside a `run` a part behind a savepoint. A failed statement aborts
  its transaction: catch a refusal around a part, never around a bare
  statement. NULLs sort last ascending and first descending, the reverse of
  SQLite: state `nulls` on a nullable column's order.
- **The development database is Docker Compose's** (`compose.yaml`, `npm run
  db:up`); the tests copy a template migrated once per run (`test/global-setup.ts`).
- **`incremental` and `deleteOutDir` disagree.** `nest build` deletes `dist/`
  but `tsc` keeps its build info beside `tsconfig.json`; the cache then claims
  files are built whose output is gone, and the build reports success while
  emitting nothing for them. `tsBuildInfoFile` belongs inside `dist/`.
- **Zod 4**, not class-validator: bodies, queries and params are validated by
  `ZodValidationPipe` with the module's validators. A refusal answers
  `REQUEST_REJECTED` with `z.prettifyError`'s summary (paths and rules, never the
  values received) and the issues.
- **Check the registry before pinning a dependency.** Read `dist-tags` and peer
  ranges; `latest` has been a release candidate before.

## Reference files

Read the file that matches the work before writing code — do not work from
memory of these topics:

- **`references/architecture.md`** — worked replacements for every row of the
  no-`if` table, the assertion helpers, the exception filter, strategies through
  the registry, events between contexts, and how to test what DI bought you.
- **`references/database.md`** — Prisma 7 on PostgreSQL, schema conventions,
  migrations on a database that holds the members' data, the constraints
  Prisma cannot express and how they get lost, transactions among many writers,
  JSON columns, reading data.
- **`references/security.md`** — the threat model of a local service: the
  browser as an attacker, credentials at rest and in use, child processes,
  agents and untrusted content, the MCP token, logs.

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
code, so `verify` runs after it. A change that also touched `apps/web` is
reviewed once, as one change.

## Definition of done

Before you call backend work finished, verify each of these and state which
ones you actually checked:

- [ ] `security-review` ran on the change first, and every finding ended
      fixed or asked
- [ ] `standards-review` ran on the change, and every finding ended fixed,
      recorded as a gap or asked
- [ ] the node that owns this area was read before the code was written
- [ ] that node is updated in this same change — including **Against the
      standards** — and `npm run docs:changed` passes
- [ ] the change lives in exactly one domain module, or the split is justified
- [ ] no `if` in a service, repository or domain file outside the allowlist
- [ ] no spread and no destructuring rest, in the sources or the tests: every
      field written by the method that owns its shape
- [ ] every dependency arrives through the constructor as an abstract token
- [ ] every invariant has a constraint or an atomic write behind it, and
      **every** statement that can reach that state carries the rule
- [ ] every input is parsed by a schema; every output is built by a mapper and
      typed by the module's contract; no Prisma row, model or enum crosses a
      boundary
- [ ] no `any`; no `unknown` or `never` except in a position the language or a
      framework dictates, each narrowed by a named schema
- [ ] services throw domain errors with a stable `code`; nothing constructs an
      `HttpException`
- [ ] the service decides something, or it is not there
- [ ] a unit test for every util and mapper, and one integration test against
      a real PostgreSQL database for anything with a constraint or a transaction
- [ ] a **concurrency** test (`Promise.allSettled` over N callers) for every
      claim, slot or uniqueness rule — a sequential test proves nothing about it
- [ ] a test for **every way a wait can end** — answered, stopped, timed out,
      its call or session closed —, not only for its answers: the exits are
      where a wait hangs or lets something through
- [ ] no test asserts behaviour its own double implements
- [ ] `npm run typecheck` ran after the specs were written, before `verify`:
      Vitest runs a spec without checking its types, so a spec green alone may
      still fail the gate
- [ ] a contract type changed (an interface, a request or an answer shared
      across files): its implementations, its test doubles and the specs that
      assert its values found with `grep` before the gate — a change of
      `VendorTextResponse` reaches `FakeVendors`, the double of `VendorHttpUtils`
      (`test/isolation/isolation-app.ts`), and `vendor-http.spec.ts`, which
      asserts its values
- [ ] a constructor or a port gained a parameter: `new X(` grepped in every
      package before the gate, not only the one it lives in — the API's
      integration tests (`runner-link.spec.ts`) build the Runner's
      `LocalRunner`, and only the whole typecheck finds them
- [ ] an interface gained a field: the literals that build it grepped in every
      package, by a field beside it (`serviceApiDir:`), not only `new X(` —
      the Runner's configuration is written whole by hand in the API's
      integration tests (`runner-link.spec.ts`) and in the Runner's session
      fixtures (`local-runner-fixtures.ts`), and a typecheck stopped at the
      first workspace never reaches them
- [ ] `npm run lint` passes, and a suppression the change made useless is
      pruned (`npm run lint:prune`, D165)
- [ ] a background loop extends `PeriodicJob` — `TenantPeriodicJob` when it
      works per organization — (or coalesces), is idempotent, cannot overlap
      itself, and never throws
- [ ] no vendor, harness or actor is named outside its plug-in or definition
- [ ] no secret in code, logs, run logs, prompts, error messages or a view
- [ ] **an end-to-end test** (`e2e/tests/*.spec.ts`, D131) written or changed
      for the flow the change passes through, driven as a person would in
      the browser — a refactor strengthens the test of the flow it touches —,
      watched failing with the change inverted, `npm run e2e` green, and
      its video watched against what the flow must do (`standards-review`,
      "Watch the videos"); a
      change of the Runner alone is the Runner's tests' (the stack starts none).
      `npm run e2e:changed` (in `verify` and the Stop hook) refuses a change of
      `apps/api/src`, `apps/api/prisma`, `apps/web/src`, `apps/admin/src` or
      `packages/ui/src` with no spec changed
- [ ] `npm run verify` passes
- [ ] the change is handed over for the person's review of the code, its
      commits split and their trees written, and nothing committed before
      they read it (`retro`, "Close")
