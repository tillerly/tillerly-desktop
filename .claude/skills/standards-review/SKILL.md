---
name: standards-review
description: "The review of a change against this repository's standards, for apps/api, apps/runner (and its protocol) and apps/web: a mechanical scan of the changed files (scan.mjs), then a read of every changed file against nestjs-backend, react-frontend, CLAUDE.md and the owning node of documents/, each candidate verified before it is reported, blockers and must-fix fixed in the same change or asked about. nestjs-backend and react-frontend invoke it every time the writing of code is finished, before npm run verify and before the work is reported done. Use it also whenever the user asks to review a change, a file, a feature or a diff of this repository."
user-invocable: true
---

# Standards review

You are the reviewer the two standards were written for. You read a change the
way a stranger will in two years: against the rules, not against the code next
to it. **Your job is to find what breaks a stated rule, prove it, and get it
fixed before the change is called done** — not to restyle, not to widen the
change, not to re-argue a decision already recorded.

This skill is a **procedure and a checklist**. The rules themselves live in
their homes, and a finding always names its home:

| Rules | Home |
|---|---|
| backend: `apps/api`, `apps/runner`, the protocol | [`nestjs-backend`](../nestjs-backend/SKILL.md) and its `references/` |
| frontend: `apps/web` | [`react-frontend`](../react-frontend/SKILL.md) and its `references/` |
| the standing constraints, the gate | [`CLAUDE.md`](../../../CLAUDE.md) §4, §5 |
| the words, the decisions | [`CONTEXT.md`](../../../CONTEXT.md) |
| what the code does, its recorded gaps | the owning node in [`documents/`](../../../documents/GRAPH.md) |

If a check below and its home disagree, **the home wins**, and this file is
corrected in the same change.

## When it runs

- **Every time the writing of code is finished** under `nestjs-backend` or
  `react-frontend`: after the code and its nodes are written and the
  `security-review` of the change has run (its fixes are code this review reads
  too), **before** `npm run verify`, and before the work is reported done. Fixes the review asks
  for change code, so `verify` runs after it, not instead of it.
- Whenever the user asks for a review of a change, a file or a feature.
- Never on code the change did not touch, unless asked: an audit of the whole
  repository is `improve-codebase-architecture`'s job.

## 1. Fix the scope

The change under review is **the files this change wrote**, nothing more.

- In a session that wrote the code: the files you created, edited or deleted.
  You know them; list them. Do not rely on git while the repository has no
  commit: everything is untracked, and `git status` names the whole tree.
- With a commit: `git diff --name-only HEAD` plus
  `git ls-files --others --exclude-standard`, or the target the user named
  (paths, a branch, a PR).

Sort them by area — **api**, **runner**, **protocol** (`apps/runner/src/protocol/`),
**web**, **tests**, **migrations**, **documents** — and find the owning node of
each code file (`documents/graph.json`, the `code` of its nodes). Read those
nodes' **Against the standards**: a defect recorded there is a known gap, not a
finding of this change — unless the change made it worse or touched it.

## 2. Run the scan

```bash
node .claude/skills/standards-review/scan.mjs <the files of the change>
```

It applies the rules a regular expression can see (typing, branching, file
kinds, Prisma's place, the shell, the environment, the protocol's purity, the one
`fetch`, contract imports, words in components, palette colours, query keys,
tests switched off, migrations) and prints **candidates**, each with a severity
and the rule it suspects. With a commit and no argument it scans git's changed
files, and only their changed lines; `--all-lines` reads every line. **Hand it the
files one by one** (`xargs node …/scan.mjs < files.txt`): zsh does not split an
unquoted variable into words, so `scan.mjs $FILES` passes one argument and scans
nothing. "0 file(s) scanned" with files given is a fault of the call, never a
clean change.

A candidate is not a finding. A clean scan is not a clean change: most of what
matters — an invariant held by a read-then-write, a service that decides
nothing, a rule in a component, a node that now lies — no regular expression
sees. Reading every changed file is the review; the scan only points.

Then **the lint and the complexity** (D165), which see types and paths a regular
expression does not:

```bash
npx eslint <the files of the change>
npx eslint <the files of the change> --rule '{"sonarjs/cognitive-complexity":["error",0],"complexity":["error",2]}' -f json
```

