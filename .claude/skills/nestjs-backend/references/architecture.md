# Architecture — patterns and worked replacements

## The primitives that make the no-`if` rule practical

Branching does not vanish from a program; it gets **confined to named, tested
primitives** instead of being smeared across domain code. They live once, in
`src/common/`, and their bodies are never inlined again:

```ts
// common/assert.ts — throw as an expression, so `??` and `||` stay total
export function raise(error: Error): never {
  throw error;
}

// the allowlisted guard clauses; the refusal is a function, built only when it is thrown (D122):
// `new X()` built on every call that passes cost the API 2 to 3 % of its CPU
export function assertFound<T>(value: T | null | undefined, refusal: () => DomainError): T {
  return value ?? raise(refusal());
}

export function assertAffected(count: number, refusal: () => DomainError): void {
  if (count === 0) throw refusal();
}

// When saying *why* a write matched nothing costs a query: diagnose on the
// failure path only. The atomic statement already decided; the diagnosis is advisory.
export async function assertAffectedOr(count: number, diagnose: () => Promise<DomainError>): Promise<void> {
  if (count === 0) throw await diagnose();
}

// The refusal a rule table found, if any (see §4).
export function assertNoRefusal(refusal: DomainError | null): void {
  if (refusal) throw refusal;
}
```

They are plain functions, not an injected util: each is a `throw` made into an
expression, and a dependency on every class for one keyword would buy nothing.

The other half of the budget is the guard that leaves (D208): an early return when
there is nothing to do, which asks that one question and does nothing else.

```ts
// ❌ a loop that is an `if`: the reader looks for the many, and there is one
for (const planId of [ticket.planId].flatMap((id) => (id ? [id] : []))) {
  await this.plans.discard(viewer, planId);
}

// ✅ the guard, then the work
if (ticket.planId === null) {
  return;
}
await this.plans.discard(viewer, ticket.planId);
```

Any other `if` in a service is suspicious: these functions and this guard are the
budget.

## 1. Validation belongs to the validators, through the pipe

```ts
// ❌ the service re-validates, and refuses in HTTP words it should not know
if (actor.type !== 'resolver' && input.instances !== undefined && input.instances !== 1) {
  throw new BadRequestException(`The ${actor.name.toLowerCase()} runs as a single instance`);
}
```

```ts
// ✅ actors.validators.ts — what each actor type accepts is a table of schemas
const ACCEPTED: Record<ActorType, z.ZodType<UpdateActorConfigurationBody>> = {
  resolver: configurationBodySchema,
  triage: configurationBodySchema.extend({ instances: z.literal(1).optional() }),
  planner: configurationBodySchema.extend({ instances: z.literal(1).optional() }),
  publisher: configurationBodySchema.extend({ instances: z.literal(1).optional() }),
};
```

```ts
// actors.controller.ts — the edge parses; the service receives what is already true
@Patch(':type/configuration')
updateConfiguration(
  @Param('type', new ZodValidationPipe(actorTypeSchema)) type: ActorType,
  @Body() body: unknown,                              // framework position: narrowed on the next line
): Promise<ActorView> {
  return this.actors.updateConfiguration(type, ACCEPTED[type].parse(body));
}
```

The rule "only the resolver has several instances" now exists once, as data,
and adding an actor type does not compile until somebody states what it
accepts. A body parse failure becomes `400 REQUEST_REJECTED` in the filter, with
the issues logged — never `z.prettifyError` as the answer's `message`.

## 2. Ownership belongs in the `where` clause

An agent calls `update_ticket` through MCP with a ticket key. The run token
already says which project and which slot it is. Fetching the ticket and then
comparing its slot is two steps, and the object is in memory before the check:

```ts
// ❌ read, compare, write
const ticket = await this.findByKey({ projectId, key });
if (!ticket || ticket.slot !== slot) throw new NotFoundException(...);
await this.prisma.ticket.update({ where: { id: ticket.id }, data: patch });
```

