# One session, from queued to finished

This guide follows one **session** (in the code and in `CONTEXT.md`, a **run**: one execution of
an agent) from the moment something asks for it to the moment its outcome is recorded, and through
the ways it can go wrong on the way. It is about the machinery every agent shares. What each agent
does once it runs is in [the agents](the-agents.md), and the machine it runs on in
[the Runner](the-runner.md).

## Who asks for a session?

A session is always queued for one **member**, its owner, and runs on that member's **Runner**:
the process on their own machine that runs the agents. In Tillerly Desktop there is one member, the
person who installed it, and the service runs on their machine too (D183). Six things queue sessions:

- **The human**, from the dashboard: **New triage** on the Triage page, **Start Workflow** on a
  ticket, a message to the planner, **Publish** and **Implement** on a plan, **Resume** (or **Fix the
  build**, **Read the comments**) on a ticket. Only the owner of what it acts on can ask,
  never an organization's admin for them (D68), and the session is theirs.
- **The scheduler**, every 30 seconds: the triages whose schedule is due. The same tick also
  re-examines every session already waiting, so a fixed problem unblocks within 30 seconds.
- **A plan's implementation**, every 30 seconds: a published ticket whose blockers are all merged
  gets a resolver session, on the owner's least busy resolver.
- **The pull request watch**, every 2 minutes: it reads each member's open pull requests once on
  each code host; its pull request sync follows them, and its review listener queues a follow-up
  session on the ticket when someone else comments on an open one.
- **The answer listener**, every 2 minutes: a new comment on the ticket in the tracker (Jira,
  GitHub or GitLab), on a ticket whose pull request is open, does the same.
- **The answers on Work** (D159): a resolver that stopped asked its questions there; answering them
  queues its resumption at once.

A queued session names its **slot**: one instance of an agent on the member's Runner (the triage,
resolver 1 to resolver N). Planner and publisher sessions are keyed by their plan instead.

## What may be queued at once, and who says so

Two rules are written into the database itself, as partial unique indexes that PostgreSQL checks
on every write:

- **One queued or running session of a slot's own per project.** Two triages of one project would
  file the same bugs twice, so a second **New triage** is refused, saying whether the first one was
  started by hand or by its schedule, and when. A scheduled triage that finds one already active is skipped.
- **One queued follow-up per ticket** (D60). Comments that arrive while a follow-up waits join it:
  it reads everything new when it starts. Ten comments written while a Runner is offline for a day
  produce one session, not ten. Once that session runs, the next comment queues the next one.

Why the database and not the code: the code would read "is there one already?", then insert. Two
clicks at the same instant, or a listener and a **Resume** racing, both read "no" and both insert.
A unique index cannot be raced: the second insert fails, and the code turns that failure into the
answer ("already queued", or "here is the one waiting"). This is a standing rule of the project:
the database holds the invariants.

Not every rule is there yet. One active session per planned ticket, one publish per plan and one
queued planner turn per plan are still checked by reading first. One *running* session per slot is held in the
service's memory by the dispatch, below.

## The dispatch: start, wait or drop

The **dispatch** runs whenever something could have changed: when a session is queued, when one
ends, when a Runner connects, and on every scheduler tick. It walks the queued sessions oldest
first. For each, it asks two questions.

**Is the slot free?** A slot runs one session at a time, across the member's projects. Two members'
resolver 1 run side by side; a member's two triages of different projects run one after the other.

**Is anything missing?** A list of checks, in order; the first that fails decides. Some failures
mean there is nothing left to do, and the session is **dropped** (cancelled with the reason): the
plan was deleted, the ticket was merged meanwhile, the plan was reassigned to someone else. The
others mean "not yet", and the session **waits** with a **blocked reason**, phrased as what a human
must fix and shown on the session's page:

- "payments is disabled: enable it on Settings › Projects, or cancel this run"
- "Resolver 3 of Dana is off: raise the resolvers on Settings › Harness"
- "Dana's machine is not set up yet: see Settings › This machine"
- "Dana's machine (dana-laptop) is offline: open Tillerly Desktop on it"
- "Dana's machine is paused: the session starts once it is resumed"
- the **harness** (the agent CLI, Claude Code today) is not logged in, a connector's credential
  expired, no default model is chosen, or the harness cannot guarantee what the agent may do
  (below).

The reason names the member, never "you": in an organization, every member can read it. A waiting
session does not hold its slot, so the next session of that slot on another project can start.

