---
name: grill-with-docs
description: "Grill a plan, a brief, a step of documents/plans/ or an idea with the user — one question at a time, each with the facts from the code and the documents, its options and a recommendation, until no branch of the decision tree is open — then align every document the answers touch: the plan and the task list under documents/plans/, the Decisions and the glossary of CONTEXT.md, the nodes under documents/, GRAPH.md and graph.json, closed by npm run docs and npm run public-text. Writes no code. Use when the user asks to grill, question, challenge or think through a plan or a design before it is built, or to decide what a step leaves open."
user-invocable: true
---

# Grill with docs

Two phases, always in this order, never merged:

1. **The grilling** — you question the plan with the user until every
   branch of its decision tree is decided, deferred or rejected. You read; you
   write nothing.
2. **The alignment** — you write what was decided where this repository keeps
   it, and make every document that touches it agree, `graph.json` included.

**Neither phase writes code.** Building what was decided is a separate request,
under `nestjs-backend` or `react-frontend` (which end with `standards-review`).

The dialogue is in the user's language. Everything written to the
repository is in English, in `CONTEXT.md`'s words (CLAUDE.md).

## What is grilled

A step of a plan in `documents/plans/`, a brief, an idea, a design question,
the findings of a review. If the request does not say which, ask once — then
begin. A plan the user has already approved can be grilled again: its
decisions are the input, and only what they left open, or what the code shows
they did not see, is asked.

## Phase 0 — the inventory, before the first question

Read before you ask. A question the code or the documents answer is a question
you should not have asked.

1. [`documents/GRAPH.md`](../../../documents/GRAPH.md) → the nodes that own the
   area → their **Depends on**, **Gotchas** and **Against the standards**.
2. [`CONTEXT.md`](../../../CONTEXT.md): the glossary of the contexts involved,
   the **Decisions** and the **Planned** sections' decisions. Every recorded
   decision is an input, not a question.
3. The plan in [`documents/plans/`](../../../documents/plans/): its status, its
   decision tables (their letter series: `L`, `P`, `G`, `H`…), its open questions
   (`O`-numbers), and the items of the task list kept with the plans that are
   about it.