```ts
// ✅ one statement that can only match a row this run may change
const { count } = await this.prisma.ticket.updateMany({
  where: { projectId, key, slot, status: { notIn: [...CLOSED_STATUSES] } },
  data: patch,
});
assertAffected(count, () => new TicketNotHeld(key));
```

One error covers "not tracked", "held by another resolver" and "already
closed". That is a feature: an agent learns nothing about the others' work by
probing keys. The distinction is logged server-side.

## 3. Claims belong to a constraint or a conditional write

**One active run per slot and project.** `enqueue` once read, then created:

```ts
// ❌ two callers read "nothing pending" in the same instant, and both create
const pending = await this.prisma.run.findFirst({ where: { projectId, actorId, slot, status: { in: ACTIVE } } });
if (pending) continue;
created.push(await this.prisma.run.create({ data: { projectId, actorId, slot, trigger } }));
```

PostgreSQL supports partial indexes, so the database can hold the rule for every
statement that inserts a project session — the scheduler, **Run now**, a
follow-up:

```sql
-- prisma/migrations/<timestamp>_<name>/migration.sql (hand-written)
CREATE UNIQUE INDEX "runs_one_active_per_slot_key" ON "runs"("actor_id", "slot", "project_id")
WHERE "status" IN ('queued', 'running')
  AND "project_id" IS NOT NULL
  AND "plan_ticket_id" IS NULL
  AND "review_ticket_id" IS NULL;
```

Which runs the index covers is itself the rule, and it is a decision: sessions
on a plan ticket or a follow-up deliberately queue behind each other on the
least busy resolver, so they are outside it. Writing the predicate forces that
decision to be stated once, in SQL, instead of being implied by which
`findFirst` each enqueue path happens to carry.

```ts
// ✅ runs/prisma/prisma-run-lifecycle.repository.ts — insert, and let the index refuse
async createOnFreeSlot(run: NewRun): Promise<QueuedRunView | null> {
  return this.create(run).catch((error: unknown) =>
    this.errors.isUniqueViolation(error) ? null : Promise.reject(error),   // busy: skipped, not an error
  );
}
```

`PrismaErrorsUtils` (`prisma/utils/prisma-errors.utils.ts`) is the one reader
of Prisma's error codes; a repository asks it which constraint refused, and
rethrows anything else. On a table with two unique indexes, read which one
refused, not just the code, or a different collision is swallowed as "busy".

**Re-claiming a closed ticket.** The unique `(organization, key)` row decides a first
claim. A second claim, of a ticket that came back to To Do, must be just as
atomic:

```ts
const { count } = await this.prisma.ticket.updateMany({
  where: { projectId, key, status: { in: [...CLOSED_STATUSES] } },
  data: { slot, status: 'in_progress', branch: null, pullRequestId: null, lastCommentSeen: null, notes: null },
});
await assertAffectedOr(count, () => this.whyNotClaimable({ projectId, key }));
```

Exactly one of two resolvers matches the closed row; the other gets the
diagnosis — "held by resolver 2" — computed after the fact.

## 4. Explaining a refusal from a table

When several conditions guard one write, build the statement and its
explanation from the same rows, so a term cannot exist in one and be missing
from the other:

```ts
// runs/utils/startable.utils.ts — the table is data beside the class that reads it
const STARTABLE: readonly StartRule[] = [
  { where: { status: 'queued' },          holds: (r) => r.status === 'queued',     refusal: () => new RunNotQueued() },
  { where: { blockedReason: null },       holds: (r) => r.blockedReason === null,  refusal: (r) => new RunBlocked(r.blockedReason) },
];

export const startableWhere = (id: string) => ({ id, AND: STARTABLE.map((rule) => rule.where) });
export const whyNotStartable = (run: RunState) => STARTABLE.find((rule) => !rule.holds(run))?.refusal(run) ?? new RunNotFound(run.id);
```