**Pause** holds every session that has not started (D204). The person chooses it beside their machine's line in the sidebar, on
Settings › This machine or in Tillerly Desktop's menu: from then on no session starts, whether a loop
or the person asked for it. Each is queued and waits, and the ones running finish. **Stop now** pauses
too, and ends the ones running. The pause is kept by the service and lasts until **Resume**, a restart
of the machine included.

## What the session carries: the job

A session that passes every check is marked running, gets a **run token**, and is handed to its
owner's Runner as a **job**. The job is plain data:

- the harness by its name (Claude Code today), the model, the timeout;
- the prompt, with the folder names left as placeholders;
- what the agent may do, its **policy**, in no harness's words: read or edit files, a shell or
  none, which git, and which MCP servers and tools it is granted;
- what its member's **Policy** adds for its agent (D153): the commands run outside the sandbox, the
  destinations its proxy lets through, and the command secrets' commands — never their values, which
  the Runner makes on the machine before the harness starts;
- what it works on (a project, or a plan and its repositories) and the kind of working area it
  needs, never a folder; for a resolver, the session's tickets too, each with its branch;
- its secrets, in one named field: the harness's API key when the member uses one, the connectors'
  MCP servers with the member's credentials, and the run token.

Why plain data: the service sends a job, never a command (D6). The Runner builds the harness
invocation itself, so a compromised service cannot run a shell on a member's machine. D153 amended
it: the job carries the commands its member allowed, which the Runner checks again against the code's
fixed limits — never git, a shell or an interpreter — before it runs any
([policies](../documents/policies.md)). Why no paths:
the folders are on the member's machine, and only the Runner knows where. Why the credentials
travel: the agent needs them to call the tracker or the logs, and they go only to the owner's own
Runner (D32); a proxy that kept them in the service was designed and set aside for the first
version (D16, replaced).

## On the Runner: the checkout and the harness

