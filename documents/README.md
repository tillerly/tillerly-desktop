# Tillerly — documentation graph

In-depth documentation of what every part of this repository does, written as a
graph: each file is a node, each link an edge, and [`GRAPH.md`](GRAPH.md) is the
map. [`graph.json`](graph.json) is the same graph in machine-readable form.

**One node per feature, covering every package**: the page in `apps/web`, the
endpoints, MCP tools and background loops behind it in `apps/api`, what the
Runner does for it in `apps/runner`, and the part of the wire between the two in
the Runner's protocol (`apps/runner/src/protocol/`). The cross-cutting nodes describe the
mechanisms every feature obeys.

This folder is **prose about behaviour**. The other four documents of the
repository have other jobs, and they do not overlap:

| Question | Where |
| --- | --- |
| What does the code do? | here |
| What do the words mean, and what was decided? | [`CONTEXT.md`](../CONTEXT.md) |
| How must code be written? | [`.claude/skills/nestjs-backend/`](../.claude/skills/nestjs-backend/SKILL.md), [`.claude/skills/react-frontend/`](../.claude/skills/react-frontend/SKILL.md) |
| What is the tool, for the person using it? | [`README.md`](../README.md) |
| How does it work, flow by flow, for the people who decide the product? | [`guides/`](../guides/README.md) |

## How to use this, as an agent

1. **Start at [`GRAPH.md`](GRAPH.md)**, not here. Its tables name every node and
   what it owns, and its entry points map a page, a button, an MCP tool or a loop
   to the node that owns it.
2. **Read the node for your task, then its `Depends on` edges.** Four are
   load-bearing for almost everything: [api-architecture](api-architecture.md),
   [persistence](persistence.md), [web-architecture](web-architecture.md) and
   [server-state](server-state.md).
3. **Read its "Against the standards" before copying a pattern** from the code
   around it. The code predates the skills; the node says where it departs.
4. **Follow the node's generated file to the code** (`generated/<node>.md`, linked at its
   top, D190): every file of the node, each told by its own comment, and every spec, with
   what it proves. Every claim here points at a file, and the file is the authority. Where the two disagree, the code is
   right and this folder has a bug — fix it in the same change.