## 5. State transitions belong to an exhaustive table

```ts
// runs/utils/run-transition.utils.ts
const ALLOWED: Record<RunStatus, readonly RunStatus[]> = {
  queued:    ['running', 'cancelled'],
  running:   ['succeeded', 'failed', 'cancelled'],
  succeeded: [],
  failed:    [],
  cancelled: [],
};

export function assertTransition(from: RunStatus, to: RunStatus): void {
  if (!ALLOWED[from].includes(to)) throw new IllegalRunTransition(from, to);
}
```

Write the transition as one conditional statement — `where: { id, status: { in:
from(to) } }` — so the table is enforced by the row, not by a read before it.
`Record<RunStatus, …>` is the point: add a status to the enum and the **build
fails** until its transitions are declared. The same table shape owns
`TicketStatus` and `PlanStatus`.

## 6. A derivation is a table, not a pyramid

Where a planned ticket is depends on its key, its withdraw, its resolvers'
ticket, its last session and its blockers, in a fixed order. The order *is* the
rule, so it is data:

```ts
// plans/implementation/utils/implementation-state.utils.ts — first rule that holds wins; the last always holds
const RULES: readonly (readonly [
  (input: ImplementationInput, waiting: boolean) => boolean,
  (input: ImplementationInput) => ImplementationState,
])[] = [
  [(input) => !input.ticketKey, () => 'draft'],
  [(input) => input.withdrawn, () => 'cancelled'],
  // …
  [hasActiveRun, activeRunState],
  [(input) => input.lastRunStatus !== null, () => 'failed'],
  [(input) => !input.requested, () => 'not_requested'],
  [(_input, waiting) => waiting, () => 'waiting'],
  [() => true, () => 'ready'],
];
```

It is pure, it takes facts rather than rows, and its unit test is a table of
inputs and outputs a reviewer can read in one screen.

## 7. Behaviour variants belong to a strategy resolved by DI

The harness is the model for this repository. A harness is told twice (D96):
the API schedules on its **descriptor** and runs no CLI; the Runner runs it
through its **adapter**. Both are resolved by key, each by its own process's
copy of one generic registry (the Runner imports nothing of the API, and the
protocol holds no code):

```ts
// apps/api/src/harnesses/descriptors/harness-registry.ts, and its copy apps/runner/src/harnesses/harness-registry.ts
// — what a process knows of each harness, by key: the harness specialisation of common/registry.ts
export abstract class HarnessRegistry<T extends { readonly key: string }> extends Registry<T> {
  protected constructor(harnesses: readonly T[]) {
    super(
      harnesses,
      (harness) => harness.key,
      (key) => new HarnessAdapterMissing(key),
    );
  }
}

// apps/runner/src/harnesses/harness.port.ts — an abstract class, so it is also the token's type
export abstract class HarnessAdapter implements HarnessAdapterShape {
  abstract readonly key: string;
  abstract check(input: HarnessCheckInput): Promise<HarnessCheckResult>;
  abstract prepare(spec: HarnessRunSpec): Promise<HarnessInvocation>;
  abstract createParser(): HarnessEventParser;
  // …
}

// apps/runner/src/harnesses/harnesses.constants.ts
export const HARNESS_ADAPTERS = Symbol('HARNESS_ADAPTERS');

// apps/runner/src/harnesses/harness-adapters.ts — the harnesses the Runner can run
@Injectable()
export class HarnessAdapters extends HarnessRegistry<HarnessAdapter> {
  constructor(@Inject(HARNESS_ADAPTERS) adapters: readonly HarnessAdapter[]) {
    super(adapters);
  }
}
```

```ts
// apps/runner/src/harnesses/harness-adapters.module.ts — a second harness is one class and one line here
providers: [
  ClaudeHarnessAdapter,
  { provide: HARNESS_ADAPTERS, useFactory: (claude: ClaudeHarnessAdapter) => [claude], inject: [ClaudeHarnessAdapter] },
  HarnessAdapters,
],
```

