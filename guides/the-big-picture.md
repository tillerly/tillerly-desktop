# How the tool fits together

This guide names the parts of Tillerly, says who talks to whom and in which direction,
and sketches the four flows the other guides follow in detail. Read it first: the other guides
assume its words.

## What the tool is for

A developer hands repetitive engineering work to AI agents and keeps the decisions. The agents
find bugs in production, fix them, design new changes with the member, and publish those
designs to the ticket tracker and the documentation. The member chooses which tickets the agents
take, reviews every pull request, and answers what only a human can answer. Everything the agents
need from the member, and everything they cost, is visible in one place
([CONTEXT.md › Purpose](../CONTEXT.md#purpose)).

Today the tool runs whole on one person's machine, installed by one application, **Tillerly Desktop**
(D183). A hosted service for the teams of an organization is planned, and the agents stay on each
member's machine either way. [Today, and going online](#today-and-going-online) says what of that move
is built.

## The parts

| Part | What it is | Where it runs |
| --- | --- | --- |
| **Tillerly Desktop** | The application a person installs. It brings the dashboard, the API and the Runner, and installs, starts and updates the last two (D171, D200) | On the person's machine |
| **Dashboard** | The pages the human works from: Work, Builder, Plans, Triage, Outcomes, Policies, Prompts, Settings | In Tillerly Desktop's window |
| **API** | The service: it keeps the data, queues the sessions, follows the pull requests, the builds and the tracker. For the Runner it is the **control plane** | Today on the person's own machine, on `127.0.0.1`, with a PostgreSQL of its own (D184) |
| **Runner** | A process of its own on each member's machine. It takes its member's jobs, runs them, and reports back. No page names it: on screen it is the member's **machine** (D205) | On each member's machine |
| **Harness** | The agent CLI a session runs in: Claude Code today. Each member picks theirs | Started by the Runner |
| **Agents** | Four kinds: **triage**, **resolver**, **planner**, **publisher** (see [The agents](the-agents.md)) | Inside the harness |
| **Workflow MCP server** | The tools the agents keep their state through: claim a ticket, add a human action, save a draft | Part of the API |
| **Outside services** | The ticket tracker (Jira, GitHub's issues or GitLab's), the code host (Bitbucket, GitHub or GitLab), the CI provider (Buildkite, GitHub Actions or GitLab CI), the documentation (Confluence today), the logs (Datadog today) | Elsewhere |

A **session** (or **run**) is one execution of one agent: a triage of a project, a resolver on a
ticket, one turn of the planner on a plan. A **job** is what the API hands the Runner to start
one: plain data that says which harness, which model, which prompt, what the agent may do, and
what it works on. It never names a folder of the machine, and it never carries a command to run.

## Who talks to whom

```mermaid
flowchart LR
  human(["The human"])
  subgraph machine["A member's machine"]
    browser["Dashboard, in Tillerly Desktop"]
    runner["Runner"]
    harness["Harness and its agent"]
    clones["Repositories and worktrees"]
  end
  subgraph plane["Control plane, today on the same machine"]
    api["API and its database"]
    mcp["Workflow MCP server"]
  end
  subgraph outside["Outside services"]
    tracker["Ticket tracker"]
    codehost["Code host"]
    ci["CI provider"]
    docs["Documentation"]
    logs["Logs"]
  end

  human --> browser
  browser -->|pages and actions| api
  runner -->|connects out and keeps a stream open| api
  api -.->|jobs and cancels on that stream| runner
  runner -->|log lines and results| api
  runner -->|starts| harness
  harness -->|reads and edits| clones
  harness -->|claims, reports, drafts| mcp
  harness -->|with the member's own credentials| tracker
  harness --> docs
  harness --> logs
  harness -->|"asks to fetch and push"| runner
  runner -->|"pushes the session's branches"| codehost
  api -->|reads only| tracker
  api -->|reads only| codehost
  api -->|reads only| ci
```

Three directions matter.

- **The Runner calls the API, never the other way.** It connects out and keeps one stream open;
  the API writes the jobs on that stream. The machine opens no port to the outside, as with a
  self-hosted CI runner (D5); the Runner listens only on `127.0.0.1`, for its own sessions. See
  [The Runner](the-runner.md).
- **The agents reach the outside services themselves**, through their MCP servers and with the
  member's own credentials: the one they stored on Settings › Connectors (an Atlassian, GitHub or
  GitLab token), or a connector of their Claude account (Datadog today, D182). A resolver's git runs
  in its sandbox, which never reaches the code host: the Runner
  pushes its branch with the machine's git login (D86, D87). Their tracker comments and their
  branches are the member's (D7, D11).
- **The service reads the outside services itself, read-only.** It lists the tickets of the
  projects, follows each pull request and its comments, reads the builds of its last commit, and
  watches the tracker for answers. It writes nothing there: the agents and the human do.

## The four flows

**A ticket through the Builder.** The **Builder** is the only way to hand a ticket to the
resolvers. The human picks a ticket of their projects and presses **Start Workflow**. The planner
revises it with them, and the human approves with **Implement**; started **Without a plan**, it skips
both. A resolver claims it, works in a
worktree of its own, runs the repository's checks in its sandbox, and has the Runner push a
branch. The human opens the pull request. The service follows the build and the review; the human
says **QA done**; the merge closes the flow. Each of these is a **Step** on the ticket's page. See
[A ticket, from Start to merge](a-ticket-from-start-to-merge.md).

**A plan.** A change that spans repositories starts as a **brief** on the Plans page. The planner
reads the code, the documentation and the tracker, and asks the human 1 to 3 questions at a time.
It saves ticket drafts, ADR drafts and domain terms; nothing reaches the tracker until the human
presses **Publish**, and then the publisher writes it. **Implement** hands the published tickets
to the resolvers in their blocking order, and each enters the Builder. See [Planning](planning.md).

**A triage.** On a schedule the member sets, or by hand with **New triage**, the triage reads the
errors of a project's service in the logs since its last successful triage. It groups them, skips
those already on the tracker, finds the root cause in the code without changing it, and files a
bug with a suggested fix. Each bug becomes an item on Work, from which the human starts it in the
Builder or closes it. See [The agents › The triage](the-agents.md#the-triage).

**The follow-ups on a pull request.** Once a branch is pushed, the service watches four things:
the pull request (opened, merged, declined), its build, its comments, and the ticket's comments on
the tracker. A reviewer's comment or a comment on the ticket on the tracker queues a **follow-up
session** on the resolver that holds the ticket, unless the project's **Follow comments** is off. A
red build starts nothing by itself: the human
asks for a fix with **Fix the build**. What the resolver cannot settle alone becomes a
**human action** on Work. See
[A ticket, from Start to merge](a-ticket-from-start-to-merge.md).

## Principles that hold everywhere

**The human keeps the decisions.** The human chooses which tickets the agents take: the resolvers
never search the tracker for work. The flow stops at two gates, **Implement** and **QA done**;
every other Step advances by itself when a fact says it is done. Publishing a plan is the human's
act. A resolver cannot open a pull request, merge it, or reply on it: the human does.

**The agents run on the member's own machine, with the member's logins.** The harness login
stays on the Runner, and no API key is required (D7). The control plane sends a job, never a
command: the Runner builds the harness invocation itself, so a compromised control plane cannot
run a shell on a member's machine (D6).

**The service reads the outside services itself, read-only, where it can.** It reads the tracker
without ever writing to it, the code host with a token that cannot write code, and the CI provider
with one that only reads builds. On GitHub and GitLab one token serves all three, and the agents too:
it also writes issues, which the service never does (D129, D162). Each read uses the credential of the member the work is for (D31).
A merge unblocks planned tickets even when no resolver runs, and a reviewer's comment reaches a
resolver in minutes.

**The domain never names a provider.** The tables, the events, the Steps and the API speak of a
ticket tracker, a code host and a CI provider. Jira, Bitbucket and Buildkite are adapters behind
those ports, as Claude Code is behind the harness adapter; each project names its own code
host, and the boundaries check refuses a vendor's name in the domain's code (D130). GitHub, then
GitLab, was one more adapter, not a rewrite (D129, D162), and the import asks which code host it lists
when the member has tokens on more than one.

**The dashboard shows everything that needs the human.** An agent that needs the human adds a
**human action**: open this pull request, decide on this review comment, groom this bug. Work lists
them under "Needs you". Above every page, the **alert banner** says what keeps the agents
from running: a credential expired or about to, a harness not ready, a plan limit near or reached, a
machine paused, sessions waiting for a reason only the member can fix. Each alert links to the page
that fixes it
([Alerts](../documents/overview.md)).

**Agents keep their state through the workflow MCP server.** A claim is atomic, a status is
validated, and the dashboard reads the same rows the agents write. Each session holds a **run
token** that opens only the tools of its own agent, bound to its own project or plan.

## Today, and going online

**Today** every part runs on the person's own machine, and one application brings them all: Tillerly
Desktop (D183). No release of it is published yet. It shows the dashboard in its window, and keeps the
API, with its PostgreSQL, and the Runner running as two services of the user: with the window closed
the sessions go on and a scheduled triage still starts (D171, D184). There is one person, and nothing
to set up between the parts: the application signs the person in with no password, pairs the Runner by
itself, and repairs it when it stops answering (D185, D205). On screen there is only **This machine**,
in Settings, and **Pause**, which holds the sessions until **Resume** (D204). The API answers on
`127.0.0.1` only: the dashboard, the agents and the Runner. The parts already speak the online
protocol: the Runner connects to the API as it would to a remote control plane.

Whoever changes Tillerly's code runs the same parts from a checkout: `npm run dev` starts the database
in Docker, the API, the dashboard in the browser and the control panel, the Runner is started by hand,
and the sign-in asks an email and a password, as online (D115;
[CONTRIBUTING.md](../CONTRIBUTING.md#run-tillerly-from-a-checkout)).

**The hosted service is planned, and not offered.** Much of it is built and tested already. On a
person's own machine, what belongs to it alone — organizations, invitations, passwords — is not shown,
and the API refuses it (D185).

**Built of the online service:**

- **Organizations, teams and members**, with roles and invitations by link. An
  organization admin manages the people; each member configures their own projects, connectors,
  credentials and harness (D47, D48, D44).
- **A Runner per person** (D175): Tillerly Desktop pairs its machine once the person signed in, with no
  code to type — only a Runner started from a checkout prints one —, and it takes only that person's
  jobs. A member's sessions wait while their Runner is
  offline, and the waiting reason names them and their machine (D54, D55, D75, D60).
- **What a member's harness can do** — its readiness, its MCP servers, its plan usage — read by
  their Runner, on their machine (D57, D73). Each member's resolvers, up to the
  organization's limit (D58, D72).
- **Reassign**, the return of a Runner after an absence, and deactivation (D59, D60, D74).
- **The Runner's own clones** for a member whose projects come from the code host (D83).
- **A resolver's git confined** (D86–D88): every command of a resolver runs in its sandbox, which
  reaches no code host; the Runner opens, syncs and pushes a ticket's worktree through tools of its
  own.
- **Registration** (D174): anyone makes an account with their email, a password and a code of 6 digits
  sent to that email, and works alone, in a space of their own; an organization is joined by an
  invitation.
- **The sign-in** (D115): a person signs in with their email and a
  password, and joins from an invitation's link choosing their name and a password; a sign-in lasts
  7 days unused and 30 at most in a browser, 30 and 90 in Tillerly Desktop (D175), and wrong
  passwords are counted, per address and per email
  ([people-and-teams.md](people-and-teams.md#signing-in), [tenancy](../documents/tenancy.md#signing-in)).
- **The platform API** (D114): the super admin, with the platform's token, from the
  server, creates organizations and invites their first admin.
- **The forgotten password and the control panel** (D115, D116, D174): a forgotten password set again
  with a code sent by email, or from a link whoever is above the person gives, shown once;
  changing one's own; every sign-in of a person ended when their password is set again or they are
  deactivated; and the super admin signed in on the control panel, an application of its own (D178) —
  a user of their own,
  never a member, with a short sign-in and a stricter count of wrong passwords — while the platform's
  token stays the server's ([people-and-teams.md](people-and-teams.md#password-links-a-forgotten-password),
  [tenancy](../documents/tenancy.md#the-control-panel)).

**Not built yet** (see [Not built yet](#not-built-yet) below).

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| The agents run on a Runner on each member's machine, which connects out (D5) | No inbound port, no VPN, and what a security review accepts, as self-hosted CI runners | The control plane reaching into the machine; a tunnel |
| The control plane sends a job, never a command (D6) | A compromised control plane cannot run a shell on a member's machine | Shell commands sent to the machine |
| The harness login stays on the Runner (D7) | A company may allow only the CLI logged in on the machine | An API key held by the control plane |
| The Runner is a process of its own | A restart of the API no longer kills the sessions: three of seven failed runs had died that way | The Runner inside the API's process |
| Agents keep their state through the workflow MCP tools | Atomic claims, validation, one source of truth for the dashboard | Agents editing a shared state file: races between resolvers |
| The service follows pull requests, comments and builds itself | Merges unblock planned tickets even when no resolver runs; a reviewer gets an answer in minutes | Relying on the resolvers' next session |
| The service reads the tracker itself, read-only | The Builder lists the tickets at once and at no cost | An agent session searching the tracker: slow, costly, only while it runs |
| Reads use the credential of the member the work is for (D31) | No credential of the organization; an expired token stops only its member's work | One read-only credential of the organization (D22) |
| The domain never names a provider | Another tracker, code host or CI is one more adapter | Provider names in the schema and the contracts |
| Two human gates, Implement and QA done | Where a fact says a Step is done, a click adds nothing | Every Step confirmed by the human |

Rows without a number are in [CONTEXT.md › Decisions](../CONTEXT.md#decisions).

## Not built yet

Decided in [CONTEXT.md › Decisions](../CONTEXT.md#decisions), and not built yet:

- **Hosting** (D110): one VM on a European VPS with Caddy and the service, PostgreSQL the
  provider's managed one on its private network, watched from outside through `GET /api/health`,
  which the service already answers (D125), public once it is set up: the sign-in (D115) and the
  tenant isolation audit (D118) it waits for are done. **PostgreSQL** is the database everywhere
  already (D109): Tillerly Desktop brings its own (D184), and in development it runs in Docker Compose.
- **Tillerly Desktop on Windows**, and its release on Linux, once it is tried on a Linux machine (D171,
  D181). The workflow MCP server behind an HTTPS proxy, reached through each
  member's Runner with the run token bound to it, is built.
- **The server**, before v1 goes online for a team of colleagues: what it needs of the code is
  done, the tenant isolation audit (D118) finding no hole and the run logs kept for a bounded time
  (D119).
- **Other companies**, which wait for the rest of Phase 2 (D118): the GitHub and GitLab adapters are
  built (D129, D162); an organization's bot (D11) and the run logs in an object storage (D128) are not.
- **A cloud Runner** (Phase 3, D12).

## Further reading

- [README.md](../README.md): what the tool is and how to get it; [tillerly.dev/docs](https://tillerly.dev/docs/):
  how to use it.
- [The agents](the-agents.md): the four agents, what each may do, slots, cost and plan usage.
- [The Runner](the-runner.md): pairing, the connection, the checkouts.
- [Safety and secrets](safety-and-secrets.md): what is protected, from whom, and how.
- [Runner](../documents/runner.md): the protocol between the API and the Runner, in detail.
- [Workflow MCP server](../documents/workflow-mcp.md): every tool of every agent.
- [Alerts](../documents/overview.md): every alert, its level and its link.
- [Tillerly Desktop](../documents/desktop.md): the application, and the services it installs.
- [Tenancy](../documents/tenancy.md): organizations, members and teams in the code.
- [CONTEXT.md › Bounded contexts](../CONTEXT.md#bounded-contexts): the parts of the domain and
  how they depend on each other.
- [CONTEXT.md › Planned: the online service](../CONTEXT.md#planned-the-online-service): the terms
  and decisions of going online.