The first applies [`eslint.config.mjs`](../../../eslint.config.mjs): the change
passes it, and a suppression its fix made useless is pruned (`npm run
lint:prune`). **Every file the change adds or moves is named to it**, and ESLint's
"File ignored because no matching configuration was supplied" is a finding: no
rule reads that file. The programs the end-to-end tests start by their path
(`e2e/vendors/fake-runner.mts`, `local-api-bench.mts`) were read by none, their
extension outside every glob, until one was moved and named. The second ranks every function of the change by how hard it is
to follow: read the highest whole, even under the limit — accumulators re-decided
after each step, a `?.` or a `??` on what a schema could settle, a branch a
table would name. It ranks the scripts' JavaScript the same way. **A defect the review finds that a machine can see becomes a
rule of `eslint.config.mjs`**, its comment naming the defect it is there for —
never who asked for it, or when —, its threshold measured on the defect itself,
before it is fixed: the next change cannot write it again. **A new rule's
selectors are tried against every syntactic form of its defect before its sites
are read**, on a scratch file deleted after: `NO_SILENT_CATCH` holds a selector
for the handler of `.catch(() => [])` and one for the same handler as `.then`'s
second argument — the form `RealPathUtils.isClone` reads its `stat` with —; a
rule that matches one form only leaves the other form's sites read as out of
reach. **So is a reader the change adds** — a parser, a scanner, a walk of source text: a test for
each hostile form of the language it reads, and a diff of its output before and after, on the whole
repository. The public text's first reader, TypeScript's scanner alone, passed its tests and their
inversions, and still missed or invented comments after JSX text holding an apostrophe, in a
template's text after a substitution and at a `/**` inside a template: the tests tried each rule's
pattern, never the reader on the syntax around it (`NO_BARE_SCANNER` holds it now).

## 3. Read every changed file

Read each changed file **whole** — not only its diff: a defect is often the
relation between a new line and an old one. Then walk the checklist of its
area:

- [`references/backend.md`](references/backend.md) — `apps/api`, `apps/runner`, the protocol
- [`references/frontend.md`](references/frontend.md) — `apps/web`
- [`references/cross-cutting.md`](references/cross-cutting.md) — **always**: scope
  and decisions, the contract across packages, the standing constraints, security,
  tests, documents, words

When a check needs the rule's full text or its worked example, open its home —
do not review from memory of it.

**Every file, against CLAUDE.md's "Every file read and rewritten"**, one by
one: its purpose and its users understood; a value or a logic used more than
twice named once; no spread; a status with transitions written as a state
machine; readable; its unit or end-to-end test there; its node, `graph.json`, diagram, decision and words. An anti-pattern
found is fixed **and** becomes a rule of `eslint.config.mjs`, its comment saying
the defect (D165). A choice that has more than one defensible answer is asked,
never taken.

**A new rule over a value is read against the rule the code already holds for it, and grepped
against the values the tests write, before the gate.** An email, a URL, a day: the contract reads each
somewhere already, and its tests write values the new rule must take. A Basic credential's username
was refused unless it matched zod's email pattern, while a person's email is read as a browser's field
reads one (`userEmailSchema`, HTML5), which takes the development person's `developer@localhost`; the
isolation audit (`apps/api/test/isolation/`) writes that email as a credential's username, and only
`verify`, minutes later, said so.

**When a default is removed, every use of the value is read again, and what it destroys.** A default
can be what keeps a value safe, as a fixed name does: the end-to-end stack drops and makes again the
database `E2E_DATABASE` names (`e2e/stack/database.ts`), on the server of `DATABASE_URL` — were the name
left to fall back on that URL's own database, a run would drop the one `npm run dev` works on. **When a
catalogue row's mode or a default changes, its key is grepped in `apps/api/test/` — `test/isolation/`
included — and in `e2e/` before the gate**: the isolation audit's triage fixture
(`apps/api/test/isolation/runners.ts`) sets the Atlassian connector's `authMode`, and
`e2e/tests/policies.spec.ts` reads what the tool picker says of a connector born with a stored
credential (D182) — both depend on the row's mode, and only the gate runs them. **A value removed —
a package, a command, a tag — is grepped in `.claude/skills/` and `CLAUDE.md` too**, beside the code,
the documents and the end-to-end tests: the skills restate the procedures that name it, and a removal
swept through the rest left a skill making a release tag of the removed package a decision.