The API's side is the same shape over `HarnessDescriptor`: `HarnessDescriptors`
(`apps/api/src/harnesses/descriptors/harness-descriptors.ts`), provided under
`HARNESS_DESCRIPTORS` by `HarnessDescriptorsModule`, the API's alone. What the
two halves must agree on — the key, what a harness guarantees, how its servers
are named — is in the Runner's protocol (`apps/runner/src/protocol/harnesses/`),
and a spec of the API (`claude-harness-pair.spec.ts`) holds descriptor and
adapter together. Neither registry names a concrete harness, and no existing file grows a
branch when Codex arrives: it is one descriptor, one adapter and the API's
plug-in (`harnesses/codex/codex.plugin.ts`, one line of `HARNESS_PLUGINS`, D105).

The vendors are the same shape over a generic `Registry<T>`
(`apps/api/src/common/registry.ts`): each plug-in lists its adapters by
port, `ConnectorsModule.forPlugins(CONNECTOR_PLUGINS)` provides them under
`CODE_HOSTS`, `TICKET_TRACKERS` and `CI_PROVIDERS`, and the service of each
port resolves one by key (`TicketTrackersService`: `new Registry(trackers,
(tracker) => tracker.kind, (kind) => new TrackerAdapterMissing(kind))`).

A closed set of ways inside one module is the same idea without a registry:
one `*.strategy.ts` per case and a `Record` the compiler proves total
(`WorktreeListingService.layouts: Record<WorktreeLayout,
WorktreeLayoutStrategy>`, the Runner).

## 8. Error mapping belongs to one exception filter

```ts
// common/filters/domain-exception.filter.ts — a module's errors say what kind of refusal
// they are; only this table knows what that is in HTTP
const STATUS: Record<DomainErrorKind, HttpStatus> = {
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
  rejected: HttpStatus.BAD_REQUEST,
  forbidden: HttpStatus.FORBIDDEN,
};
```

The filter reads the error's kind (anything else is 500), logs the cause, and
answers `{ code, message }`. The common module never imports a feature module's
errors: a new error is a class with a kind, and the filter does not change. The
pipe's refusal is `400 REQUEST_REJECTED`, with the issues.
A Prisma error that escaped a repository is a bug in that repository — it
becomes `500 INTERNAL`, logged with its code and target, never echoed.

## Service anatomy

```ts
// projects/projects.service.ts
@Injectable()
export class ProjectsService {
  constructor(
    private readonly projects: ProjectRepository,       // abstract token
    private readonly mapper: ProjectMapper,
    private readonly settings: SettingsService,         // another module's export
    private readonly trackers: TicketTrackersService,   // a port's registry: no vendor named
    private readonly rules: ProjectRulesUtils,          // the rule tables
    // …
  ) {}

  // a table instead of a branch on the source
  private readonly moves: Record<ProjectsSource, (owner: OwnerRef) => Promise<void>> = {
    folder: (owner) => this.projects.moveToFolder(owner),
    code_host: (owner) => this.projects.moveToCodeHost(owner),
  };

  // one public method per use case, named for the use case
  async getRecord(owner: OwnerRef, id: string): Promise<ProjectRecord> {
    return assertFound(await this.projects.findRecord(owner, id), () => new ProjectNotFound(id));
  }
}
```

What a service must **not** contain: HTTP types, Prisma types, `if` chains,
SQL, `process.env`, `new` of a collaborator, a CLI flag, a vendor's field
name, a vendor's client. A method that only forwards to the repository is no
use case: inside the module the caller injects the repository; across modules
it goes to the `<concept>-queries.service.ts`.

## Cross-module communication

- **Synchronous, you need the result:** import the other module and inject its
  **exported service** — its `<concept>-queries.service.ts` for a read
  (`RunQueriesService`, `TicketQueriesService`, `TriageScheduleQueriesService`).
  Never its repository, never `PrismaService`.
