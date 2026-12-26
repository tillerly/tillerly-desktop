# Tillerly — working rules

An npm-workspaces monorepo that runs on the person's own machine, on
`127.0.0.1`: `apps/api` is a NestJS 12 + Prisma 7 + PostgreSQL service that
schedules AI agents and runs no CLI, `apps/runner` is the Runner, the NestJS
process on a member's machine that runs their sessions — it stands alone, imports
nothing of another package, and owns the **protocol** (`apps/runner/src/protocol/`,
zod and types only: the wire between the two), the one part of it the API and the
dashboard import (D96); generic code is each package's own copy —, `apps/desktop`
is Tillerly Desktop (D200): the application that carries the Runner and the API in one installer, its
shell, its window, the services it installs and the bridge it gives the dashboard, a client of the
API's contracts and of the protocol like the dashboard, speaking to the Runner through its control
socket, and
`apps/web` is the React 19 + Vite 8 + shadcn/ui dashboard, which the API never serves (D106), `apps/admin`
the control panel, the super admin's app served under `/admin` at the dashboard's origin, and
`packages/ui` (`@tillerly/ui`) the interface both install (D178). Who may import whom is checked by
`npm run boundaries`. Code, file names and comments are in **English**. Every
word on screen comes from an i18next bundle, **English first**, and the words are
those of `CONTEXT.md`.

## Six documents, six jobs. Read the right one.

