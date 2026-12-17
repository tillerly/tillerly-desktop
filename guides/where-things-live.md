# Where things live: the data and its source of truth

This guide follows the data: what the service keeps in its database, what sits in files around it,
what stays on the member's machine, and what lives in the outside services and is only read there.
For each fact it says which place is the source of truth, and how the service keeps up with the
places it does not own. It ends with backups, and with what would move where with the hosted service.

It tells Tillerly Desktop installed on a person's own machine, which runs the service there for that one
person (D183). Where it names an organization, its members, its admins or its invitations, it tells the
hosted service, planned and not offered. Where a checkout differs, for who develops Tillerly, it says so.

## Five places

Today one machine holds four of them: the service with its database, the data folder, the Runner's
clones and the member's own files. The fifth is the outside services.

```mermaid
flowchart TB
    subgraph M["The member's machine, today also the service's"]
        SV["The service"]
        DB["PostgreSQL, Tillerly's own: people, projects, plans, runs, tickets, Steps, events"]
        DF["Data folder: the database's files and copies, the Runner's files, session files, plan folders"]
        KC["The system's keychain: the service's keys"]
        CL["The Runner's clones, beside the data folder"]
        MF["The member's own: repositories, worktrees, harness login, git login"]
        AG["The agents' sessions, run by the Runner"]
    end
    subgraph O["Outside services"]
        TT["Ticket tracker: tickets, comments, epics"]
        CH["Code host: code, branches, pull requests"]
        CI["CI provider: builds"]
        DOC["Documentation: ADRs, domain model"]
        LOG["Logs: production errors"]
    end
    SV --- DB
    SV --- DF
    SV --- KC
    TT -->|"read live, comments every 2 min"| SV
    CH -->|"pull requests and comments every 2 min"| SV
    CI -->|"builds every minute"| SV
    CH -->|"fetched before each session"| CL
    CL --> AG
    MF --> AG
    LOG -->|"read by the triage"| AG
    DOC -->|"read by the planner and resolvers"| AG
    AG -->|"bugs, tickets, comments, as the person"| TT
    AG -->|"ADRs and terms, by the publisher"| DOC
    AG -->|"pushes of its tickets' branches"| CH
```

## The database: what the service owns

The service keeps one PostgreSQL 18 database (D109, replacing SQLite, D23). Tillerly Desktop brings
PostgreSQL with it, and the service starts and stops it: nothing to install, and no password, since only
the system's user reaches it, on a socket of the machine and never on the network (D184). Its files are in
the data folder (below). From a checkout it runs in Docker Compose instead: `npm run db:up`
starts it, and `npm run dev` runs that first. Its data is then in a Docker volume, `db-postgres`, it
listens on `127.0.0.1:5432` only, and its password and `DATABASE_URL` are written by hand in the
service's `apps/api/.env` (D113). For the hosted service it would be the provider's managed one (D110). It
is the source of truth for everything the tool itself decides:

