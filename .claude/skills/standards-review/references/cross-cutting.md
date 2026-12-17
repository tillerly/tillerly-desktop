# Cross-cutting checklist — every change

What no single package shows: whether the change is the one asked for, whether
the packages still agree, and whether the documents still tell the truth.
Walked by the reviewer who holds the whole change, never handed to an agent of
one area.

## Scope and decisions

- **Is it the change that was asked?** Not wider — a refactor nobody asked for,
  a file reshaped on the way — and not quietly narrower because a part was hard.
  Either is an **Ask**.
- **Did the change take a decision alone?** A new table, endpoint, MCP tool,
  actor, background loop or dependency (`package.json`, the lockfile); a change
  of what an agent may do (permissions, MCP tools, the credentials its session
  receives); a change of how credentials are stored, decrypted or shown;
  rewriting or deleting what worked. Each needs the user's yes **and** its row in
  `CONTEXT.md`'s Decisions. Approved but not recorded: a **Must-fix**. Not
  approved: a **Blocker** and an **Ask**.
- **Was a recorded decision contradicted?** Read the decisions the owning nodes
  cite (D-numbers). The change follows them, or it is an **Ask** to amend one.

## The packages still agree

- **An API view, body or query changed**: every reader in `apps/web` compiles
  against it *and* means the same thing by it; MSW handlers and fixtures follow
  the contract; a bound the form checks is still imported, not restated.
- **A new refusal `code`** in a `*.errors.ts`: the dashboard's errors bundle
  (`apps/web/src/lib/i18n/en/errors.ts`) says it in words the member can act on,
  and the page shows it where it happens.
- **The protocol changed** (`apps/runner/src/protocol/`): both the API and the
  Runner read the new shape; the specs that run the two together pass; an older
  Runner meeting the newer API (members update at their own pace) is refused
  clearly or still works — never half-works.
- **A harness's two halves** (the API's descriptor, the Runner's adapter) still
  agree: `claude-harness-pair.spec.ts` or its sibling covers what changed.

## The standing constraints (CLAUDE.md §5)

All **Blockers** when broken:

- the API still listens on `127.0.0.1` only; no CORS; no `GET` that writes; no
  body parser other than JSON;
- **no secret leaves its use** — not in a log, a view, a prompt, a run log, an
  error message, a Jira comment or a Confluence page; `apps/api/.env` and
  `TILLERLY_TOKEN_KEY` untouched, unprinted, uncommitted;
- one `fetch`, in the web's HTTP module; no vendored shadcn primitive edited;
- no committed migration edited; a new one read for a table or a column dropped or retyped, and an enum redefined;
  `npm run db:migrate` only against a copy;
- `npm run build` not run to check the change; nothing committed or pushed
  unless the user asked.

## Security (`nestjs-backend/references/security.md`)

- Every new route answers to exactly one rule of the local-access policy, and
  its throttling tier is right: tight for what is reached without a token.
- Every input from outside — the browser, a Runner, an agent, a ticket, a pull
  request comment, a harness's output — is untrusted: parsed by a schema, never
  interpolated into a command, a path, a query or a prompt's instructions.
- What an agent may do did not grow by accident: the tools of its role, its
  permissions, the hosts its sandbox reaches, the credentials in its job.
- A token compared in constant time, stored hashed (HMAC with `TILLERLY_TOKEN_KEY`),
  shown once.

## Tests prove the change

- The behaviour the change adds or alters has a test that **fails when the rule
  is inverted** — tried for every invariant, refusal and guard the change added.
- No test switched off or focused (`test-switched-off`); no assertion weakened
  to make a test pass; a deleted test is justified in the report.
- **An end-to-end test moved with the change** (D131): a change of
  `apps/api/src`, `apps/api/prisma` or `apps/web/src` writes or changes a spec
  of `e2e/tests/` that drives the flow it passes through — no exception, a
  refactor strengthens the test of the flow it touches. `e2e:changed` only sees
  that a spec moved: read it, and keep it as a finding (**Must-fix**) when it
  does not reach the changed code, asserts nothing the change could break, or
  passes with the change inverted. `npm run e2e` ran green after the fixes, and
  the report says so; a change of the Runner alone is its own tests'.
- **A new call to a vendor came with the way the stack fakes it**: an address
  the service calls is the card's URL or under it, so that `e2e/vendors/`
  answers it on the stack's port, and the fake is part of the change. A call to
  a fixed address no spec can reach is an **Ask**, put to the user with the
  design, not found while building. GitLab's agents' MCP server is the shape
  that holds: `/mcp` under the card's REST API URL (D166), which
  `e2e/vendors/fake-gitlab.ts` answers.
- **Its cases are read off the plan's step**: what the step says the change
  proves (its list in `documents/plans/`) is each a case of the spec, checked
  one by one — not the cases of a similar spec it was copied from.
- **Its videos were watched** (SKILL.md, "Watch the videos"): every test of the
  specs the change moved, and of the flows it touches, read frame by frame
  against what the flow must do and the design (`design/dashboard/`). An error
  on screen, a stuck loader, a raw key, an overlap, a state that differs from
  the design is a finding, even in a green test.
- `npm run verify` passes after the review's fixes — the format, the typecheck,
  `boundaries`, the tests of the three packages, `docs:changed`, `e2e:changed`.

## The documents tell the truth (CLAUDE.md §2)

`npm run docs:changed` proves a node **moved** with its code; only reading
proves it is **true**:

- the owning node's prose says what the code does now — no sentence describing
  the old behaviour, no endpoint, refusal or file that no longer exists;
- every file added, and every file whose first export changed, has its row read in
  the node's generated file (`documents/generated/<node>.md`, D190): the comment above
  its first export says what the file is for, not what one export does;
  `documents/graph.json` gives every new file an owning node's `code`, and a new
  node its entry and its edges; `npm run docs:write` was run;
- **Gotchas** has what the change hit that the next person must know;
  **Against the standards** gains the gaps this change opened or recorded, and
  loses the ones it closed;
- a flow the change touched keeps its Mermaid diagram right, in its node and its
  guide under `guides/`;
- `CONTEXT.md` when a term, an invariant or a decision changed; `README.md` when
  what the tool is, needs or works with changed, `CONTRIBUTING.md` when how it runs from a
  checkout did (D209);
- **a security gap closed is searched for where it is still told as open**: the words that
  describe it — the credential, the host, the file, "can read", "is not" — are grepped in
  `documents/`, `guides/`, `SECURITY.md`, `README.md`, `CONTEXT.md`, `.claude/skills/` and the
  code's comments, and each sentence is rewritten in the same change. No check sees one: the
  documents went on saying that a session's network was open and its credentials readable after
  both were closed, and a reader believes the document;
- **the comments in the code** say what it does now: a comment describing the
  old behaviour, a usage line naming an old command, a name of a removed file is
  a finding, like a stale node.

## Words and names

- Code, file names and comments in English; the words on screen and in the
  documents are `CONTEXT.md`'s, with its meanings — a word the glossary lacks is
  added through a decision, or not used.
- **Generic, never one company's**: no real company's name in code, documents,
  fixtures or examples; fixtures use `acme`. Every mechanism works for any
  organization.
- The comments match the density and voice of the code around them.