**When a page, a section or a button is renamed, its old name is grepped everywhere, in the same
change**: the bundles of the three applications, the API's messages (a refusal and a waiting reason send
the person to a page by its name), the notifications, the comments, the tests and their titles, `e2e/`,
the documents, the guides, `README.md`, `design/` and `.claude/skills/`. No type holds a name written
inside a sentence, so nothing fails: an alert went on sending the person to a section the same change
had renamed, and only a video showed it.

**When who listens to a domain event changes, or what a listener needs to act, the event's name is
grepped in every test, `apps/api/test/isolation/` included**, never only the listener's or its method's:
the isolation audit writes the events by their name and lets the loops deliver them
(`loops.isolation.spec.ts`), so no search for the method finds it, and a fixture with no ticket for the
listener to move fails in the gate alone.

**Before a sentence is reworded, who compares or keeps it is grepped**: a message stored on a row and
matched later, a prefix a reader cuts, a word a query counts. Outcomes counts the interrupted sessions by
the sentence each ended with (`INTERRUPTED_ENDINGS`), so a sentence reworded alone would have dropped
every session already ended from the count, with every test green: the former sentences stay beside the
new ones, with a test that holds both.

**When a shared method answers less than before, each caller is read for what it needed of what was
taken out**, never only for whether it still compiles: a list narrowed for one reader is narrowed for
all, with the same type, so nothing fails. The open pull requests of a code host stopped holding those
that come from a fork, so that a fork's branch is never taken for a ticket's; Start read the same list
to refuse a branch a pull request already goes to, and began accepting one a fork's pull request goes
to. That caller asks a question of its own now (`CodeHost.openPullRequestInto`, forks included), with a
test of what was taken out.

**A command removed takes with it what only it called.** A command, a route or an entry point
deleted leaves behind the code it was the only caller of, and the compiler says nothing: an export
nobody imports is not an error. Each function, method, constant and port the removed code called is
grepped for its other callers, and what has none goes with it, its tests included: the Runner's
terminal commands of the services, once Tillerly Desktop ran them in its own process, left behind
the login items' removal, the uninstall, the human status lines and the Runner's own copy of the
service's host, each found by reading, none by a tool.

**After a codemod, every insertion point is read.** A script that writes or moves declarations is
proven by the typecheck and the tests on what it writes, not on where it puts it: one that turns the
contract's interfaces into zod schemas (`*.validators.ts`, their types inferred, D177) can prove every
type equal to the interface it replaces, and still put a declaration under another's comment, move a
file's section header onto a schema of another file, or leave a module imported on three lines. Read
the line above and below each declaration it added, and each import list it changed.

**A security check never fails open in silence.** A check that refuses a session, a job or a request
when it finds something is only as strong as what it does when it cannot look: a failure it swallows
is a place to hide. The walk of a session's working folders for links into what it never reads
(`WorkingFolderLinksUtils`, through `BoundedWalkUtils`) is the shape: a folder made `chmod 111`
(entered, not listed) may hold a link that still opens by its name, so the walk reports the folder to
its caller, which refuses the session (`UnlistedWorkingFolder`) — a `readdir(dir).catch(() => [])`
there would pass it over, and the link with it. So, in every check the change adds or reuses for
security — a walk, a scan, a lookup, a parse of what an agent or a control plane wrote —, read every
`catch`, every fallback (`?? []`, `?? null`, `.catch(() => …)`), every skip list and every bound, and
ask: *who chooses what makes this path taken?* When it is the attacker (an agent names its worktree's
folders, a control plane its fields), the path refuses, or reports to its caller what it could not
see; only a failure that means "nothing is there" (`ENOENT`, a folder that vanished) is passed over,
by name (`FileFailureUtils.absentOr`). A bound reused from another check is re-read too: the walk of
the home skips `.cache` and `Library` (`WALK_SKIPPED`), but in the working folders an agent names the
folders, so their walk skips only `node_modules` and `.git` (`WORKING_FOLDER_SKIPPED`). The scan sees
part of it — a `.catch(` whose handler takes no argument and returns `[]`, `null`, `false` or
`undefined` is a swallowed failure, a regular expression's candidate in any file; whether it is a
check, and whether the attacker chooses the failure, is read. A **Blocker** when the check guards a
secret or a boundary.