The Runner takes the job and acknowledges it within 15 seconds, or the session fails ("the machine
did not take the job"). Then:

1. **The checkout** finds the working area. For a triage, the project's repository. For a resolver,
   the repository plus a tickets' folder beside it, where each ticket of the session gets a
   repository of its own, opened by the Runner when the agent asks (below). For the planner and
   the publisher, the plan's own folder in the data folder, with the plan's repositories added for
   the planner. The repository is a clone in the member's repositories folder, found by its git
   remote; or, for a member whose projects come from the code host, the Runner's own clone, fetched first
   ([the Runner](the-runner.md) tells how). A project it cannot find or clone fails the session:
   "The run could not start: …".
2. **The prompt** gets this machine's folder names filled in.
3. **The machine confirms its member's Policy** (D160): a command to run outside the sandbox, or a
   command secret, that this machine has not confirmed is asked of its Tillerly Desktop — **Confirm on this
   machine**, the session waiting within its timeout —, or refused at once with no app to ask. Refused,
   a command stays in the sandbox and a command secret keeps the session from starting
   ([policies](../documents/policies.md#the-machine-confirmations-d160)). Then the command secrets
   confirmed are run, outside the sandbox.
4. **The files of the session** are written: the harness's settings (the policy, in that harness's
   own rules) and its MCP configuration (the granted servers with their credentials, plus the
   **workflow MCP server**, reached through the Runner itself with the run token, and for a resolver the Runner's own tools). They live in a private folder of the data folder,
   readable by the member only, and are deleted when the session ends.
5. **The harness starts**, in a process group of its own, with the prompt and those files, its
   timeout less the time it waited for its machine. A resolver's commands reach the network only through
   a proxy of the Runner's, which is closed but for the public package registries and the hosts of its
   member's Policy (D202).

Only the granted MCP servers are reachable. A harness also loads servers of its own (for Claude
Code, the claude.ai connectors of the member's account — never a server they added with
`claude mcp add`, which no session loads, D182); every one the session is not granted is denied
whole. When the session starts, the Runner reads what it loaded against what it was given:

```mermaid
flowchart TD
  init["The harness's first event: the MCP servers it loaded, each with its status"] --> given{"Every server it is given there,<br/>connected or pending?"}
  given -- no --> failed["Stopped before its agent works: failed, servers_missing,<br/>naming each server, its status and what to do"]
  given -- yes --> unknown{"A server loaded that nobody listed?"}
  unknown -- yes --> again["Stopped, that server hidden, started once more"]
  unknown -- no --> work["The agent works"]
```

A server it was given that did not load fails the session at once: starting again would not load it,
and an agent without it would only pretend to work (three Publisher sessions succeeded that way,
publishing nothing, before D182).

A session whose harness cannot guarantee its policy (a sandbox for a resolver's commands, pushes
limited to its own branches) never reaches this point: it waits, saying what cannot be guaranteed.

## While it runs: the log and the workflow tools

The Runner reads the harness's output line by line and turns it into the **run log**: what the
agent says, each tool call, each failure. Lines are numbered on the Runner and sent in batches; the
service stores each number once, so a batch sent twice is stored once. The session's page reads the
log every second and a half while the session lives.

The first event tells the conversation's id (kept so that a planner can resume it) and the status
of each MCP server, which the Connectors page then shows.

The agent reports its work through the workflow MCP server, with its run token. It never calls
the service itself: it calls its Runner, on the member's machine, which passes each call on to the
service with the Runner's own token beside the run's (D94). The service takes a run token
only from the Runner of the run's owner, so a token copied out of the session's files opens
nothing on its own. The token binds every call to this session: its project or its plan, its slot,
its owner. A
resolver claims a ticket, updates its status and its notes — its branch and its pull request are the
service's to write (D136) —, and adds a **human action**, or asks its questions, when it needs the
member. A triage claims an error, then reports the bug it filed. A planner saves ticket drafts and
asks questions; a publisher records what it published. An agent sees only its role's tools.

What nobody granted, a session asks its member for instead of failing (D154): a **Permission request**,
in a dialog on whatever page of the dashboard they are. The session waits for the answer within its
timeout ([Safety and secrets](safety-and-secrets.md) tells how).

A resolver also calls **the Runner's own tools**, on the member's machine, with the same run token
(D86). Its git runs in its sandbox, which reaches neither the code
host nor any `.git` folder; so the Runner opens a ticket's repository, fetches, pushes its branch
and removes it, for the session's tickets only ([the Runner](the-runner.md) tells how).

## The end: outcome, cost and events

The harness's last event carries the result: the final message, the number of turns, the cost the
harness estimates. The service records:

- the **status**: succeeded, failed (with why) or cancelled;
- the duration and the **cost**, in dollars, as the harness estimates it (D112); a session with no
  result event has an unknown cost, not a zero one;
- a last line in the log: "Finished in 4m 12s · 31 turns · $2.00".

The run token is revoked, the session's files are deleted, and the slot is free for the next
session. Then the rest of the tool hears of it: through the outbox, the Builder moves its **Steps**
(plan, publish, resolve) and a plan whose publisher ended sets its status; in the same process,
Planning turns a planner session into its answer, and queues the next turn if the human wrote
meanwhile.

```mermaid
sequenceDiagram
    autonumber
    participant T as Human or loop
    participant S as Service
    participant R as Runner
    participant A as Agent
    T->>S: Queue a session
    S->>S: Database checks the unique rules
    S->>S: Dispatch finds slot free and nothing missing
    S->>R: Job with secrets and run token
    R->>S: Accepted
    R->>R: Checkout, session files, permissions
    R->>A: Start the harness with the prompt
    loop While it runs
        A-->>R: Output events
        R->>S: Numbered log lines
        A->>R: Workflow tools with the run token
        R->>S: Relayed, with the Runner's token beside it
        A->>R: A resolver's git tools, to fetch and push
    end
    A-->>R: Result
    R->>S: Result
    S->>S: Outcome, cost, token revoked
    S-->>T: Events for the Builder and Planning
```

## When things go wrong

- **The Runner disconnects** (its stream drops, or the member's network). The harness keeps
  running and the Runner keeps its lines. The service waits 2 minutes, and the session's page says
  "The machine is not connected: the session goes on if it is back within 2 minutes". Back in time,
  the Runner's hello names its sessions and they are taken up as if nothing happened. Not back,
  they fail: "The machine stopped while the run was in progress", and a ticket's session can be
  started again with **Resume**.
- **The service restarts** (after a failure; in development, at every saved file). The sessions go on on the Runner,
  which keeps their lines and results until the service takes them. The service has forgotten
  every run token; the Runner's hello brings them back — each checked against the fingerprint the
  session's row keeps of it, never taken on the Runner's word —, and the service
  follows those sessions again. A tool called in that gap is refused and can be called again. It waits for a member's Runner at least 20 seconds, at most what is
  left of the 2 minutes, then fails the sessions nobody reported: "The service stopped while the
  run was in progress".
- **A cancel.** A queued session is cancelled at once. A running one is stopped on the Runner:
  the whole process group, so what the agent started stops too, forcibly 10 seconds later. With
  the Runner away, the session ends at once, and the Runner is told to stop it when it is back.
  **Stop now** does the same to every session of the person that is running, and leaves the queued ones
  in the queue (D204).
- **A timeout.** Each agent has one (half an hour; an hour for a resolver). The Runner stops the
  session: "Stopped after 60 minutes: the timeout of the actor". When a resolver's session fails, for
  this or any cause but a cancel or a machine that stopped, an item on Work tells its owner why,
  with **Resume** (D159).
- **A folder is refused.** A link that leads out of the session's folders keeps it from starting; a
  tool's folder of code is not written, and the build that needs it fails. The session's page lists
  them, and in Tillerly Desktop its owner allows each with **Allow this folder** (D206): the
  application asks first, in a window of its own, naming where the link really leads — the service is
  told the link only. Once all are allowed, the ticket starts again by itself.
- **The Runner is revoked**, or another machine paired in its place. This belongs to the hosted
  service, planned and not offered: on a person's own machine there is nothing to revoke (D205). Its
  sessions end at once ("The machine was revoked while the run was in progress"), and the Runner stops
  them on its side.

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| Unique indexes hold one session per slot and project, and one queued follow-up per ticket (D60) | A read before an insert lets two requests at the same instant both through | Reading first, then inserting |
| The job is plain data and names no folder (D6, amended by D153: the commands its member allowed, past the Runner's fixed limits) | A Runner on another machine needs nothing of the service's; a compromised service cannot run a shell there | The service starting the harness itself; paths of the service's machine in the job |
| The Runner is a process of its own | A restart of the service no longer kills sessions: three of seven failed runs in the first days died that way | The Runner inside the service's process, or started by it |
| A member's credentials travel in their own job only (D32) | The agent needs them; no other member's Runner ever receives them | An MCP proxy keeping them in the service, in the first version (D16) |
| Run tokens live in memory, a keyed fingerprint of each on its run, and the Runner's hello brings them back | No secret in a table, agents keep working after a restart, and a hello cannot make up a token | A table of run tokens; the hello believed |
| An agent reaches the workflow tools through its Runner, which adds its own token (D94) | A run token read from a session's files, or printed by a command, opens nothing alone; the session's sandbox may then deny the service's host | The run token alone, sent to the service directly |
| A dropped stream waits 2 minutes, shown as a blocked reason | A dropped connection is not a stopped Runner; the Runner numbers the log, so the service writes no line of its own | Ending the sessions at once; a log line written by the service |
| The policy is in no harness's words; a session its harness cannot hold waits | Another harness reads none of Claude Code's rules, and the job carries data, never a harness's syntax (D6) | Claude Code's rules in the domain; running with a warning |
| Only granted MCP servers are reachable | A resolver reached for a personal connector of the same name, and 23 account connectors were in every agent's reach | Loading none of the harness's own servers, which drops the ones a session needs |
| A session missing a server it is given fails before its agent works (D182) | What `claude mcp list` says is connected is not what a session loads: three Publisher sessions succeeded with no Atlassian tools | Loading the member's settings to bring their servers back; putting the run back in the queue; checking only the servers the harness authorizes |
| Each session runs in a process group, stopped whole | Stopping an agent stops the shell, check or server it started | Walking the process tree |
| A return after an absence is calm (D60) | One queued follow-up per ticket, no more sessions than the member's slots | A burst of sessions at the return |

## Not built yet

- **The Runner on Windows**, and the Runner's service tried on a Linux machine. The service behind
  an HTTPS proxy, for the hosted service, the run token bound to its Runner (D94) and the Runner run as a service of its
  member's user, started at login (D78), are built.
- **The run log's retention** is built (D119): a session's log is deleted once it is older than the
  log retention — 30 days by default, chosen by the person on Settings › Personal settings, or for an
  organization by its admin on Settings › Organization settings —, every hour; the session keeps its status, cost and final report, and its page says when its
  log went ([runs](../documents/runs.md#the-run-log)).
- **A cloud runner**, on no member's machine: it waits for an environment recipe per project (D12).

## Further reading

- [runs](../documents/runs.md): the queue, the dispatch's checks and the job, field by field
- [runner](../documents/runner.md#restarts): every restart and disconnection case
- [workspace](../documents/workspace.md#checkouts): the checkouts and their working areas
- [prompts-and-permissions](../documents/prompts-and-permissions.md#permissions): the policies
- [workflow-mcp](../documents/workflow-mcp.md#the-run-token): the run token and each role's tools
- [domain-events](../documents/domain-events.md) and [costs](../documents/costs.md)
- [persistence](../documents/persistence.md#what-postgresql-holds-and-what-holds-the-rest): what
  PostgreSQL holds, and what holds the rest
- [CONTEXT.md › Run](../CONTEXT.md#run) and [Policies](../CONTEXT.md#policies)
