# Database — PostgreSQL + Prisma 7

The database is the only component that can enforce an invariant while the
queue, six background loops, every agent through MCP and the dashboard write at
once — and since PostgreSQL (D109), they truly write at once. Treat the schema as
production code: reviewed, migrated, tested.

It is also **the person's data**, and online the organization's. There is no
staging copy: every migration written here runs, at the next `npm run dev` or
`npm start`, against the database that holds their credentials, their plans and
the history of every run.

## Prisma 7 on PostgreSQL, as configured here

```prisma
generator client {
  provider     = "prisma-client"            // not "prisma-client-js"
  output       = "../src/generated/prisma"  // inside src/ so tsc compiles it; ignored by git
  moduleFormat = "cjs"                      // the app stays CommonJS
}

datasource db {
  provider = "postgresql"                   // no url here: prisma.config.ts gives it
}
```

- **A driver adapter is mandatory at runtime.** `PrismaService` builds
  `new PrismaPg({ connectionString: config.databaseUrl, max: config.databasePoolSize })`
  — `pg`'s pool, `TILLERLY_DATABASE_POOL_SIZE` connections (20 by default, D122);
  bare `new PrismaClient()` throws.
- **Relations are read with a join** (`previewFeatures = ["relationJoins"]`, D122): a nested `select` is
  one statement, not one per relation. Count what a request sends with the statement budget spec,
  never assume it.
- **`DATABASE_URL` is required**, in development too, and lives in
  `apps/api/.env` beside the password Compose reads (D113). The CLI reads
  `prisma.config.ts`, which loads that file as the service does — on purpose, so
  the CLI and the service open the same database. That is also why
  `prisma migrate dev` is dangerous here: see below.
- **The development database is Docker Compose's** (`compose.yaml`: Postgres 18,
  the volume `db-postgres`, `127.0.0.1:5432`). `npm run db:up` starts it, and
  `npm run dev` and `npm run verify` begin with it.
- **`npm install` runs `prisma generate`** (`postinstall`), and `npm run dev` /
  `npm start` run `prisma migrate deploy` before the app starts.
- **No field references.** Comparing two columns of one row is not expressible
  in the typed API; use one parameterised `$executeRaw` tagged template.

## PostgreSQL facts that change the usual advice

- **Many writers at once, and every transaction `Serializable`** (D111). Every
  transaction is `PrismaTransactions.run`: what it read still holds when it
  commits, or PostgreSQL refuses it (`P2034`) and `run` runs it again, whole,
  after a random, growing pause, up to eight times; the last conflict answers
  `503 BUSY_TRY_AGAIN` with `Retry-After` (D122). A unit of work that reads a
  missing row of a small table, then inserts, conflicts with its neighbours:
  keep what it reads to its keys. A statement outside a transaction is atomic
  on its own: a
  conditional `updateMany` re-reads its `where` on the row it waited for.
- **A failed statement aborts its transaction**: every statement after it is
  refused (`25P02`) until the rollback. A refusal you read as an answer inside a
  transaction is caught around a part of it — a `run` inside the `run`, behind a
  savepoint —, never around a bare statement.
- **Enums are PostgreSQL's own types**: the database refuses a value outside
  them, whoever writes it. An `ORDER BY` an enum follows the order its values are
  declared in, not the alphabet.
- **NULLs sort the other way from SQLite**: last ascending, first descending.
  An order on a nullable column states `nulls`, or filters them out.
- **Text sorts by the database's collation** (`en_US.UTF-8`), not byte by byte;
  `contains`, `startsWith` and `equals` are case-sensitive unless `mode:
  'insensitive'` says otherwise.