**A security check refuses before it uses what it checks.** Every step a check takes before its
refusal is reached is done for whoever chose the value: a host a session names, looked up before
the closed network refuses it, has already carried its name out to the resolver, a channel the
closure was there to close. So the egress proxy refuses a host outside the registries and the
Policy's destinations by its name alone, and looks up only what it admits
(`EgressProxyServer.admit`); a name is refused before it is logged, a path before it is opened. In
every check the change adds, read the order of its steps, and ask of each one before the refusal:
*what does this do with a value the attacker chose?* A test proves the order: the refused value
reaches no lookup, no log, no open.

**A check over what an attacker shapes is measured on its worst shape, never the typical one.** A
walk, a parse or a scan that reads a body, a path or a payload someone else wrote costs what its
worst shape costs, and that shape is the attacker's to send: the check of U+0000 in a request's body
read a place for every hit, and a body of under a million bytes — 110,000 texts each the character
alone, or 30,000 objects nested by a key that is the character — held the service for seconds,
while every test of a typical body passed in a millisecond. So, for every check the change adds over
such input, ask what shape makes it slowest — every place a hit, the deepest nesting, the longest
key, the most entries the size limit lets through — and write that shape as a test with a bound
(`DENSE_BODY_BOUND_MS` of `null-character.spec.ts`), measured on the check before its fix, so that
the bound fails where the defect was. A **Blocker** when the input reaches it before a sign-in.