| Question | Where | |
|---|---|---|
| What is this tool, for the person using it? | [`README.md`](README.md) | a presentation anybody can read; its use is documented at [tillerly.dev/docs](https://tillerly.dev/docs/) (D209) |
| What do the words mean, and what was decided? | [`CONTEXT.md`](CONTEXT.md) | bounded contexts, ubiquitous language, aggregates, decisions |
| What does the code do, feature by feature? | [`documents/GRAPH.md`](documents/GRAPH.md) | one node per feature, every package |
| How does it work, flow by flow, for the people who decide the product? | [`guides/`](guides/README.md) | a story per flow, linking to the nodes, never copying them |
| How must code be written here? | [`.claude/skills/`](.claude/skills/) | `nestjs-backend`, `react-frontend`, and `standards-review` that checks a change against them |
| What must the dashboard look like? | [`design/dashboard/`](design/dashboard/README.md) | the designer's screens, principles and tokens (D145) |

They do not overlap, deliberately. A fact in two of them goes stale in one.

## 1. Read the graph before you write code

**Start at [`documents/GRAPH.md`](documents/GRAPH.md)** — its table of every
node and what it owns ([`documents/generated/graph.md`](documents/generated/graph.md)),
and "Entry points" maps a page, an MCP tool or a background loop to its node.

1. Find the node that owns what you are changing; read it, then the nodes its
   generated file (`documents/generated/<node>.md`) names under **Depends on**.
2. A feature node covers **every package**: the page, the endpoints behind it and what the
   Runner does for it.
   For any request, the API's controller and its contract are the authority —
   never a shape restated in `apps/web`, which is what somebody believed last time.
3. Read the node's **Against the standards** before copying any pattern from
   the code around it.

## 2. Update the documents in the same change

**Every change to code updates the nodes that describe it, in the same
change.** A stale document is worse than a missing one, because it is believed.

- the prose, wherever it now describes something no longer true;
- a file added, moved or removed: the comment above its first export says what
  the file is for — its row in the node's generated file (D190) —, then `npm run docs:write`;
- the **Gotchas**, if you hit one worth the next person knowing;
- **Against the standards**, if you closed a gap or opened one;
- `documents/graph.json` — a new file needs an owning node's `code`, a new node
  needs an entry and its edges (`GRAPH.md`'s table and diagram are generated);
- `scripts/commands.json` — a script added to `package.json` needs its sentence;
- `CONTEXT.md` when a term, an invariant or a decision changed;
- `README.md` when what the tool is, needs or works with changed, `CONTRIBUTING.md` when how it runs
  from a checkout did (D209);
- the guide under `guides/` that tells a flow the change altered.

This is checked, not trusted:

```bash
npm run docs:write    # writes documents/generated/ from graph.json, the code and the commands
npm run docs          # structure: nodes, edges, links, coverage, every row, the generated files current
npm run docs:changed  # the above, plus: did the nodes move with the code?
```

The same check runs when every session ends (the Stop hook of
`.claude/settings.json`, beside `e2e:changed`, §4), whatever the session wrote: the working tree is shared,
and the hook refuses to let a session end while code has moved and its nodes have
not, whoever moved it. If a change truly altered nothing a node
describes — a rename, a formatting pass — say so in your reply; do not edit a
document just to satisfy the check.

## 3. The standards describe the target, and the code is behind them

**How** to write code is in two skills. Invoke the one for the app you touch,
for any non-trivial work and for any review — **before the first edit**, never after the code is
written:

- [`.claude/skills/nestjs-backend/`](.claude/skills/nestjs-backend/SKILL.md) — `apps/api`, `apps/runner`, `apps/desktop`
- [`.claude/skills/react-frontend/`](.claude/skills/react-frontend/SKILL.md) — `apps/web`

Both end every change the same way: when the code is written, they invoke
`security-review` on the change first, and have what it finds fixed or asked;
then
[`.claude/skills/standards-review/`](.claude/skills/standards-review/SKILL.md),
which scans the change, reads it against them, and has what it finds fixed,
recorded as a gap or asked — before the gate.

They state the code **as it must be**. Most of the existing code predates them,
and aligning it is planned work, tracked node by node under **Against the
standards**. New code follows the skills; code you touch moves towards them
when the step is small and mechanical, and is recorded as a gap when it is not.
Never justify a shape by "the file next to it does it".

The rules a review rejects a change for, before any other:

| `apps/api`, `apps/runner`, `apps/desktop` | `apps/web` |
|---|---|
| **No branching logic in services** — tables, assertions, strategies, an early return when there is nothing to do (D208) | **A file renders or decides**, never both |
| **PostgreSQL holds the invariants** — no read-then-write to protect one | **A repeated value gets a name**, and an API bound is imported from the contract |
| **Service → Repository → Mapper, never a Prisma row answered** — the mapper builds the contract type the web imports | **No user-visible string in a component** — i18next, typed keys, English first, `CONTEXT.md`'s words |

And in the NestJS packages, **one kind per file**: zod schemas in `*.validators.ts`, every `type` in
`*.types.ts`, every `interface` in `*.interface.ts`, refusals in `*.errors.ts`, helpers in
`utils/*.utils.ts` as `@Injectable()` classes received through the constructor. A service, a
controller, a repository or a mapper declares none of them.

And in **every package, its tests and `e2e/` included: no spread** — no `{ ...a, b }`, no
`[...a, b]`, no `fn(...args)`, no destructuring rest, no merge by `Object.assign`. Every field is
written by the method that owns the shape: a mapper method per source, a builder that takes what
differs ("The no-spread rule" of both skills; a function's rest parameter is the one `...` left).

### Every file read and rewritten

Whoever rewrites a file — a session or an agent — holds it to these, beside the skills:

1. **Understand the file first**: its purpose, and where and how it is used, before changing it.
2. **Used more than twice, named once**: a value becomes an exported constant, a piece of logic a
   util or a service (`sonarjs/no-duplicate-string` holds the literals, threshold 3).
3. **No spread**: mappers and builders write each field (above).
4. **What can be a state machine is one**: a status with transitions is a table of the states and
   of what moves between them, never `if`s spread over the code.
5. **Stop and review it**: an anti-pattern found is fixed, and becomes a rule of
   `eslint.config.mjs` with the defect it is there for (D165).
6. **Readable and maintainable** by a person who did not write it.
7. **Its tests**: a unit or an end-to-end test that is missing is written.
8. **Documented**: its node, `graph.json`, a Mermaid UML diagram where a flow or a state is
   involved, a decision in `CONTEXT.md` and the glossary's words.
9. **Ask, never decide**: a choice with more than one defensible answer is asked of the user.

## 4. The gate

Nothing is finished until the change was reviewed (`security-review`, then
`standards-review`, §3) and
this passes after the review's fixes:

```bash
npm run verify   # format · lint · typecheck · boundaries · tests · documents · an e2e spec moved · the public text
```

**Every change to the API or the dashboard writes or changes an end-to-end
test** (`e2e/tests/*.spec.ts`, D131): the flow it passes through, driven as
the person using it would in the browser — no exception, a refactor strengthens the
test of the flow it touches. `npm run e2e:changed`, in `verify` and in the
Stop hook of `.claude/settings.json`, refuses a change of `apps/api/src`,
`apps/api/prisma`, `apps/web/src`, `apps/admin/src`, `apps/desktop/src` or `packages/ui/src` with no spec changed; the review reads
what the spec proves (`standards-review`). Then `npm run e2e`, apart from
`verify`, on a stack of its own beside `npm run dev`. It films every test:
**the videos are watched**, frame by frame, against the design and what the
flow must do, and what they show wrong is fixed even when the test is green
(`standards-review`, "Watch the videos"). A change of the Runner
alone is its own tests': the stack starts none.

Plus, for a page: open it in the browser, in light and dark, wide and with the
sidebar collapsed, and with the API refusing — jsdom has no layout engine and
no theme.

Then **the retro** ([`.claude/skills/retro/`](.claude/skills/retro/SKILL.md)):
what worked, what did not and why, each lesson turned into an action. The Stop
hook asks for it (`scripts/check-retro.mjs`): a session that invoked
`standards-review` or `code-review` does not end until `retro` is invoked after it.

### In a worktree of its own

An agent working in a worktree of its own (`.claude/worktrees/`) has its shell commands checked by
Claude Code, which refuses a command it cannot read whole: a heredoc of Python that names git,
`git -c`, a `$(…)` around a git command — and each refusal costs a round. So, there:

- **an editing script is a file**, run by its path, or the change is made with the editor's tools;
  never git inside a heredoc or a `$(…)`, never `git -c`;
- **the end-to-end tests and Playwright are run by the lead**, one run at a time on this machine (the
  stack's ports are fixed, 4191–4194): the brief names the specs to run, and the agent hands them over
  with its work. Its gate is the rest of `verify`, which reads the main checkout's `apps/api/.env`
  (`scripts/api-env.mjs`).

Work given to several agents at once — in worktrees or in the main checkout — is briefed so that
they do not settle one question several ways:

- **the choices every agent will meet are asked of the user before they start** — a word, a shape
  for what is closed, a convention — and written in every brief: agents left to choose each choose
  their own, and the user then decides and an agent aligns what they wrote;
- **an agent that renames a heading re-points every link to it**, in every file, not only its own:
  left to the lead, the links stay broken while the others work, and `docs:changed` stops every
  turn of the session on them;
- **an agent's scratch files carry its own prefix**: the session's scratchpad is shared, and two
  agents writing one name overwrite each other's file;
- **an agent checks that a path is free before it creates a file there**: a new file written over a
  name that exists replaces it whole, and another agent's uncommitted work in it is gone;
- **a brief names every path that is never edited** — the vendored primitives
  (`packages/ui/src/atoms/`) and the committed migrations
  (`apps/api/prisma/migrations/`): an agent sweeping a folder edits what it was not told is closed;
- **the lead runs `verify` and `npm run e2e` once the agents are done**, never while they work: the
  capacity tests (`apps/api/test/capacity/`) measure what the service answers on a free machine, and
  one answered `503 BUSY_TRY_AGAIN` of 24 joins while agents loaded it.

## 5. Standing constraints

- **Do not commit or push** unless asked.
- **Every commit is signed off** (`git commit -s`, a tree's commit by a `Signed-off-by:` line of its
  message): the line names the commit's author, its `user.name` and `user.email`, or the pull
  request's DCO check refuses it (`CONTRIBUTING.md`, "The sign-off of every commit").
- **Do not run `npm run build`** to check a change: the gate does not need it,
  and the user usually has `npm run dev` running.
- **`npm run db:migrate` runs against the real development database**
  (`prisma.config.ts` reads the same `DATABASE_URL` as the app). Copy the
  database first (`CREATE DATABASE tillerly_db_copy TEMPLATE tillerly_db_postgres`) and point
  `DATABASE_URL` at the copy.
- **Never edit a migration** that has been committed; write a new one, and read
  every generated one for a table or a column dropped or retyped, and an enum
  redefined.
- **`apps/api/.env` holds the database's password and `DATABASE_URL`** beside
  `TILLERLY_TOKEN_KEY` (D113), `TILLERLY_PLATFORM_TOKEN` (D114) and `TILLERLY_DEV_PASSWORD`, the
  password of the development sign-in (D115): never print them. The development database is
  Postgres in Docker Compose (`compose.yaml`); `npm run dev` and `npm run
  verify` start it, and stop at once when Docker does not run.
- **The service listens on `127.0.0.1` only, and answers only the dashboard,
  the agents, the members' Runners and a super admin with the platform's token
  on `/api/platform`, from the server itself** (D114,
  `apps/api/src/common/local-access.ts`). Never change the
  host, never add CORS, never add a `GET` that writes, never register a body
  parser other than JSON.
- **No secret leaves its use**: not in a log, a view, a prompt, a run log, an
  error message, a Jira comment or a Confluence page.
  `apps/api/.env` holds `TILLERLY_TOKEN_KEY` (D95), `TILLERLY_PLATFORM_TOKEN` (D114) and
  `TILLERLY_DEV_PASSWORD` (D115): never print them, never commit them. A password,
  a sign-in's token and its cookie are secrets too.
- **One `fetch` per application** (D178), in its HTTP module: the dashboard's, the control panel's;
  the interface's package has none. **Never hand-edit** the shadcn primitives
  (`packages/ui/src/atoms/`): regenerate with the CLI.
- **A new table, endpoint, MCP tool, actor, background loop or dependency is a
  decision** — ask first, then record it in `CONTEXT.md`'s Decisions.

## Commands

Every root script and what it does is generated from `package.json` and `scripts/commands.json`:
[`documents/generated/commands.md`](documents/generated/commands.md) (D190). Beside them:

| Command | What it does |
|---|---|
| `npm run db:migrate -w @tillerly/api -- --name <change>` | Creates a migration after a change to `schema.prisma` (§5: on a copy of the database) |

`npm run dev` reads `apps/api/.env`, which must hold `TILLERLY_TOKEN_KEY`, `TILLERLY_PLATFORM_TOKEN`,
`TILLERLY_DEV_PASSWORD` and `DATABASE_URL`; the API listens on port 4100 and applies the migrations.