4. **The code the plan would touch**: the controllers and contract files, the
   services and adapters, the page and its feature, the migrations. The code is
   the authority over every document.
   **Search for the concept the plan changes, not only the names it lists.** Grep
   for what the code does (who reads a git remote, who cuts a vendor's path, who
   decides a ticket's state) as well as the symbols the plan names. A git remote,
   for one, is read by `RepositoryUrlUtils` in the API
   (`apps/api/src/common/utils/repository-url.utils.ts`) and by `GitRemoteUtils`
   in the Runner (`apps/runner/src/projects/utils/git-remote.utils.ts`), each
   package with its own copy: a search for the name of one finds only one.

Then show the user a short map, before any question:

- what is already decided, with its IDs;
- what the code shows that the plan did not see (with `file:line` links);
- the open questions, in the order they will be asked, counted — titles only.

## Phase 1 — the grilling

**One question per message**, then wait. Use `AskUserQuestion` when the session
offers it: one question, the recommended option first and labelled
"(Recommended)", a preview for a wireframe or a code shape. Each question
carries:

- **why it is a question**: the fact from the code or a document that makes it
  one, linked (`[file.ts:42](path#L42)`);
- **2–4 options**, each with what it costs and what it closes off;
- **your recommendation**, and the one reason that decides it.

How the tree is walked:

- **Foundations first.** A question whose answer changes the options of others
  goes before them. After each answer, re-plan: add the questions it opened, drop
  the ones it made moot, and say so in one line.
- **Never ask what can be read.** When an answer needs the code, read it, and
  say you are checking.
- **A number in an option is counted, never estimated.** A count written into
  an option — the collaborators a part will hold, the lines a file keeps, the
  calls a step makes — becomes a decision once chosen: count it in the code
  before writing it. A session's preparation split into parts "of at most eight
  collaborators" was an estimate, and its confinement counted ten once built:
  the build stopped on a question the grilling should have answered. A count of
  what reads a value counts what asserts it, not the files its words appear in:
  "17 test files read the sentences" was a grep of their words, and two asserted
  them. A count of what one module uses of another counts every folder it
  imports, not only those the question names: a shell offered as reading sixteen
  names of the Runner's modules read twenty-one files of its `common/` and
  `config/` besides.
- **An interface offered names what each caller reads of its answer.** An
  option that gives several methods one shape of answer is read against every
  caller first: a unit of work offered as three methods that each answer the
  person made, while one caller — the development seed — reads nothing of it,
  answered `void` once built, a deviation the grilling should have decided.
- **An option that moves code between modules names what moves with it** — its
  words in the bundle, its tests, its suppressions — and what in the same file
  does not: read each file whole before offering the move. A component moved to
  a feature of its own took its words into a bundle of its own, and of a file
  offered whole only two tables went: the build found both. **An option that
  moves an import across packages names how the receiving package's build
  resolves it**, read in its `tsconfig` and its bundling: a shell offered as
  reading the API's contracts was compiled by `tsc` with a `rootDir` of its own
  and run unbundled, while the contracts are an alias only bundlers and
  typechecks without output resolve — the build stopped on a question the
  grilling should have answered.
- **An option that removes a command names the stand-ins of the tests that
  answered it.** A command a program no longer offers was also what a fake of
  the tests answered in its place: the end-to-end tests drove the services of
  Tillerly Desktop through the fake Runner, which answered the Runner's
  `service` command; once the services ran in the application's own process,
  nothing answered them in the tests, and run there they would have installed
  real units on the machine. The build stopped on a question the grilling
  should have answered: grep the command in `e2e/` and in the tests' fakes, and
  offer what stands in for it with the removal.
- **An option that reuses a command says what that command overwrites.** Read
  what it writes, not only what it is called for: the repair of a service that
  stopped answering was offered as installing it again, while `install` writes
  the whole unit and leaves out the variables the person had added to it. The
  build had to repair by `env` then `start` instead. The option names each
  thing the command replaces, resets or ends, beside what it does.
- **An option that tries something before it is stored names how every reader of
  the stored thing would be given it.** A reader that looks it up by a key, behind
  a port, never sees what the trial carries: a token offered as tested in memory
  before it was stored was read, by every vendor's client, as the credential
  stored for the connector's key — the trial would have tested the old token and
  stored a refused one. The build stopped on a question the grilling should have
  answered; read each reader behind the port, not only the service that starts
  the trial, and offer how the tried value reaches them.
- **An option that narrows a limit says what happens to what is already stored**,
  when another process applies the limit to it. A rule or a secret written while it
  was allowed is still a row once the limit refuses it: the Runner, which checks
  every job's Policy, would have stopped every session of a member who had one, and
  no option said so — the review found it once built. The option names the rows
  the limit now refuses, and what each reader does with them: refused, left out,
  shown to the member.
- **An option that takes a role away from a page names every word of the page that speaks of it**,
  grepped in the page's bundle and its components, not only the control the finding names. The plan of
  a ticket started without a plan was decided as losing its composer and its Start ready tickets;
  its header went on saying "The planner reads", offering Add repository and the planner's cost
  beside "there is no planner to write to", and only a video showed it.
- **A claim about another process is read in that process's code**, never taken
  from a report, an agent's note or a decision's words. "The proxy closes the API's
  port on every host" was written into a decision from a verifier's note; the
  proxy's code refused it only on the loopback, and the decision had to be
  rewritten. An option that rests on what the Runner, a harness or a vendor does
  cites the line that does it.
- **An option that asks a harness's sandbox to deny something names the setting that denies
  it**, read in the harness's own code (its binary, its bundle), never in its documentation; **an
  option that orders the steps of a security check is read against "A security check refuses before
  it uses what it checks"** (`standards-review`) and the decisions that ordered them; **and a list of
  addresses offered as one vendor's is read in the vendor's own publication**, for who else it
  serves. The keychain of macOS was offered as denied in a confined session's sandbox, while Claude
  Code's profile always lets a command reach `com.apple.SecurityServer` and a file denied to reading
  still runs; a Permission request was offered as showing the address its host resolves to, which
  would have looked the host up before its member allowed it (D202); and Bitbucket's published
  ranges are Jira's and Confluence's too. The build stopped on three questions the grilling should
  have answered.
- **An option on where a fact is kept is read against what persistence already decided.**
  [`persistence.md`](../../../documents/persistence.md) says how each shape is stored — a list is a
  table, never JSON in a column — before any option is written: the folders a session was refused were
  offered as a JSON column of the run, recommended, against that rule and beside two lists of the same
  run that are tables already. An option that departs from it says so, and why.
- **An end-to-end proof offered names the path to its state.** An option that
  adds an end-to-end test says how the stack reaches the state it proves, read in
  the stack's fixtures before the option is offered: what the fakes can do, and
  what the real path asks first. A session stopped on the Runner was offered as
  one more assertion, while no fake Runner of the tests had ever held a session
  and the real dispatch asked a harness, a model, connectors and a prompt first:
  the build stopped on a question the grilling should have answered. The path is
  read in the service that chooses what the page asks too, not only in the
  fixtures: a code host with no credential was offered as refused on the import,
  while the import offers only the code hosts that have one
  (`CodeHostsService.importChoices`), so its refusal never showed there. And it
  is read in the test runner's own defaults: This machine's dark theme was
  offered as proven by setting the system's (`nativeTheme.themeSource`), while
  Playwright's Electron emulates `prefers-color-scheme: light` over it unless
  the app is started with `colorScheme: null` — found by the first run.
- **An option that repeats a shape the code holds twice names it the third
  copy.** "As the dashboard and the control panel do" is a third copy of what
  they each wrote: the option says so, and offers the shared one beside it. The
  theme's provider of This machine's window was offered as `next-themes`, as the
  two applications, and became one template of the interface's package only
  when its code was written.
- **A lint rule offered starts from the scan's rule of the same defect.** The standards' scan
  (`standards-review/scan.mjs`) may already state the guarantee a rule is offered for: read it first,
  and offer its whole pattern. The rule of Prisma's generated client was offered from the import
  strings counted, while the scan's `be-prisma-outside` refused `PrismaService` too: the review found
  what the grilling should have offered.
- **Never re-litigate.** A recorded decision is reopened only when the user
  reopens it, or when the code contradicts it — then ask explicitly, citing both.
- **Push back before recording.** An answer that breaks a standing constraint of
  `CLAUDE.md`, a decision, a rule of the standards or what the code can do: say
  which, with its source, and let the user choose knowing it.
- **The decisions CLAUDE.md reserves** — a new table, endpoint, MCP tool, actor,
  background loop or dependency; what an agent may do; how credentials are
  stored or shown; a migration that drops or rewrites data — are always a
  question of their own, never folded into another answer.
- **A screen** needs its brief and its wireframe
  (`react-frontend/references/ui-ux.md`): its question, primary action, first
  screen, patterns, states. The wireframe is approved as its own question.
  **Before drawing the screen of a feature decided earlier, ask whether it is
  still wanted**: a feature decided in an earlier grilling may have been dropped
  since, and a screen drawn for it is grilled for nothing.
- **A new word** is a question too: its definition, which goes to the glossary.
- **"As recommended" is an answer**: when the user accepts the
  recommendations of what is left, write each one into the ledger as its own
  answer, so nothing is decided implicitly.

**Keep a ledger** as you go: the ID, the question, the answer, whether it was as
recommended, the date. The IDs continue the plan's series — read which letters
and numbers it has used, and take the next free ones. The ledger, its IDs and its
dates live only in the plan, in `documents/plans/`: no public document carries
them (below).

The grilling ends when no branch is open, or when the user stops it: what
is left becomes open questions, not silent defaults.

**Close the phase with the ledger** — the table of every answer —, **the flow
diagram** (below) and the list of what Phase 2 will write, file by file. **Ask
for the go-ahead. Nothing is written before it.**

### The flow diagram, every time

Every grilling ends with **a UML flow diagram in Mermaid of what was decided**:
shown in the reply that closes Phase 1, beside the
ledger, and written by Phase 2 into the plan's section, under a heading **The
flow**. It draws the flow as it will be once built, not as it is today:

- the actors and the parts the decisions name (the member, the dashboard, the
  API, the Runner, an agent, a vendor), with the words of `CONTEXT.md`;
- each decided step in its order, labelled with the ledger's ID of the decision
  that decides it, its endpoint, tool or event by its real name;
- every branch the answers opened — an `alt`/`else` for a refusal, a failure,
  a choice of the member —, so that no answer of the ledger is missing from it.

Pick the diagram the flow needs: `sequenceDiagram` when parts talk to one
another, `flowchart` for a decision tree or a member's path, `stateDiagram-v2`
for a lifecycle; two when one does not show both. A grilling that decided no flow
— a word, a single rule — says so in the reply instead of drawing an empty one.

## Phase 2 — the alignment

### Each fact in its home, once

| What was decided | Its home | Its shape |
|---|---|---|
| the answers of the grilling | the plan, in `documents/plans/`: a section `### Step N: <title> (grilling)`, or the step's **Its decisions** table | "Grilled with the user on `<date>`, from an inventory of the code the same day; every answer as recommended" (or which were not); then `\| # \| Question \| Answer \|`; then the changes in their order, each with its own `verify`, nodes and browser check |
| a decision that constrains the future, or a concept CLAUDE.md reserves | `CONTEXT.md` **Decisions**: the Planned section's table while it is not built, the main table once built | `\| Dn · the decision \| Why \| Rejected \|`, the next free D-number: a record in the present, with no date, no "decided …", no person, no "Amended by …" and no link into a plan; the plan's row cites the D-number |
| a decision changed | its row in `CONTEXT.md`, rewritten in the present to say what is decided now, and every plan row citing it; the plan, private, keeps the history and its dates | |
| a term | `CONTEXT.md`'s glossary, in its context's table | |
| work left | the task list kept with the plans in `documents/plans/`: items added in order or ticked, the step's line updated, "Last updated on `<date>`, after …" put first | |
| what stays open | the plan's **Open questions** (`O`-numbers) | |
| what the code does today, found wrong during the inventory | the owning node: its prose, **Gotchas** — after reading the code again; a file's row is the comment above its first export (D190) | |
| a gap of the standards the grilling found, or planned to close | the owning node's **Against the standards**, in the present: the gap, and the D-number that closes it if one does | |

**A node describes what is built.** A decision not built yet never enters a
node's prose as if it were: it lives in the plan and in `CONTEXT.md`, and the
node at most points at its D-number (a gap, a gotcha). **The plan is not a
node**: it gets no entry in `graph.json`, and a feature decided but not built
gets no node.

### What a public document may say

Everything outside `documents/plans/` is published with the code — `CONTEXT.md`,
the nodes, `GRAPH.md`, `graph.json`, the guides under `guides/`, `README.md` —
and speaks only of Tillerly (D187). The words Phase 2 writes there carry:

- **no ID of a plan** — a ledger's ID, an `O`-number: a decision is cited by its
  D-number, or not at all;
- **no date**, and no "decided …" or "amended …": what is true is said in the
  present;
- **no author by role**: who decided is not written; the person who uses
  Tillerly is named in `CONTEXT.md`'s words (the member, the person);
- **no file of `documents/plans/`**, by link or by path: the folder may be
  named, never a file in it.

What these leave out — the ledger, its IDs and dates, a decision's history —
stays in the plan.

### The sweep: every document agrees

1. **Find every place that restates what was decided**, across all of
   `documents/` and `documents/plans/`: grep the IDs answered and amended, the
   terms, the endpoints, the files and the routes the questions were about. Each
   hit says what the ledger says, or is corrected: a "proposed" or "to be
   decided" now decided, a step's status, a line of the task list, another plan
   restating the same decision, a node mentioning it — in the words a public
   document may say (above). Grep `.claude/skills/` too, for the shapes the
   decision changes (a file a feature holds, a rule of its barrel), and propose
   their change with the alignment: the skills restate the shape of the code,
   and the user approves their change. With more than a dozen hits
   across nodes, give groups of documents to agents (`Agent`,
   `general-purpose`), each with the ledger, and verify what they changed.
2. **Every reference resolves**: each D-number cited exists in `CONTEXT.md`,
   and each `O`- and letter-ID the plan cites exists in the plans; each link and
   anchor points at a heading that exists (GitHub's slug: lowercase, punctuation
   dropped, spaces to `-`); every date of the plan is absolute.
3. **The graph agrees with itself and with the tree**:
   - each node's `code` paths in `graph.json` exist, and its `owns` and its edges,
     each with its `why`, say what the node's prose says — its header, its files
     and the graph's table and diagram are generated from them (D190): run
     `npm run docs:write`, never edit `documents/generated/` by hand;
   - `GRAPH.md`'s entry points say the same;
   - `verifiedAgainstWorkingTree` moves to today only if you verified the whole
     graph against the working tree, not because you touched it.
4. **A flow the decisions changed keeps its Mermaid diagram right**: the
   grilling's own (above) in the plan while planned, every diagram elsewhere
   that draws the same flow corrected to agree with it, and in the node and its
   guide under `guides/` once built — labelled there by D-number, never by a
   plan's ID.
5. **Run `npm run docs` and `npm run public-text`** and fix what they say:
   `public-text` reports what the public text may not say — a plan's ID, the
   author by role, a file of the plans, a date. Run `npm run docs:changed` too:
   it must pass, since no code moved.

### The report

In the user's language:

- the ledger's location (the plan and its section, in `documents/plans/`) and
  its counts: decided, as recommended, open;
- where the flow diagram was written, and the diagram itself;
- each file changed, with one line of what changed in it;
- what the sweep found that disagreed and how it was resolved;
- what is **not** done: the code, which is the next request; anything deferred.