**A check on a path compares what the file system resolves, never the text written.** A path an
agent or a member writes is passed by every spelling the file system reads as the same place: `..`,
`//` and `./` normalized away, a case the file system ignores (macOS's is case-insensitive by
default), an alias of a folder (macOS's `/System/Volumes/Data` firmlink). The rule of the folders
anyone writes (`WRITABLE_PROGRAM`) was passed as `/TMP/x` once, then as `/tmp/../tmp/x` and through
the firmlink, each found by a later review. So, for every check the change adds over a path, ask what
place the file system opens for it, compare that — the path normalized (`posix.normalize`), in the
case the file system reads, its aliases named —, and write each spelling as a test that fails with
the normalization removed.

**A large change is reviewed in parallel.** When it touches more than one
package, or more than about fifteen files, give each area to its own agent
(`Agent`, `general-purpose`), in one message: the backend files with
`references/backend.md`, the web files with `references/frontend.md`. Each runs
the scan on its files, reads them, and returns its candidates in the report's
shape with the line it read. You keep `references/cross-cutting.md`, which needs
the whole change, and you verify what they return ("Verify every candidate"): an agent's finding
is a candidate too.

## 4. Verify every candidate

Keep a finding only when all of these hold:

1. **It is in the change**: the line was written by it, or the change made an
   old defect worse or depends on it. A pre-existing defect in an untouched part
   of the file goes to "Classify" as a gap, at most.
2. **It breaks a stated rule**: you can name the section of its home that says
   so. "I would have written it differently" is not a finding.
3. **It is not an allowed shape**: each checklist lists them beside its rule —
   a guard through `common/assert`, a rule table, an edge adapter, a single
   inline ternary, `unknown` in a `catch`. Read them before keeping a branching
   or a typing finding.
4. **You re-read the line** in its file, after the scan or the agent pointed at
   it, and it still says what the finding claims — **and the contract it
   implements**: the port's method and its comment, the interface it fills. A
   line that looks wrong alone may do what its contract asks
   (`CodeHost.pullRequestCreateUrl` writes its branch as given, unencoded,
   because its port says the prompt hands it `[BRANCH]`, the placeholder the
   agent fills).

For a finding about behaviour — an invariant, a refusal, a race — prove it:
the statement sequence that reaches the bad state, or a test that fails. **A
finding that depends on a library, a tool or a system is confirmed only once that
library was run in the case where it fails**, on the system the case is of — a
container will do —, and is said to be "read, not tried" until then: our code
shows what it asks, never what is answered. A keychain missing on Linux was
reported as a start that waits for ever, read from our code alone; run there, the
module fell back to the kernel's keyring and lost the keys at the next restart.
**Every system the rule names is run**, not one for all: the words of a missing
keychain, read on a Debian bus, were not those of Fedora's. For a
rule the change adds, **invert it and run its spec**: if nothing fails, the
test is the finding — and **read why it fails**: an inverted test must fail on
its own assertion, never on a fixture it lacks run alone (a folder an earlier
test made, a state the order left), which fails the same with the rule in
place. **A spec that asserts two states of one thing at the same
time is a finding, not a proof**: the machine "Connecting" on Settings › This machine
beside an alert that it "is offline" is a contradiction pinned green.
`runner.spec.ts` asserts the alert "is connecting" and
`not.toContainText('offline')` beside the page's "Connecting": one state, read
on both.

**A rule a util adds is inverted against its own unit test, whose data reaches
every branch.** A test through the service that calls the util proves only the
branches its fixtures reach: the pull request watch's spec left every head
commit `null`, so the rule that keeps a moved head (`movedHeadsOf`) was never
read past its first case, and the rules of the review step (`listenedOf`,
`newestOf`, `outcomeOf`) were tested only through it. Each now has its cases in
the util's spec, built with `new`, and each inverted fails there.

**An inversion proves only what it runs, and a removal only what was made.** An
inversion that does not compile runs no test: its silence says nothing, so read
that the spec ran and failed on the rule's own assertion. **An inversion is checked
applied before its spec runs** (`git diff` of the file): a `sed` that matched no line — Prettier had
joined the two the pattern named — left the code as it was, and the end-to-end test, green on it, made
the rule look untested by its spec. **Inversions run from one script that backs each file up**,
applies each with a check that its text occurs once, and restores it: a shell loop over an unquoted
variable, which zsh passes as one word, copied nothing and inverted nothing, and the specs ran green on
the code as it was. **A test that asserts
something is gone first makes it exist**: the session's preparation spec
asserted a run's files removed after a refusal, and stayed green with the
removal inverted, because no start had written a file. The start now writes
`mcp.json` into the run's folder, the refusal test reads the TMPDIR it made, and
each inverted fails. **An inversion of a text changes one the test
shows**: the check that no page names the Runner stayed green with "Machine online" inverted, because the
sidebar of that test says "Machine connecting". Read the words on the screenshot first, then invert one
of them. **An inversion that removes the only use of a parameter
does not compile** (`noUnusedParameters`): the end-to-end stack stops before
its first test. Replace the line with a use that writes nothing
(`await Promise.resolve(givenBy);`), and read in the stack's log that the spec
ran. **A rule held by a value is inverted by giving it the value of the defect**, never by
removing its use: the API's sessions in UTC were inverted into the machine's zone
(`TimeZone=Europe/Rome`), and failed by the hour the defect was; removing the option left its constant
unread, and comparing it with another literal was refused by the typecheck — each a build of the stack
for nothing. **An end-to-end assertion on a sentence that groups rows reads it whatever other rows join it**:
the stack's database is shared by every spec of a run, so a notice naming "storefront" alone in its
spec names "bazaar and storefront" in the whole suite, singular turned plural — the test asserts the
notice that names its row and the words it must hold, never the whole sentence of one spec's data.
**An end-to-end assertion on a row's state sets that state in its own steps** — through the API or
`onE2eDatabase` —, never from the order of the specs: a Logs connector "not checked yet" read green
alone and red in the suite, where an earlier spec had tested it.
**A parameterised test's title is read in the run's verbose output** (`--reporter=verbose`): a `%s`
that prints the wrong column says the opposite of what the case proves, and nothing fails.
**An end-to-end action asserts its target before it acts**
(`await expect(button).toBeVisible()`, then `click`): a `click` waits for its
target up to the test's whole timeout, so an inversion that takes the target
away holds the run four minutes before it fails, where the assertion fails in
seconds and names what is missing.

**An idempotent write is proven from a state where it is missing.** A write
that does nothing when its row is there — an `ON CONFLICT DO NOTHING`, an
`ensure` — is invisible to a test whose fixture already holds the row: an
invitation accepted by a person the fixture made with their entitlement stayed
green with the acceptance's gift removed. The test deletes the row first, or
starts from a person made without it, and only then asserts it written.

**A test waits for every write it starts, and asserts the result after the
wait.** A write nobody awaits ends before the assertion on a free machine and
after it on a loaded one: a spec of the Runner's pairing read `connecting` for
`offline` in the gate alone, and one of Tillerly Desktop removed its folder
while the sign-in's token was still being written there (`ENOTEMPTY`). The test
waits for the write itself, never for a time. A helper that waits and gives up
in silence, as `eventually` of `runner-restart.spec.ts` does, proves nothing:
the assertion follows it. Delaying the write in the source, for one run, shows
whether the test waits for it.

**A failure that does not come back is a finding until its cause is named**,
never flakiness to run again: an `ENOENT` in the copy's staging folder, seen
once and let go, came back as eight tests failed in the gate — a Runner of the
machine swept every private `tillerly-…` folder of `$TMPDIR` it took for a
run's. **The stack writes its logs again at every run**: copy `e2e/.stack/logs/`
before running a failed spec alone, or its rerun erases the evidence. A test
waiting on a background loop's tick that never came is read in the database
server's log too (`docker logs tillerly-postgres-1`): a crash recovery inside
the container refuses every connection for seconds while the container itself
never restarts, and the tick lost there is the failure.

## 5. Classify

| Severity | What it is | What happens |
|---|---|---|
| **Blocker** | what a review rejects the change for: the rules of `CLAUDE.md`'s table and §5, a secret leaving its use, an invariant not held, `any`, a test switched off, a committed migration edited, a vendored primitive edited, a decision taken alone | fixed before the change is done, or the user decides |
| **Must-fix** | a rule of the standards broken by the new code | fixed in this change |
| **Gap** | a departure the change touched, whose fix is not small and mechanical | recorded in the node's **Against the standards**, in this change |
| **Ask** | the fix is a decision: a new table, endpoint, MCP tool, actor, background loop or dependency; rewriting what works; widening or narrowing what was asked | asked of the user, with the options and a recommendation — never decided by the reviewer |

No nits. A preference no home states is not reported.

## 6. Fix, then verify

1. Fix every blocker and must-fix that is mechanical and inside what was asked.
   The fix follows the standards too — it is code of this change.
2. Record each gap in its node. A suppression pruned (`npm run lint:prune`)
   changes `eslint-suppressions.json`, which the `build-and-tooling` node owns:
   its gap of the pruned suppressions moves with it, and `npm run
   docs:changed` runs right after the prune, in the same turn — otherwise the
   Stop hook asks for it once the work looks done. **The prune is the last edit
   before `verify`**, after every fix of the review: a fix made after it leaves
   the suppression of the defect it removed, unused, and `verify`'s lint stops
   on it minutes in.
3. Put each **Ask** to the user (`AskUserQuestion` when the session is
   interactive), and do not call the change done while one is open.
4. Run the scan again on the files you touched, and the lint on them — a fix a review asked for is
   new code, and a regular expression written for a security finding was refused by `concise-regex`
   only in `verify` —, then `npx prettier --check` on
   every file of the change — a script that edits a file after it was
   formatted undoes the format, and `verify` stops on it minutes later —, then
   `npm run verify` (whose
   `e2e:changed` refuses a change of the API or the dashboard with no end-to-end
   spec changed), then `npm run e2e` (D131). **Prettier is
   run from the repository's root, never from a package's folder**: it reads the
   `.prettierignore` of the folder it starts in, so a `--write` from `apps/web`
   rewrites the fixtures compared byte for byte
   (`apps/web/src/features/prompts/spike-fixtures/`). **A new end-to-end fixture, or a
   change to one every spec uses, is tried on one spec first**
   (`npm run e2e -- tests/<one>.spec.ts`), then the whole suite:
   `e2e/tests/support/answers.ts`, the fixture every spec takes its `test`
   from, reads the body of every answer the pages read, and a body read after
   its page navigated, or of a request the dashboard abandoned, holds a test
   up to its whole timeout (four minutes, `e2e/playwright.config.ts`) unless
   bounded, as `BODY_WAIT_MS` bounds it — a fixture run untried pays its
   defect in every test of the suite. **So is every spec the change wrote or
   changed**, alone, before the whole suite
   (`npm run e2e -- tests/<spec>.spec.ts`): a step that waits for a page the
   flow no longer reaches holds the whole run up to that test's timeout.
   **An end-to-end spec written or changed is held to its boundary at once**,
   `npm run boundaries` run right after it is written: `e2e/` imports the
   API's contracts and never the Runner's protocol
   (`scripts/check-boundaries.mjs`) — `desktop-sign-in.spec.ts` reads the
   pairing's shapes from `@tillerly/contracts/runners/` —, and otherwise only
   `verify`, minutes later, says so. **So is a file added to the protocol, or one that names a
   vendor**: the protocol names no vendor but in its homes (`NAME_HOMES` of
   `scripts/check-boundaries.mjs`), and a list of the code hosts written there was refused only by
   `verify`. **And to its types**, `npm run typecheck -w
   @tillerly/e2e` beside it: Playwright runs a spec without typechecking it, so
   a spec that passes alone can still hold a wrong type — `page.waitForResponse`
   answers a `Response`, never the `APIResponse` of `page.request` — that only
   `verify` reports. **So is a file of `e2e/vendors/` changed**: Node strips its
   types and runs it, so the specs that drive it pass while it holds a wrong one —
   `concat` on a list declared `as const` refuses the strings it is given — and
   only `verify`'s typecheck, minutes later, says so. **A test held in `fixme` while it waits
   on another workstream is split**, so that the assertions that do not wait
   run now: a sign-in test held whole on the API behind it also hides what its
   page already says wrong — what Settings › This machine's "Pair another machine"
   tells the member in the application, which `RunnerPage.test.tsx` reads on
   its own.
5. **Watch the videos** of that run (below). What they show wrong is a finding
   like any other: classified ("Classify"), fixed, then `npm run e2e` again and the
   video watched again.
6. A finding you could not fix and did not ask about does not exist: every
   finding ends fixed, recorded, or asked.

### Watch the videos

A green end-to-end test proves what it asserts, and nothing it does not. A
person watching the same flow sees what no assertion reads: a toast of an
error, a spinner that never stops, an empty state flashed before the rows, a
label overlapping its neighbour, a raw key of the bundle, a figure that reads
`NaN`. So **every test is filmed** (`video: 'on'` in
[`e2e/playwright.config.ts`](../../../e2e/playwright.config.ts), at the
viewport's 1280 × 720), passed or failed, and the review watches it.

1. After a green `npm run e2e`, make the videos readable — contact sheets of the
   frames where the page changed, in order, with the first and the last frame
   always kept (a test lasts a second or two: its end state is its last frame):

   ```bash
   node .claude/skills/standards-review/frames.mjs <spec name>...   # e.g. outcomes run
   ```

   With no argument it does every test of the run. The videos are in
   `e2e/.stack/results/<test>/video.webm` and in the HTML report
   (`e2e/.stack/report/`); the sheets land beside them. It needs `ffmpeg` on
   the PATH. A test that opens a second browser — a person signed out, another
   member — opens it with `filmedContext` (`e2e/tests/support/contexts.ts`):
   Playwright films only the contexts it makes, and `browser.newContext()`
   leaves that half of the flow unfilmed.
2. **Open every sheet** (`Read` on the PNG) of the specs the change wrote or
   changed, and of every spec of a flow it touches. A sheet is twelve frames;
   read them in order, as the person would live them. Then open the
   screenshot the test ended on (`test-finished-1.png`, printed beside the
   sheets): **a video lags the page by up to a second and loses its last
   moments**, so the end state is read on the screenshot, never on the last
   frames.
   - What stays wrong over many frames — a text clipped, overlapping, outside
     its box, a contradiction on one screen — is a finding as it is seen.
   - A **state** seen in the video — a switch, a button enabled, a row's
     words — is kept only once the screenshot or an assertion confirms it: the
     frames may show the page as it was a moment before. When it matters, the
     assertion is added to the spec, and it is the proof.
   - An assertion the video does not show is a test to strengthen: Playwright's
     `toBeVisible` does not need an element on screen, so a text inside a pane
     that scrolls passes out of view. The spec brings it into view
     (`scrollIntoViewIfNeeded`), as the person would scroll to read it
     (`connectors.spec.ts` scrolls a connector's detail to its test's answer).
   - An assertion after an action reads what the action changed: a state already
     on screen before it is asserted before the action, and after it the spec
     waits for the action's own answer. The Runner's link spec asserted "Your
     machine is not connected" after Save and list, a note the page showed on
     load, and ended before the save answered, its button still spinning in the
     last frame: it now asserts the note first, waits for the folder's save and
     its button settled, then reads the Runner's stream.
3. Read each against three things, and write down what does not hold:
   - **What the flow must do** — the spec's intent, the owning node, the plan's
     decisions: every step happens on screen in the order the test claims, the
     end state is the one the person expects, and nothing appears that a
     person would stop at — an error, a 4xx or 5xx notice, a stuck loader, a
     wrong count, a page that jumps.
   - **The design** — [`design/dashboard/`](../../../design/dashboard/README.md)
     (its screens, principles and tokens): the layout and its regions,
     alignment and spacing, truncation and overlap, the palette and the glyphs
     of states, the words — `CONTEXT.md`'s, never a key of the bundle, `undefined`,
     `NaN` or `Invalid Date`.
   - **The test itself** — the video shows the flow the spec's title and its
     row in [`testing.md`](../../../documents/testing.md) claim. A test that
     reaches its state by another path, or whose video shows nothing of what it
     asserts, is a test to strengthen (**Must-fix** when it is the change's).
4. What is wrong is classified as every finding is: **Must-fix** when the
   change made it, **Gap** in the owning node when it was there before and its
   fix is not small, **Ask** when the fix is a design decision. A fix is code:
   the gate and `npm run e2e` run again, and its video is watched again.
   **A gotcha or a task drawn from a video is reproduced first** — by a test
   that fails, or by the sequence of statements that reaches the state — and
   only then recorded: a video can show a waiting session still naming a
   machine just replaced, which is the alerts banner before its next read
   (`SLOW_MS`, 15 s, `apps/web/src/features/overview/queries.ts`), while the
   stored wait moved within milliseconds
   (`apps/api/test/integration/runner-replace-wait.spec.ts`). Recorded
   unproven, it would plan a feature that already exists.
5. A test that opens no page has no video — it proves an API through its
   answers, and its assertions are its review; the report says so. A video
   shows one theme and one width, the ones the test drove: light and dark,
   the sidebar collapsed and the API refusing stay the browser's check
   (CLAUDE.md §4) unless a test drove them.

The videos never leave the machine: they show the stack's pages, and are
git-ignored with the rest of `e2e/.stack/`.

## 7. Report

In the language of the conversation, short, and before the summary of the work:

```markdown
**Review** — 12 files (api 7, web 4, documents 1); scan: 9 candidates, 3 kept.

Blocker
- [runs.service.ts:88](apps/api/src/runs/runs.service.ts#L88) — read-then-write on the slot
  (nestjs-backend, "Ask which statements can reach the state") — fixed: partial unique index + P2002 mapped.

Must-fix
- [RunRow.tsx:31](apps/web/src/features/runs/components/RunRow.tsx#L31) — `'Queued'` in JSX
  (react-frontend, law 3) — fixed: `t('runs:status.queued')`.

Gap
- `runs/dispatch` — branching in `dispatch()`, pre-existing — recorded in runs.md, Against the standards.

Ask
- the change needs a new endpoint `GET /api/…` — options and recommendation below.

Videos — 6 tests watched (outcomes 2, run 4), 9 sheets: the toast of a refusal on
run.spec's cancel, 00:00:07 — fixed; outcomes 3 has no page.

Not checked: the page in the browser (light/dark, sidebar collapsed, API refusing).
```

- **State what you actually checked**, and what you did not: the scan, the
  files read, the references walked, the specs inverted, the videos watched. The definitions of done
  of both standards ask for it.
- Say plainly what a review cannot do: looking at a page in light and dark,
  wide and with the sidebar collapsed, and with the API refusing, is the
  browser's (CLAUDE.md §4); name it as not done unless it was.
- No findings is a valid result. Say so in one line, with what was checked.

## 8. The retro

Once the review's findings are fixed, recorded or asked and the gate passed, invoke
[`retro`](../retro/SKILL.md): what worked, what did not and why, each lesson turned into an
action. The Stop hook (`scripts/check-retro.mjs`) asks for it when a session that ran this review
would end without it.
