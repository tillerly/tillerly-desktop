# Contributing to Tillerly

Thank you for wanting to change Tillerly. This file says how a change is made here, so that it can be
merged: how Tillerly runs from a checkout, the method, the gate a change passes, and the sign-off of
every commit.

Reporting a vulnerability is not a pull request nor an issue: read [SECURITY.md](SECURITY.md).
Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Run Tillerly from a checkout

You need Node 22.12 or later (`.nvmrc` pins 24), Docker (the development database runs in it), git, and
Claude Code, logged in.

### The first time

```bash
npm install
# Once, from the repository's folder: the key the service keeps its tokens' hashes with, the
# platform's token, the password you sign in with and where the emails go, in apps/api/.env (git
# ignores it). It never replaces a file already there.
[ -e apps/api/.env ] || (umask 077; printf 'TILLERLY_TOKEN_KEY=%s\nTILLERLY_PLATFORM_TOKEN=%s\nTILLERLY_DEV_PASSWORD=%s\nTILLERLY_SMTP_URL=smtp://127.0.0.1:1025\n' "$(openssl rand -base64 32)" "$(openssl rand -base64 32)" "$(openssl rand -base64 18)" > apps/api/.env)
```

Then add the database's password and its address to `apps/api/.env` by hand, the same password on
both lines (hexadecimal, so that the address needs no escaping):

```bash
TILLERLY_DATABASE_PASSWORD=<openssl rand -hex 24>
DATABASE_URL=postgresql://tillerly_user:<the same password>@127.0.0.1:5432/tillerly_db_postgres
```

- Keep the file to yourself: it holds the keys and the passwords. No agent session reads a `.env`.
- Keep `TILLERLY_TOKEN_KEY`: changed or lost, each Runner pairs again and an invitation not yet
  accepted stops working.
- PostgreSQL takes its password when it first creates its data: changing it in the file afterwards no
  longer opens the database.
- `TILLERLY_DEV_PASSWORD`, 12 to 128 characters, is set again at every start: change it in the file and
  start again.

[`apps/api/.env.example`](apps/api/.env.example) lists what else the file may hold, and
[the configuration's node](documents/configuration-and-bootstrap.md#environment-variables) every
variable, its default and who reads it. `TILLERLY_PORT` and `TILLERLY_DATA_DIR` belong in the shell,
where Vite and the Runner read them too.

### Start it

```bash
npm run dev
```

It starts the database, builds the Runner, and starts the API on port 4100 and the dashboard, with hot
reload, on http://localhost:5173. Sign in there as `developer@localhost` (`TILLERLY_DEV_USER_EMAIL`)
with `TILLERLY_DEV_PASSWORD`. The API restarts at every change to its code or to the Runner's protocol.

- **The Runner**, which runs the sessions, is started by hand in a second terminal:
  `npm run dev -w @tillerly/runner`. Not paired, it prints a link and a code: open the link, or enter
  the code on Settings › This machine, and choose **Pair with this code**. Pair only a Runner you
  started yourself: it runs your sessions with your credentials. Start it again after a change to its
  code; Ctrl+C stops it, and the sessions it runs.
- **The emails** go to Mailpit, started beside the database: nothing leaves your machine, and
  http://127.0.0.1:8025 shows them.
- **The control panel** (`apps/admin`) is at http://localhost:5173/admin. A super admin is made with
  `TILLERLY_PLATFORM_TOKEN`, through `/api/platform` on the API's own port
  ([tenancy](documents/tenancy.md#the-control-panel)).
- **Tillerly Desktop**: `npm run app:dev -w @tillerly/desktop` opens it on the API and the dashboard of
  `npm run dev`; `npm run app -w @tillerly/desktop` on its own bundles. The first start downloads
  Electron, about 100 MB.

An installed Tillerly Desktop and a checkout run side by side, each with its own services, port and
folders.

### The data of a checkout

The database is in the Docker volume `db-postgres`. `npm run db:down` stops it and keeps the data;
`docker volume rm tillerly_db-postgres` after it deletes them. The rest is in `~/.tillerly`
([what each file is](documents/configuration-and-bootstrap.md#the-data-directory)), and the Runner's
clones in `~/.tillerly-clones`. Back the database up with `pg_dump`, and keep the two keys apart from
it — `~/.tillerly/secret.key` and `TILLERLY_TOKEN_KEY` —: a backup holding them opens every credential.

`npm run db:migrate -w @tillerly/api -- --name <change>` creates a migration after a change to
`schema.prisma`, on the database of `DATABASE_URL`, yours: stop the service, copy the database
(`CREATE DATABASE tillerly_db_copy TEMPLATE tillerly_db_postgres`) and point `DATABASE_URL` at the copy
first.

### Build the installer

```bash
npm install
npm run package
```

It writes Tillerly Desktop's installer for the machine it runs on into `apps/desktop/release/`: an
AppImage on Linux, a DMG on macOS, named with its architecture (`Tillerly-<version>-arm64.dmg`,
`Tillerly-<version>-x64.dmg`). Unless `CSC_LINK` or `CSC_NAME` is set it is unsigned: it runs only
on the machine that built it, and does not update itself. `npm run package -- --release`, the release
workflow's, refuses to build one that would not be signed and notarized.

### Find your way

| Folder | What it is |
| --- | --- |
| `apps/api` | The service: NestJS, its Prisma schema and migrations, the agents' prompts |
| `apps/runner` | The Runner, which runs the sessions on a person's machine, and the protocol it speaks with the service |
| `apps/desktop` | Tillerly Desktop, the application that carries them, and its installer |
| `apps/web` | The dashboard: React and Vite |
| `apps/admin` | The control panel of the hosted service |
| `packages/ui` | The interface the dashboard and the control panel share |
| `e2e` | The end-to-end tests |

Every script of the repository is in [the commands](documents/generated/commands.md). To add a harness
beside Claude Code, read [the descriptor and the
adapter](documents/harness.md#the-descriptor-and-the-adapter).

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
   `documents/graph.json`, `CONTEXT.md` when a word or a decision did, the README when what Tillerly is, needs or
   works with did. `npm run docs:changed` refuses code that moved without its nodes.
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