5. **If a node tells you *what* and you need *why not the other way*,** read the
   Decisions table of [`CONTEXT.md`](../CONTEXT.md#decisions).

## How to use this, as a person

[`GRAPH.md`](GRAPH.md) renders the graph as a diagram. New to the codebase:
[CONTEXT.md](../CONTEXT.md) → [api-architecture](api-architecture.md) →
[runs](runs.md) → [web-architecture](web-architecture.md) →
[server-state](server-state.md).

## The shape of a node

```text
# Title
> the link to generated/<node>.md: what it owns, depends on and is depended on by,
  where it lives (a row per file) and its tests (a spec's comment and describes)
What it is for, in CONTEXT.md's words.
## <behaviour>        the page, the API table, the rules, the state machines
## Gotchas            the traps found in the code
## Against the standards   the alignment backlog of this area
## Tests              what is not tested and why, how a suite runs; the list is generated
```

What the code and the graph declare is never written here by hand (D190): `npm run docs:write`
writes it into `generated/` — a node's header from [`graph.json`](graph.json), a file's row from
the comment right above its first export (a contract file, from its kind and the names it
exports; a file with no export, from the comment that opens it), a spec's from its opening
comment and its `describe`s. A file that moves takes its row with it; a row that is wrong is
fixed in the file's comment.

## Known gaps

### The code is behind its standards

The skills describe the code **as it must be**; most of it predates them. Each
node's **Against the standards** is the backlog of its area, precise to the
function. Read together, they divide into work that every feature waits on and
work that belongs to one feature. A sensible order, each step shippable on its
own:

**1. Safety, small and independent**

- Child processes inherit the Runner's environment (the API starts none), whole
  or minus a few names, where the standards want an allowlist
  ([security](security.md), [harness](harness.md)).
- One read of a credential is wider than its use: the connector test reads the
  stored secret for probes that never decrypt it
  ([connectors](connectors.md), [security](security.md)).

**2. Foundations of `apps/api`**

- What is left of the module boundaries — the runtime reading and writing
  Planning's tables, and reading the actors' — is listed in
  [api-architecture](api-architecture.md) and [runs](runs.md).
- The test harness the standards assume: the integration specs run on a
  migrated PostgreSQL database, and the races are run at once (`Promise.allSettled`);
  still missing are `unplugin-swc` (a decorated class through DI) and an edge
  test over HTTP and MCP (`supertest`) ([testing](testing.md)).

**3. Invariants into PostgreSQL**

- Invariants with no constraint — one active run per slot, which PostgreSQL holds
  for a slot's own session (`runs_one_active_per_slot_key`) but not for a
  follow-up or a plan's sessions ([persistence](persistence.md), [runs](runs.md)),
  which are still a read, then a write; the uniqueness of open human actions
  is a partial unique index ([delivery](delivery.md)). The re-claim of a closed ticket, the start of a
  publication and the reopening of a plan are conditional writes already. Each constraint comes with its
  integration and concurrency test, because a later migration can drop
  it silently.

**4. Feature by feature**, from each node's list. The backend's layering is
done in every module; what each node still lists for `apps/api` is precise and
small. Every page of the dashboard is in its feature folder, its rules in
modules with a unit test; what each node still lists for the web is small.

**5. Rules with a tool behind them**: still to come as rules of ESLint
(`eslint.config.mjs`, D165, [build-and-tooling](build-and-tooling.md)): Prisma
only in repositories, `fetch` only in `lib/http`, the dependency direction inside
each app. The direction between the packages has its check already: `npm run
boundaries`, in `verify` (D96).

### Decisions the nodes found open

Each is the user's to make; the node that found it explains the options.

- Whether `overview/` belongs to a bounded context of `CONTEXT.md` — set aside
  for now ([api-architecture](api-architecture.md)). `actors/` is decided:
  the actors are the agents, in Agent Runtime; and `settings/` stores no exchange rate for Costs:
  a cost is in dollars (D112).
- Whether Delivery starts follow-up sessions by calling the queue, as it does, or
  through the events `CONTEXT.md` names ([api-architecture](api-architecture.md)).
- How the runtime stops reading other contexts' tables: the actors' configuration
  (`PrismaRunQueueRepository` reads the `actors` table and its configurations itself,
  though `RunsModule` imports `ActorsModule`, for `ResolverSlotsUtils`; and
  `PrismaActorRepository.busySlotsTurnedOff` reads the runs), and the targets of the planner and the publisher (the planner reads
  and binds Planning's messages) — a target strategy each context registers with
  the runtime, or the actors' configuration moved under the runtime
  ([api-architecture](api-architecture.md), [runs](runs.md)).
- Whether the planner's and publisher's working directories stay inside the
  data directory, beside `secret.key` ([security](security.md)).
- Whether changing a connector's URL clears its credential, and which hosts a
  credential may be sent to ([security](security.md)).

## Keeping it honest

These documents describe behaviour, and behaviour changes. A change that alters
what a node describes updates that node **in the same change** — a stale
document is worse than a missing one, because it is believed.

That is checked, not trusted:

```bash
npm run docs:write    # writes generated/ from graph.json, package.json and the code (D190)
npm run docs          # structure, and generated/ neither behind nor partial
npm run docs:changed  # structure, plus alignment with the working tree
```

[`scripts/check-documents.mjs`](../scripts/check-documents.mjs) verifies:

| Check | Catches |
| --- | --- |
| every node's `path` and literal `code` entry exists | a file moved and the graph did not |
| every `.md` here is a node | a document written outside the graph |
| every edge names a real node | a node renamed or deleted |
| every file of `generated/` is what `docs:write` would write now, and no other is there | a header, a file's row, a spec, the graph or a command left behind |
| every file a node's `code` claims has a row: a comment right above its first export, a comment opening it, a contract's names, its kind; every spec an opening comment; every script of `package.json` a sentence in `scripts/commands.json`, and no other | a file nobody said the purpose of |
| every node links its generated file, `GRAPH.md` links `generated/graph.md` | a node nobody can reach from the map |
| every relative link resolves and stays inside the repository, and its heading anchor exists in the document it points at (an anchor alone, `#…`, within the same document, is not checked) | the broken link that stops a reader trusting all of them |
| **every file under `apps/api/src` (but `generated/`), `apps/api/test`, `apps/api/prisma`, `apps/api/prompts`, `apps/runner/src` (its protocol included), `apps/runner/test` and `apps/web/src` (but `.DS_Store`) is claimed by some node** | a part of the app nobody wrote down |
| **`--changed`: a file changed or added in the working tree (against `HEAD`, untracked ones included) none of whose owning nodes — its prose, or its generated file — changed with it** | the drift this whole folder exists to prevent |

The same alignment check runs when every agent session ends, whatever it wrote,
and refuses to let it end while code has moved and its nodes have not — whoever
moved it: the working tree is shared. The Stop hook of `.claude/settings.json`
runs `check-documents.mjs --changed` for every session.

Each node's generated **Where it lives** is the list of what to re-read when
something moves, and every claim points at a file, so it can be checked rather
than believed.

The day the graph was last verified against the working tree is
`verifiedAgainstWorkingTree` in [`graph.json`](graph.json).