- **Partial indexes exist** (`CREATE UNIQUE INDEX … WHERE …`) and are the tool
  for "at most one active X per Y". **A rule several rows hold** is a PL/pgSQL
  trigger that locks the parent row first (`FOR NO KEY UPDATE`, which leaves
  the children's foreign keys free), so that two writers breaking it together
  run one after the other, then **locks the rows it counts on** (`FOR SHARE`):
  a `Serializable` snapshot read without a lock trusts a row a Read Committed
  write changed meanwhile.
- **Partial indexes are written by hand**, and Prisma leaves them alone only
  while `schema.prisma` turns on no `partialIndexes` preview: with it, the next
  migration drops every one Prisma was not told of.
- **Foreign keys are always on.** `onDelete` is therefore a decision: `Cascade`
  when the child means nothing alone (a run's logs), `SetNull` when the child
  outlives its parent (a run after its plan ticket is deleted), `Restrict` when
  deletion must fail loudly. Never the default by omission.

## Schema conventions

```prisma
model TriageSchedule {
  id            String             @id @default(cuid())
  projectId     String             @map("project_id")
  memberId      String             @map("member_id")
  enabled       Boolean            @default(false)
  intervalHours Int                @map("interval_hours")
  nextRunAt     DateTime?          @map("next_run_at") @db.Timestamptz(3)
  createdAt     DateTime           @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime           @updatedAt @map("updated_at") @db.Timestamptz(3)
  project       Project            @relation(fields: [projectId], references: [id], onDelete: Cascade)
  member        Member @relation(fields: [memberId], references: [id], onDelete: Cascade)

  @@unique([projectId, memberId])
  @@index([enabled, nextRunAt])
  @@map("triage_schedules")
}
```

- **`snake_case` in the database, `camelCase` in TypeScript**, through `@map`
  and `@@map`, on every column and table. A field renamed in TypeScript keeps
  its column name unless a migration renames it (`followUpTicketId` is still
  `review_ticket_id`) — say so in a comment on the field.
- **`cuid()` ids**, never an autoincrement exposed in a URL or a tool.
- **Every `DateTime` is `@db.Timestamptz(3)`**: an instant, whatever the server's
  time zone.
- **`createdAt` / `updatedAt` on every table** a human or an agent writes.
- **A JSON value is `Json` (`jsonb`)** with a comment stating its shape, one zod
  schema for it, and one reader in the mapper of the table
  (`JsonUtils.parseValue`). A list of rows is a table, not a JSON array: each
  row its item and its `position`, read back `orderBy: { position: 'asc' }`
  (`adr_tags`, `plan_question_options`, `run_permission_denials`,
  `harness_report_servers`). A JSON column read in two modules has
  two shapes.
- **Money is never a float.** A cost is an integer of the smallest unit its
  source reports, converted for display only. Summing floats of cents drifts,
  and the dashboard's totals are sums.
- **A default has one home**: the column's `@default()`, or — for the rows the
  service creates on first start — the definition or the plug-in that declares
  them (an actor's `profile`, a connector plug-in's catalogue rows, a harness
  plug-in's `models`). The code asks the row; a
  `?? 60` at a reader is a second statement of the same rule.
- **No soft-delete flag** unless a real requirement asks for it; if one must
  exist, it goes in every `where` of the repository, which is exactly why it
  belongs behind a repository.

## Constraints Prisma cannot express — and how they get lost

`CHECK` constraints, partial unique indexes and triggers are hand-written SQL in
a migration created empty, or appended to Prisma's draft:

```bash
npm run db:migrate -w @tillerly/api -- --create-only --name one_session_per_slot
```

```sql
CREATE UNIQUE INDEX "runs_one_active_per_slot_key" ON "runs"("actor_id", "slot", "project_id")
WHERE "status" IN ('queued', 'running')
  AND "project_id" IS NOT NULL
  AND "plan_ticket_id" IS NULL
  AND "review_ticket_id" IS NULL;
```

Prisma leaves them alone: `prisma migrate diff` drafts no `DROP` for a rule it
does not model (checked on 7.10.0). They get lost another way — **a migration
that drops and recreates a table, or a column a rule names**, from
`schema.prisma`, which knows nothing of the hand-written SQL: the `DROP` takes
the partial index, the `CHECK` and the trigger with it, silently.

So, for every hand-written rule:

- it is listed, with its SQL, in the `persistence` node of `documents/`;
- an integration test asserts that it refuses, by its name
  (`test/integration/constraints.spec.ts`) — which is the only thing that
  notices it has gone;
- every migration that drops or retypes its table or one of its columns
  writes it again, in the same migration.

A refusal reaches the code in Prisma's words, read in one place,
`PrismaErrorsUtils`: a unique violation is `P2002` and names its index
(`isUniqueViolationOf`); a foreign key, `P2003`; a trigger's `RAISE EXCEPTION
'<message>'`, `P2039` with its message (`isTriggerRefusal`).

## Migrations on a database that holds data

- **`npm run db:migrate` runs `prisma migrate dev` against the database the
  app uses**, because `prisma.config.ts` reads the same `DATABASE_URL` as the
  app; it also makes and drops a shadow database on the same server. When it
  detects drift it offers to **reset** — to drop every table. Before running it,
  copy the database (`CREATE DATABASE tillerly_db_copy TEMPLATE tillerly_db_postgres`, with the service
  stopped) and point `DATABASE_URL` at the copy.
- **`prisma migrate deploy` is the only command that touches a database with
  data**, and it already runs on `npm run dev` and `npm start`.
- **`prisma db push`** — never; it skips the migration history the next start
  depends on.
- **Never edit a migration that has been applied anywhere.** Every installation
  of this tool has applied it. Write a new one.
- **A destructive change goes through expand and contract**, across releases:
  add the new column → backfill → read the new → stop writing the old → drop
  the old. A rename in one migration is a failed start on an installation that
  had rows the backfill did not foresee.
- **A backfill is part of the migration**, in SQL, and safe on an empty table
  and on a table with years of runs.
- **Read every generated migration before committing it.** Look for a table or
  a column dropped or retyped and an enum redefined (`CREATE TYPE "<enum>_new"`,
  which `standards-review`'s scan points at), and for a `NOT NULL` column
  without a default on a populated table.

## Transactions

```ts
// in a repository: its own writes, all or nothing
await this.transactions.run(async () => {
  const tx = this.transactions.client();
  await tx.planQuestion.updateMany({ where: { planId, status: 'open' }, data: { status: 'withdrawn' } });
  await tx.planQuestion.createMany({ data: rows });
});
```

- **Every transaction is `PrismaTransactions.run`** (D113), never
  `this.prisma.$transaction`: the isolation and the retry are in one place. A
  service whose use case writes the tables of several modules runs them in
  `Transactions.run`, and each module's repository joins it through
  `PrismaTransactions.client()`.
- **Write through `client()`**. A statement on `this.prisma` inside `run` runs
  on another connection of the pool, outside the transaction: it does not see
  its rows, and it waits for a row the transaction locked.
- **Nothing but the database inside a transaction**: no Jira or Bitbucket call,
  no harness process, no file written. A conflict runs the whole work again, so
  anything else would run twice; and a transaction holds its locks until it
  commits. Do the external work first, or after commit (the outbox drains
  after it).
- **The statements of one transaction run one after the other**: no
  `Promise.all` of parts, whose savepoints would interleave.

## Concurrency

- **A claim is a conditional write.** `updateMany({ where: { id, status: … } })`,
  then `assertAffected`. Exactly one caller matches. See
  `architecture.md` §3.
- **Uniqueness is an index, and its collision has one named reader** in the
  repository that maps `P2002` *on that constraint* to a domain outcome
  (`PrismaErrorsUtils.isUniqueViolationOf(error, index)`). Reading only the
  error code swallows a collision on a different index.
- **A rule several rows hold is held for all writers at once**: a trigger that
  locks the parent row, or a `Serializable` transaction — and a test that runs
  the writers at once, in transactions that stay open together, which fails
  without the lock.
- **Optimistic locking** for edit races the human cares about (two tabs editing
  a plan draft): an `updatedAt` or `version` in the `where`, then
  `assertAffected` → `409`.
- **Memory is not a lock.** A `Set` of busy slots protects one process for as
  long as it lives; the row protects the invariant.

## Reading data

- **Always `select` explicitly**, with the `select` declared in the mapper beside
  the function that reads it, and every row leaving the repository through that
  mapper. A default-everything query is how a `secret` column ends up in a view
  the day someone adds it.

```ts
const row = await this.prisma.credential.findUnique({
  where: { id },
  select: { id: true, label: true, username: true, hint: true, expiresAt: true },   // never `secret`
});
```

- **N+1:** never `await` inside a loop over rows, and never a `Promise.all` of
  one query per row when one `findMany({ where: { id: { in: ids } } })` plus a
  `Map` answers it. The dashboard polls every few seconds; a query per slot per
  poll is load the database pays for all day — and a `Promise.all` of them takes
  a connection of the pool per row, so every other request waits (the list of
  plans did, D122). A hot request has its case in the statement budget spec
  (`apps/api/test/budget/statement-budget.spec.ts`): its count does not grow
  with its rows.
- **A batch is one write**: `createMany` (with `skipDuplicates` for a rule a
  unique index holds), never an `upsert` per row — `upsert` is three
  statements (a Runner's log lines, D122).
- **Cursor pagination** for every list that grows with time
  (`PaginationUtils`, `common/utils/pagination.utils.ts`: `before`,
  `take: size + 1`, newest first with a stable tiebreaker).
- **Aggregate in the database** (`count`, `groupBy`, `_sum`), not by fetching
  rows and reducing in Node.
- **Index for the query you run**: equality columns first, then the sort
  column. Every foreign key used in a filter has an index.

## Raw SQL

```ts
// ✅ parameterised by the tagged template
await this.prisma.$executeRaw`UPDATE runs SET status = 'cancelled' WHERE id = ${id} AND status = 'queued'`;

// ❌ never — string interpolation is SQL injection
await this.prisma.$executeRawUnsafe(`UPDATE runs SET status = 'cancelled' WHERE id = '${id}'`);
```

`$queryRawUnsafe` and `$executeRawUnsafe` are banned, with one exception: the
savepoints of `PrismaTransactions` (`SAVEPOINT part_<n>`, a constant and a
counter, no input). A dynamic identifier goes through an allowlisted `Record`,
never through the input.

## Operations

- **The backup is the database and, apart from it, the two keys**: `secret.key`
  in the data directory encrypts the members' credentials, `TILLERLY_TOKEN_KEY` in
  `apps/api/.env` keys the hashes of the secrets the API checks (D95). A copy of
  the database without the keys holds credentials nobody can read, which is the
  point — and restoring one without the other loses every credential. Online,
  the database's backups are the operator's (D110).
- **The database's password is a secret too** (`TILLERLY_DATABASE_PASSWORD`,
  `DATABASE_URL`, in `apps/api/.env`, D113): never printed, never in a view or a
  log. No agent session reads a `.env`: a session reaches `127.0.0.1`, where the
  development database listens.
- **The data directory is the person's only**: created `0700`, the key
  `0600`. Nothing in the service widens them.
