# Contributing to Tillerly

Thank you for wanting to change Tillerly. This file says how a change is made here, so that it can be
merged: the method, the gate it passes, and the sign-off of every commit. How to run Tillerly from a
checkout is in the README's [Development](README.md#development).

Reporting a vulnerability is not a pull request nor an issue: read [SECURITY.md](SECURITY.md).
Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## The method

The repository's working rules are [CLAUDE.md](CLAUDE.md), for a person and for an AI agent alike.
In short:

1. **Read the graph before the code.** [documents/GRAPH.md](documents/GRAPH.md) names every feature's
   node and what it owns: read the node of what you change, then the nodes it depends on. The words
   — of the code, of the screens, of this file — are [CONTEXT.md](CONTEXT.md)'s, and so are the
   decisions (`D…`): a change that goes against one says so, and asks.
2. **Write the code as the skills say.** [`.claude/skills/`](.claude/skills/) holds the standards:
   `nestjs-backend` for `apps/api` and `apps/runner`, `react-frontend` for the dashboard, and
   `standards-review`, the review every change is read against. Much of the code predates them: new
   code follows the skills, never the file next to it.
3. **Move the documents with the code**, in the same change: the nodes that describe what changed,
   `documents/graph.json`, `CONTEXT.md` when a word or a decision did, the README when what a person
   sees did. `npm run docs:changed` refuses code that moved without its nodes.
4. **Write or change an end-to-end test** (`e2e/tests/*.spec.ts`, D131) with every change to
   `apps/api`, `apps/web`, `apps/admin` or `packages/ui`: the flow it passes through, driven in the
   browser as the person using it would. A refactor strengthens the test of the flow it touches.
   `npm run e2e:changed` refuses the change without one.

## The contracts change by addition only

What the API answers and what it reads — a module's `*.validators.ts`, `*.types.ts`,
`*.interface.ts`, `*.errors.ts` and `*.constants.ts` — and the Runner's protocol
(`apps/runner/src/protocol/`) are read by versions of Tillerly Desktop already installed. A field is
added; it is never removed, renamed nor changed while a supported version reads it (D137, D173). The
tests parse what the API answers with the contracts of each published version, and a change that
breaks one is refused.

## The gate

A change is ready when, on your machine:

```bash
npm run verify   # the format, the lint, the types, the boundaries, the tests, the documents, the public text
npm run e2e      # the end-to-end tests, on a stack of their own
```

both pass. A pull request runs them again (`.github/workflows/verify.yml`), with the check of its
sign-offs (`.github/workflows/dco.yml`).

## The sign-off of every commit

Tillerly takes contributions under the [Developer Certificate of Origin](https://developercertificate.org):
by signing off a commit, you certify that you wrote it, or otherwise have the right to submit it
under the project's licence, Apache-2.0. A contribution is licensed under it, as the
[License](LICENSE)'s section 5 says.

Sign off each commit with `git commit -s`, which adds the line

```text
Signed-off-by: Ada Lovelace <ada@acme.example>
```

with your `user.name` and `user.email`: they must be the commit's author's. A pull request whose
commits are not all signed off this way fails its DCO check, which names them. To sign a branch
already pushed:

```bash
git rebase --signoff origin/main
git push --force-with-lease
```