- **people**: the person of the machine; with the hosted service, the organization, its members, teams,
  roles and invitations (an invitation's link only as a hash and, sealed, as the link to copy again);
- **configuration**: each member's projects, their connectors by role, their triage schedules,
  their settings, the organization's limit of resolvers, the harness each member chose;
- **credentials**, encrypted ([safety-and-secrets.md](safety-and-secrets.md));
- **policies and prompts**: the rules of each member's Policy, the commands of their command secrets
  (never the values), what their sessions asked permission for, and their own prompts with every version;
- **runs**: every **session**, its log lines, its cost, why it waited or failed;
- **the agents' state**: the tickets the resolvers hold, their branch and pull request, and the
  **human actions** waiting for someone (decision "Agents keep state through the workflow MCP
  tools": atomic claims, validation, one source for the dashboard);
- **plans**: their conversation, the planner's questions and answers, and every draft;
- **the Builder**: each **Builder ticket** and the state of each of its **Steps**;
- **builds** of each open pull request's head commit, as last read;
- **domain events**: the **outbox**, written in the same transaction as the fact it announces, so no
  event is lost when the service stops;
- **Runners**: each person's Runner, the hash of its token, when it was last seen.

Several callers write at once: the dashboard, the loops, the Runners' reports and the agents' tools.
So the database also holds the rules no race may break: one holder per tracker ticket in an
organization, one triage at a time per project, one follow-up session waiting per ticket, an admin
in every organization, one organization per person. A rule like these is a unique key, a partial
unique index, a `CHECK` or a trigger of the database, not a check the code makes before writing
([persistence](../documents/persistence.md#what-postgresql-holds-and-what-holds-the-rest)).

**Nothing is carried over from SQLite** (D109, as D20 for online): the connectors, the credentials,
the projects, the Runner's pairing and the triage schedules are made again.

What it does **not** hold:

- **the tickets of the projects**: the Builder reads them live from each tracker site, at most the
  1,000 most recently updated per site, and keeps none (decision "The service reads Jira itself,
  read-only, with its own token");
- **the code**, and the content of pull requests;
- **the run tokens**, kept in memory while their run lives (and by the Runner, in its journal); a
  run keeps only a keyed fingerprint of its token, which a Runner's hello is checked against after a
  restart (D94);
- **the plan usage** of a member's harness, kept in memory as the member's Runner last reported it;
- **which Runners are connected now**, kept in memory; only when each was last seen is stored.

A restart of the service forgets what is in memory. The Runners fill it again within seconds: each
says hello with the runs it holds and their tokens, and reports the plan usage.

## The data folder

Everything the service and its Runner write as files, but the Runner's clones and the logs of the two, lives
in one folder, the application's: `~/Library/Application Support/Tillerly` on macOS,
`~/.local/share/tillerly` on Linux (D184). From a checkout it is `~/.tillerly`, which can be moved:
an installed Tillerly and a checkout never share a file. Every entry is listed in
[configuration-and-bootstrap](../documents/configuration-and-bootstrap.md#the-data-directory); what
matters for a decision:

- **The database's files**, in `api`, and the copies the service takes of them before an update changes the
  database, in `backups`. From a checkout neither is here: the database is in its Docker volume (above).
- **Not the keys.** The key that encrypts every credential, and the one of the hashes of the tokens and
  pairing codes the service checks (D95), are made at the first start and kept in the system's keychain
  (D184), so that a copy of this folder alone opens no credential. From a checkout the first is a file of
  this folder, `secret.key`, and the second is in the service's own `.env` file (`TILLERLY_TOKEN_KEY`).
- **The Runner's files**: its pairing (the service's address and its token), a journal of the runs
  it holds and of the reports the service has not taken yet (so a session that ended while the
  service was away ends as it did), the MCP servers it hides from the sessions, the commands this machine
  confirmed (D160), and the machine's settings (D176).
- **A running session's files**: the harness's settings and its MCP configuration, which hold
  credentials, removed when the session ends; the Runner sweeps what a crash left every 5 minutes.
- **A plan's folder**: the working folder of its planner and publisher sessions. The harness keeps
  the plan's conversation in its own folder, not in this one: Claude Code files it under the
  member's home by the session's working folder. The service keeps the conversation's id, which the
  next turn resumes, and the messages, which replay it when it is lost.

## Beside the data folder: the Runner's clones

For a member whose projects come from their code host, the Runner keeps its own clone of each
repository in a folder named after the data folder with `-clones` added, `Tillerly-clones` on macOS
(D83). Before
each session it clones the repository if it has none, else fetches it; when no triage or planner of
its own is reading the clone, it moves the working tree to the tip of the project's base branch.

**The tickets' repositories** sit beside the clone, as they would beside a clone of the member's
folder (D86). Each ticket a resolver works on has one, in a folder
named after the repository with `.tickets` added, one folder per slot: its worktree, and its git
data in a folder of its own, out of any `.git`, borrowing the clone's objects. The resolver's git runs there, in its
sandbox; the Runner makes it, fetches into the clone and pushes from it. The worktrees of the older
layout, in a folder ending `.auto-resolver`, stay where they are, with anything not pushed.

The clones are beside the data folder, not inside it, because the resolver's sandbox denies the data
folder whole, and its checks must reach the worktrees. The Runner never deletes a clone or a worktree
on its own: a worktree may hold work not pushed, and the machine is the member's. A resolver
asks it to remove the repository of a ticket it saw merged or declined, and the member deletes the
others from Settings › Worktrees, where their Runner lists them (D84).

## On the member's machine

What the service never copies:

- **the repositories folder** of a member whose projects come from it: the Runner finds each
  project's clone there by its git remote, as it is when the session starts. Its `.env` files and
  local secrets stay there (D9), hidden from the agents;
- **the worktrees** of the resolvers, beside each repository, one per ticket, on `fix/<ticket>` or
  `feat/<ticket>`, or on the existing branch chosen at **Start Workflow** (D136), each in a repository of its own (above);
- **the harness and its login** (D7): the member's Claude Code, logged in to their account, the
  MCP servers authorized in it, and the conversations of its sessions, a plan's included. The
  Runner reports what it finds, every 5 minutes and on request;
- **the git login**, with which the Runner clones, fetches and pushes the resolvers' branches. It
  never reaches a session's sandbox, which cannot reach the code host either (D87).

## In the outside services

The service reads them, and writes nothing there itself. The agents write, as the person (D11).

| Service | What lives there | Read by | Written by |
| --- | --- | --- | --- |
| Ticket tracker (Jira, GitHub's issues or GitLab's) | tickets, their comments and status, epics | the service, read-only: the Builder's list, a ticket copied once at Start, the comments | the triage creates bugs; the publisher creates the epic and the tickets with their links; resolvers comment and move tickets |
| Code host (Bitbucket, GitHub or GitLab) | code, branches, pull requests, review comments | the service, read-only: pull requests, comments, repositories; the Runner fetches code | the Runner pushes the resolvers' branches; the human opens the pull request, replies and merges |
| CI provider (Buildkite, GitHub Actions or GitLab CI) | builds, and the logs of a red one | the service, read-only | nobody from the tool |
| Documentation (Confluence today) | ADRs, the domain model | the planner and the resolvers, through their MCP server | the publisher |
| Logs (Datadog today) | production errors | the triage, through its MCP server | nobody from the tool |

## Which place is the source of truth

| Fact | Source of truth | How the service keeps up |
| --- | --- | --- |
| A ticket's summary, description, status and sprint | the tracker | read live for the Builder; copied once into a started ticket's plan (decision "T1 is a copy of the Jira ticket, read once when the flow starts") |
| A request on a ticket whose pull request is open | the tracker | the answer listener, every 2 minutes |
| The answers to a stopped session's questions (D159) | the database, on its human action | Work, at once: **Answer and resume** |
| A pull request's state and head commit | the code host | the pull request watch, every 2 minutes (D192) |
| Review comments | the code host | the same watch, on the same read |
| A build's state | the CI provider | the build sync, every minute, by head commit |
| The code | the code host | the Runner fetches before each session; the member's folder is as the member left it |
| Production errors | the logs | the triage reads them, from its project's last successful triage, as far back as its member chose |
| A plan's design, before and after it is published | the database | the publisher writes it to the tracker and updates a ticket changed since (decision "A published ticket stays editable in the plan") |
| A published ADR or domain term | the documentation | immutable in the plan once published |
| Who holds a ticket, its branch, its status for the tool | the database | written by the resolvers through the workflow tools, and by the syncs |
| What waits for a human | the database | human actions, ticked by the human |
| A Builder ticket's Steps | the database | written from domain events; the outbox is replayed every minute |
| What a harness can do, and its plan usage | the member's machine | the Runner's reports, after each hello and every 5 minutes |
| Who is signed in | the database | on a person's machine, the application signs the person in by itself (D185); from a checkout and on the hosted service, with an email and a password (D115) |

The loops that keep up run inside the service, each one at a time, and each only for the
organizations that have work for it ([background-work](../documents/background-work.md)). The scheduler queues
due triages every 30 seconds; a plan's tickets whose blockers merged start within 30 seconds.

## Backups, and before a migration

- **An update copies the database by itself.** Before it changes the database, the service copies its files
  into `backups`, beside them, and keeps the last three copies (D184). When the change fails, **Try again**
  puts the copy back and tries once more; to go back to the version before, the window says how, with
  **Show the copy**. The copies are on the same disk: they protect from an update, not from a lost machine.
- **The database without its key holds credentials nobody can read**, and nothing exports them. On a
  person's machine the key is in the keychain, so the data folder copied to another machine means saving
  every credential again. From a checkout, back up the database with `pg_dump`, and keep the two keys too,
  but apart from it — `secret.key` in the data folder, `TILLERLY_TOKEN_KEY` in `apps/api/.env` —: a backup
  holding them opens every credential. For the hosted service the backups are the managed database's own, nothing else; the two keys —
  the credentials' key, `TILLERLY_CREDENTIALS_KEY` there, and `TILLERLY_TOKEN_KEY` — live in the
  provider's secret manager with the rest of the service's environment, never in a file on the server,
  and a copy of each goes to the operator's password manager (D127).
- **From a checkout, the database's volume outlives its container.** `npm run db:down` stops PostgreSQL and keeps
  `db-postgres`; only `docker volume rm tillerly_db-postgres` deletes it, and every row with it (D113).
- **`npm run dev` applies pending migrations** to the checkout's database at every start, with no copy
  taken.
- **Creating a migration runs against that database too**, and on drift it offers to drop every
  table. Copy the database first, or point `DATABASE_URL` at a copy
  ([persistence](../documents/persistence.md#gotchas)).
- **The clones and the worktrees are not in the data folder.** A worktree may hold commits never
  pushed; back it up, or push it, before deleting it.
- **The run logs live only in the database.** Deleting a past triage removes its log, but keeps its
  session's cost, so the totals stay true.

## Today one machine, online two places

Today everything but the outside services is on the person's machine. The hosted service would split it
(see [CONTEXT.md › Planned: the online service](../CONTEXT.md#planned-the-online-service)); much of it is
built and tested in the code, and none of it is offered (D183):

- **The control plane**, shared by the organization: the dashboard, the service, its database, the
  scheduler, the outbox, the workflow MCP server and the members' credentials. Its database is
  PostgreSQL already (D109); online, the provider's managed one on the host's private
  network (D110), still with one instance of the service.
- **Each member's Runner**, on their machine: the harness and its login (D7), the clones and
  worktrees (D9, D83), the journal and the session files. A member's credentials reach their agents
  only in their own jobs, on their own Runner (D32).
- **The run logs** stay in the control plane, with a retention the organization sets (D10, D119): a log
  is deleted 30 days after its session finishes unless an admin
  chooses another retention on Settings › Organization settings — on their own machine the person chooses it,
  on Settings › Personal settings —, and the session's row stays ([runs](../documents/runs.md#the-run-log)); in Phase 2 they move to an object storage, encrypted per session (D128, not built).
- **No path a member sets is read by the control plane** (D85): a member's repositories folder is
  listed by their Runner, and so are its worktrees, the last listing kept in memory (D84).
- **No webhooks** of the tracker, the code host and the CI provider for now (D108): the
  polls stay, the pull request sync every 2 minutes.
- **Online starts with fresh data** (D20): no importer of a local database, since configuring again is
  the first test of onboarding.

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| The service on the member's machine, behind `127.0.0.1` | It drives the member's CLI, repositories and logins; nothing to host; enough for one organization and one instance | A shared server holding everyone's logins |
| PostgreSQL everywhere: brought by Tillerly Desktop on a person's machine, in Docker Compose in development (D109, D113, D184, replacing SQLite, D23) | Several callers write at once, and PostgreSQL takes them at once where SQLite took one at a time; one engine on the person's machine, in development, the tests and online, so the rules the tests try are the ones production holds | SQLite kept; PostgreSQL online and SQLite in development; converting the data of SQLite |
| The agents keep their state through the workflow tools | Atomic claims, validation, one source of truth for the dashboard | Agents editing a shared state file |
| Plan drafts stay in the database until the human publishes | The human reviews everything before it reaches the tracker and the documentation | Writing to the documentation during the grilling |
| The service reads the tracker, the code host and the CI itself | A merge unblocks planned tickets, and a build turns a Step red or green, even when no resolver runs | Relying on the resolvers' own follow-up; the agent reporting the build |
| The tickets of the projects are read live, not stored | The list is at once and at no cost | An agent session searching the tracker |
| Events through an outbox | No fact is lost when the service restarts mid-way | In-memory events only |
| Clones beside the data folder (D83) | The sandbox denies the data folder; the triage and the planner read the code as it is on the code host | Clones inside the data folder; a short-lived token from the control plane |
| The Runner never deletes a clone or a worktree (D84) | A worktree may hold work not pushed | Deleting the clones when the Runner is revoked |
| A repository per ticket, its git data out of any `.git` (D86) | The resolver's git runs in its sandbox, which denies every `.git` | Wider deny rules; converting the old worktrees |

## Not built yet

- **Windows**, and the services of Tillerly Desktop tried on a Linux machine.
- **Phase 2**: the run logs out of the database, into an object storage, for every organization
  (D128, not built): the Runner puts them there itself, in chunks encrypted with a key of the
  session's, and the dashboard reads and decrypts them in the browser — the service only signs the
  addresses and keeps the keys; several instances of the service when one is no longer enough
  (D109).

## Further reading

- [persistence](../documents/persistence.md): [the tables](../documents/persistence.md#the-tables),
  [the migrations](../documents/persistence.md#the-migrations) and
  [what PostgreSQL holds](../documents/persistence.md#what-postgresql-holds-and-what-holds-the-rest)
- [configuration-and-bootstrap](../documents/configuration-and-bootstrap.md): the data folder and what
  every start writes
- [desktop](../documents/desktop.md#the-applications-api-service-d184): the service Tillerly Desktop installs,
  its database, its copies and its keys
- [background-work](../documents/background-work.md): every loop, its interval and its guard
- [delivery](../documents/delivery.md): the resolvers' tickets and their statuses
- [runner](../documents/runner.md): the Runner's journal and its reports
- [workspace](../documents/workspace.md#checkouts): the checkouts and the Runner's clones, and
  [the tickets' repositories](../documents/workspace.md#the-tickets-repositories)
- [tillerly.dev › Security and data](https://tillerly.dev/docs/security/): where the data lives, for the
  person using the tool
- [CONTEXT.md › Decisions](../CONTEXT.md#decisions)