- **The other module must not know you:** an event. `RunEventsService` is the
  model — the runtime publishes `RunFinished`, Planning registers a listener,
  and `runs/` never imports `plans/`. That direction is in `CONTEXT.md`'s
  context map; an import that reverses it is a design error, not a shortcut.
- **Emit after the row is written.** A listener that reads the run must find it
  finished. Emitting before the write — or inside a transaction that can still
  roll back — announces something that did not happen.
- **A listener failing does not fail the publisher.** Each listener catches and
  logs its own failure; the run is still finished.
- **A circular dependency is a design error.** No `forwardRef`. Either one
  module owns the concept and the other consumes it, or the shared part belongs
  in a third module both depend on.

## Background loops, concretely

```ts
// follow-up/pull-request-watch.service.ts — the guard and the catch are PeriodicJob's,
// the walk of the organizations and the lines of a failure TenantPeriodicJob's
@Injectable()
export class PullRequestWatchService extends TenantPeriodicJob {
  protected readonly loopName = PULL_REQUEST_WATCH;
  protected readonly logger = new Logger('PullRequestWatchService');
  // …constructor: its collaborators, then super()

  @Interval(PULL_REQUEST_WATCH, PULL_REQUEST_WATCH_MS)
  watch(): Promise<void> {
    return this.runTick();                    // skipped while the previous tick still runs
  }

  protected tenantsWithWork(): Promise<TenantRef[]> {
    return this.tickets.tenantsToSync();      // the organizations with work, one statement
  }

  protected async runIn(tenant: TenantRef): Promise<void> {
    // every write inside is conditional on what it read
    await this.walk.walk(await this.tickets.toSync(tenant), (repository) => this.visit(repository));
  }

  protected causeOf(error: unknown): string {
    return this.errors.messageOf(error);      // a credential refused never gets here: it ends
  }                                           // its member's share in the walk (endingAlone)
}
```

The `if (this.running)` lives once, in `common/periodic-job.ts` — the
scheduling edge, which the no-`if` rule allows —, and the walk of the
organizations, each isolated from the next, once in
`tenancy/tenant-periodic-job.ts`; the decisions are in `runIn` and below,
where it does not. A new loop is one class, its name and one interval constant
(D101, D192).

## Testing — what DI actually bought you

```ts
// test/domain-events/domain-events.spec.ts — a fake is a class implementing the contract, not a mock framework
class InMemoryDomainEventRepository extends DomainEventRepository { /* the rows, read by id as the table is */ }
```

- **Unit tests** cover the utils, the mappers and use cases against fakes: fast, no
  database, no mock of `PrismaClient` (mocking Prisma tests your mock, not your
  query). Tests live in `apps/api/test/<module>/`, mirroring `src/`.
- **Vitest with `unplugin-swc`** to test anything decorated: esbuild cannot
  emit decorator metadata, and Nest's DI depends on it.
- **Integration tests** are mandatory for anything with a constraint, a
  transaction, a raw statement or a conditional write: a fresh database per
  suite, a copy of the template the global setup migrated once with `prisma
  migrate deploy`, the real repository. Never the database `npm run dev` uses.
- **Concurrency tests are mandatory for every claim.** A sequential test proves
  nothing about the rule it is named after:

```ts
const results = await Promise.allSettled(
  Array.from({ length: 10 }, () => queue.enqueue({ projectId, actorType: 'triage', trigger: 'manual' })),
);
expect((await runs.findActive({ actorType: 'triage', slot: 1, projectId }))).toHaveLength(1);
```

- **The edge is tested over the edge.** A controller's error-to-status mapping
  is asserted over HTTP (`supertest` on the Nest app), an MCP tool's through the
  MCP server with a run token — the status and the body, not that a method was
  called.
- **Prove a new test can fail.** Break the rule it is named after, watch it go
  red, restore it.
