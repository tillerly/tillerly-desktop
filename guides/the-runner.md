# The Runner: the agents' home on each machine

This guide follows the **Runner**, the process that runs a member's agents on their own machine:
how it is paired to its member, how it stays connected to the service, what it reports, and where
the code its agents work on comes from. What happens inside one session is in
[one session, under the hood](a-session-under-the-hood.md).

On screen the word is **machine**, never Runner (D205): the member has a machine their sessions run on,
and nothing on it to start, stop or pair. This guide says Runner because it tells what is behind that
word.

## What the Runner is, and why it lives on the member's machine

Every **session** (one execution of an agent) runs a **harness**: an agent CLI, Claude Code today.
The Runner is the process that starts it. It has no database, and nothing reaches it from outside
its machine: it takes jobs from the service, finds the harness and the code on its machine, runs the
session and reports back.

The agents run on the member's machine, not on a server, because that is where everything they need
already is:

- **the harness and its login.** The member's CLI is logged in to their own account and plan; no API
  key is required (D7). A company may allow only the CLI logged in on the machine.
- **the repositories**, cloned, with their dependencies installed and their `.env` files, which never
  leave the machine (D9).
- **the member's git login**, with which the Runner pushes the agents' branches, as the member would
  (D22, D86).

The Runner comes with **Tillerly Desktop**, which brings it and its runtime and pairs the machine by
itself (D171, D185): it is never published on its own, and Settings › This machine gives no command
(D187). Installed on a person's own machine, Tillerly Desktop runs the service there too, beside the
Runner, both as services of the user (D183, D184). It runs on macOS and Linux for now. Its version is
the application's, to be released by a tag `desktop-v<version>` (D181): nothing is released yet.

Two other ways to run exist. **To develop Tillerly**, `npm run dev` starts the service and the
dashboard from a checkout, on `127.0.0.1`, and the Runner is started by hand
(`npm run dev -w @tillerly/runner`); an installed Tillerly can run beside them, with a folder and a
port of its own. **The hosted service**, shared by an organization, is planned and not offered: each
member's Runner would connect to it from their machine, through the HTTPS proxy in front of it
([safety-and-secrets.md](safety-and-secrets.md)), tried on one machine so far, and members would update
at their own pace, the service accepting the wire before. What this guide says of an organization, of a
code to approve and of **Revoke** is for that service; it is built and proved on one machine.

```mermaid
flowchart LR
    subgraph SVC["The service"]
        Q["Queue and dispatch"]
        MCP["Workflow MCP server"]
        DASH["Settings › This machine"]
    end
    subgraph M["The member's machine"]
        RN["Runner"]
        H["Harness CLI and its login"]
        CO["Repositories folder or the Runner's own clones"]
        F["Session files, deleted at the end"]
    end
    CH[("Code host")]
    RN -- "opens one stream" --> Q
    Q -- "jobs, cancels, checks" --> RN
    RN -- "hello, log lines, results, reports" --> Q
    DASH -.->|"member approves the pairing"| Q
    RN --> H
    RN --> CO
    RN --> F
    H -- "workflow tools, with the run token" --> RN
    RN -- "relayed, with the Runner's token beside it" --> MCP
    CO -- "clone, fetch and push over SSH" --> CH
```

## Pairing: a code, a link, one click

On a person's own machine nobody sees any of this: Tillerly Desktop does it by itself
([below](#on-your-own-machine-nothing-to-run)). The code, the link and the click are for a service shared
by an organization, and for a Runner started by hand from a checkout.

A Runner that has never been paired asks the service to pair it. It is given a code and prints it
with a link: "Not paired. To pair this machine (dana-laptop), open <link> or enter K7QM-3XWD on
Settings › This machine". The Runner prints it at start. Started from a terminal on a desktop, the
Runner also opens the browser on that link, once per code (`--no-browser` stops it).

The member opens the link, which fills the code in on **Settings › This machine**, or types it there. The
page then names the Runner asking with that code — "Machine named “dana-laptop”", the name it gives
itself, which whoever starts one chooses — and when it asked: a Runner the member just started asked
just now. Only then can they choose **Pair with this code**. Meanwhile the Runner asks every 3 seconds, with a secret only it holds,
whether it was approved. Its next asking gets its token, once. It saves the token and the service's
address in its data folder ([where things live](where-things-live.md#the-data-folder)), readable by the
member only, and connects.

- **The code lasts as long as the Runner waits.** Each asking keeps it valid a minute longer; a
  Runner that stops asking leaves a code that is void a minute later. The code is 8 characters, all
  random, and only a member signed in to the dashboard can try one, so there is no count of wrong
  attempts.
- **The service keeps only hashes** of the code, the secret and the token, made with a key of its
  own (D95). It checks the token at every request a Runner makes, with no cache, so a revocation
  holds at once. A Runner whose token the service no longer knows — paired before that key, or
  after the key changed — is told so, forgets its pairing and prints a new code: its member pairs
  it again, once. Started as a service, it stops instead ([below](#kept-on-started-at-every-login)).
- **Asking is limited.** A machine may ask to be paired, and whether it was approved, 60 times a
  minute each (a Runner asks 20 times); after ten wrong tokens in ten minutes, its address's next wrong
  ones are only told to wait, and a right token always passes (D97).
- **The page warns**: pair only a Runner you started yourself. It runs your sessions, with your
  credentials.
- **A Runner stays with the service it is paired with.** Started again with the address of another
  service, it refuses to start and says how to pair it there: another data folder, or forgetting its
  pairing. And it reaches a service elsewhere only in `https`.

This is the device flow of `gh auth login` (D75): the machine shows a code, the person approves it
where they are already signed in. It replaces a first design, in which the member copied a code from the
dashboard into a command (D71): someone using the dashboard has no terminal in the repository,
online or not.

## One Runner per person, and revoking it

A person has one Runner, and it runs the sessions of every tenant of theirs — their own and their
organization's —, each job naming whose work it is ([runner](../documents/runner.md#a-persons-runner-d175-d179),
D175). Settings › This machine shows the same Runner whichever tenant the person is in. With a service
shared by an organization, the page also has two ways to let a machine go; on a person's own machine it has
neither (D205). **Pair another machine**, at the foot of the page, with the new machine's code, revokes the
previous one once the person confirmed it; without that confirmation the service refuses the pairing
and names the machine still paired, when it was last seen and its sessions running, so that nobody
moves their sessions to another machine without being asked (Tillerly Desktop asks the same in a
dialog of its own); **Revoke** does it alone. Both ask first, saying how many sessions they stop,
and are allowed even while sessions run: a lost or broken machine must never block a new one. The
revoked Runner's sessions end at once ("The machine was revoked while the run was in progress"). The
Runner, told it was revoked, stops them on its side, forgets its token and, started from a terminal,
prints a new code without exiting.

A member who is deactivated by an admin keeps their Runner: it is the person's, and serves
their other tenant too. The organization's work just stops reaching it — no session of it, no
notification, no project of it in what the Runner reads.

## The connection: one stream per member

The Runner always connects out, to the service's address; the service never looks for the machine
(D5). Nothing on the member's machine listens for the service, so it works behind any firewall,
the way self-hosted CI runners do. The Runner's one listener is for its own sessions, on
`127.0.0.1` (below).

- **One stream, held open**, from the Runner to the service. Down it come the member's **jobs**, the
  **cancels**, and the dashboard's requests to check the harness or read the plan usage. A
  keep-alive every 15 seconds: a Runner that hears nothing for 45 seconds drops the stream and
  connects again (after half a second, one, two, then every 3 seconds).
- **Everything the Runner says goes up as separate requests**: its **hello** first, then the
  acceptance of a job, the numbered log lines, the start of the harness, the result.
- **Only the owner's jobs** (D55). A job goes only to the stream of its owner's Runner, a second
  stream of the same member is refused, and a report about another member's session is answered as
  if that session did not exist.
- **Nothing is lost while the service is away.** The Runner queues what it has to say, in order, and
  keeps it in a journal on disk. When the service is back, the hello names the sessions it still
  holds, with their **run tokens** (the secret each session's agent calls the service with), and
  the queue is sent. The service stores each log line once by its
  number, so a batch sent twice does no harm.

## On your own machine, nothing to run

When Tillerly runs whole on one machine — the service and the Runner together — there is nobody to pair
with and nobody to revoke (D205). So the application does it all, and the person sees one thing: whether
their machine is ready.

- **It pairs by itself**, also when the pairing was lost, and never asks whether to move the sessions from
  another machine: none can reach this one. A new pairing forgets what the machine had confirmed
  ([safety-and-secrets.md](safety-and-secrets.md)), and it says that it will ask again.
- **It repairs by itself, once.** A Runner silent for a minute is a failure, never a choice: the application
  writes its service again and starts it, or pairs it again. It waits while sessions run, since a repair
  would end them.
- **Then it says why.** Silent for another minute, it says "Tillerly can't run sessions", the reason, and
  offers **Try again** and **Show the logs**. It does not try for ever: a Runner that cannot start would be started
  again and again with nobody told.

There is no Pair, Revoke, Start, Stop nor Restart: to hold the work, the person pauses it (below).
Everything else in this guide about pairing, revoking and starting by hand is for a service shared by an
organization, planned and not offered, or for a checkout.

```mermaid
flowchart TD
    A["Tillerly opens"] --> B{"Its machine paired?"}
    B -- "no" --> C["Pairs it by itself"] --> D
    B -- "yes" --> D{"The Runner answers within a minute?"}
    D -- "yes" --> R["Ready"]
    D -- "no" --> E["Repaired, once: its service written again and started, or paired again"]
    E --> F{"It answers within another minute?"}
    F -- "yes" --> R
    F -- "no" --> G["Tillerly can't run sessions: why, Try again, the logs"]
    G -- "Try again" --> E
    R -- "stops answering" --> D
```

## Online, offline, and what the member sees

Settings › This machine says whether the machine is **Ready** and how many sessions it runs, or that it is
**Paused**, with its name and Tillerly's version there. While its Runner does not answer, a person's own
machine says **Getting ready…**; with a service shared by an organization, the page says **Connecting…**
(paired, not seen yet) or **Offline**.
What each agent does now is on Work. Its settings are there too, in Tillerly Desktop only
([below](#the-machines-settings)).

While the Runner is offline or unpaired, the member's queued sessions wait, each with a reason
anyone in the organization can read: "Dana's machine (dana-laptop) is offline: open Tillerly Desktop
on it", or "Dana's machine is not set up yet: see Settings › This machine". A session already running
whose Runner disconnects waits 2 minutes for it, saying so on its page, then fails. **Check now** on
the Harness page and the plan usage's **Refresh** are disabled, saying the machine is not connected or
that there is none yet, and the last report stays on screen with the machine it came from.

When the Runner comes back the return is calm (D60): one follow-up per ticket was queued however
many comments arrived, a triage reads back as far as the member chose for its schedule (1 to 48
hours), and no more sessions start than the member's **slots** (the sessions of each agent their
Runner runs at once).

## Kept on: started at every login

A Runner started in a terminal stops when the terminal closes, and the member's sessions wait. So
Tillerly Desktop makes it (D78) **a service of the user**, which the machine starts at every
login with no terminal: a launchd agent on macOS, a unit of `systemd --user` on Linux. The application
writes it and drives it itself (D200); the Runner has no command of its service. In a browser, when the Runner is
offline, Settings › This machine says to open Tillerly Desktop on that machine (D187): the Runner is never
published on its own, so the page gives no command of npm.

Three choices shape it:

- **Installed, not borrowed.** The service starts what Tillerly Desktop installed — its own binary,
  run as Node —, never a copy that may vanish; the application writes it again when it has moved.
- **Paired first.** Under the service nobody reads a code and no browser opens. So the
  service is installed only for a Runner already paired — Tillerly Desktop pairs it, then installs it —, and a Runner revoked while it runs as a
  service does not ask for a new code: it writes why in its log and stops, and the machine leaves it
  stopped until its member pairs it again.
- **Only what it needs.** The service records the few variables the Runner
  needs (where the binary and the harness are, the data folder, the network's own authority), and those the
  member names one by one on Settings › This machine — never the whole environment, whose tokens would sit in a file in clear.
  The file is the member's only.

With a service shared by an organization, the Runner's service is stopped and started without being
uninstalled (D157): **Stop** keeps it stopped — at the next login too — until **Start**, and **Restart**
starts it again. On a person's own machine none of the three is offered (D205). To hold the work without stopping anything, the person **pauses** it (D204): the sessions
running finish, and none starts — scheduled or asked by hand — until **Resume**; **Stop now** ends
the running ones too. The pause is the service's, not the Runner's: it decides when a session starts,
so it holds whatever the machine does, a restart included. And the Runner tells its machine where it is — connected or
not, the sessions it runs, the code of a pairing it asks for — on a socket of its data folder only
its user can open.

That is what **Tillerly Desktop** reads ([desktop](../documents/desktop.md)):
an icon in the menu bar — the tray on Linux —, a package of its own beside the Runner's (D200), so
that nobody types a command. It pairs the machine itself — the Runner it starts asks for a
code, which the application approves once the person is signed in, no browser opened — and then installs
the service (it is Tillerly Desktop's shell, D180: the dashboard is its own window; with a service shared
by an organization, it asks first whether the sessions move here when their Runner runs on another
machine — see [desktop](../documents/desktop.md#tillerly-desktops-shell-d180)). From then on its menu has
**Pause**, **Resume** and **Stop now…**, and an update when there is one: **Download**, then **Restart to
update**, asked first while sessions run — and, with a service shared by an
organization, **Stop**, **Start** and **Restart**. It writes and drives the
services itself, in its main process — one place, its own, knows launchd and systemd —, and runs the
Runner's own command only to pair it and to change the machine's settings. And it is not the Runner: quitting it leaves the Runner running.

On a person's own machine (D184, D185), Tillerly Desktop installed starts on **this
machine's API**, a second service beside the Runner's with its own PostgreSQL: it installs that service
when it is not there, waits for it — the window saying "Starting Tillerly…", or "Waiting for your
keychain" while the system's keychain is locked (D188) —, signs the person in by
itself with a secret the API keeps in the system's keychain (no password: one person per machine), and
pairs its Runner as above. When the API cannot start — a migration of an update that fails, PostgreSQL
that does not start —, the window says so instead: that the data is safe, the first line of what failed,
the copy taken before the migration, and **Try again**; and when the API does not sign the person in
with the machine's secret, it says that too, with **Try again**. Nothing of the hosted service of the phase 2 is
offered there: no teams, no invitations, no sign-out ([desktop](../documents/desktop.md#this-machines-api)).

The app also **tells its member what waits for them** (D158), as the system's
notifications — the Runner stopped or not, since the app stays on. It opens a stream of its own on the
service with the Runner's token, beside the Runner's, and the service decides what to tell and to
whom: a human action opened for them — a resolver's session that stopped with its questions, or
failed, among them —, a build that failed or a pull request opened on a ticket of theirs, and another
agent's session of theirs that failed. The service sends what happened and the page it opens; the
app writes the words ("ACME-143 needs you", the question under it) and a click opens the page.
Settings › This machine mutes each kind at once — a failed session of the triage, a planner or a
publisher is muted until the member turns it on —, and the service keeps the mutes for the member (D161): the same on each of their machines, and what they muted is never sent. A Permission request is
never muted: a session waits for its answer. It is live only: what happened while the app was off is
not told again, but when the app's stream opens the service sends one summary, "3 things wait for
you" — the member's open human actions (unless muted) and their Permission requests —, and Work is
where they wait ([desktop](../documents/desktop.md#notifications-d158)).

**The machine has the last word on what leaves the sandbox** (D160). A member's
Policy may let commands out of the sandbox, and give command secrets whose commands run outside it;
the service sends them in the job, so a service that was compromised could send others. The Runner
therefore runs outside the sandbox only what **its machine confirmed**: before a session starts, a
command or a command secret this machine has not confirmed is asked of Tillerly Desktop, whose window
**Confirm on this machine** opens by itself, in front, naming the ticket waiting and each command
whole. Confirm, and the machine keeps it — Settings › This machine lists it under **Confirmed
commands**, where Remove has it asked again —; Refuse, and the command stays in the sandbox for that
session (a command secret refused, the session does not start), asked again next time. The session
waits for the answer within its own timeout. With Tillerly Desktop closed, the machine refuses at once, and the
session's log says to open it and start the session again. The
answer travels on the Runner's socket, which only the member's user opens and no session reaches: an
agent cannot confirm its own command. What a machine confirmed belongs to its pairing; paired again,
it asks again ([policies](../documents/policies.md#the-machine-confirmations-d160),
[desktop](../documents/desktop.md#machine-confirmations-d160)).

```mermaid
sequenceDiagram
    autonumber
    participant S as Tillerly (the service)
    participant R as Runner
    participant A as Tillerly Desktop
    participant M as Member
    S->>R: a job, with the commands its member's Policy lets out
    R->>R: confirmed on this machine already? then it starts
    R->>A: asks, on its socket: the ticket, each command whole
    A->>M: Confirm on this machine, in front
    M->>A: Confirm, or Refuse
    A->>R: the answer, on the same socket
    R->>R: confirmed: kept, let out · refused: left in the sandbox
    R->>R: the harness starts, its timeout less the wait
```

```mermaid
sequenceDiagram
    autonumber
    participant S as Tillerly (the service)
    participant A as Tillerly Desktop
    participant M as Member
    A->>S: opens its stream, with the Runner's token
    alt something waits for the member
      S-->>A: waiting: how many things wait, Work (to this stream only)
    end
    A->>S: reads the member's mutes (the Notifications of Settings › This machine)
    Note over S: a human action opened · a build failed · a pull request opened · a session failed · a Permission request
    S->>S: a kind the member muted? nothing sent
    S-->>A: what, on which ticket, and the page it opens (to the owner only)
    A->>M: the system's notification, in the app's words
    M->>S: a click: the page on the dashboard (Work, the session)
```

```mermaid
flowchart LR
    I["Tillerly Desktop installed"] --> P["its Runner paired<br/>(the code approved once signed in), then stopped"]
    P --> S["Tillerly Desktop installs the service<br/>(in its main process)"]
    S --> L["launchd / systemd --user<br/>start it now and at every login"]
    L --> R["Runner connected:<br/>sessions run"]
    R -- "crashes" --> L
    R -- "revoked (shared service): says why, stops" --> X["stopped until paired again"]
    X --> P
    R -- "Stop (shared service)" --> Z["stopped, at login too"]
    Z -- "Start" --> L
    A["Tillerly Desktop<br/>its menu and Settings › This machine"] -. "pairs it, then installs the service" .-> S
    A -. "its update · with a shared service, Stop, Start, Restart" .-> L
    R -. "its state, control.sock" .-> A
    A -. "Confirm on this machine (D160)" .-> R
```

## The machine's settings

Some things only the machine may decide: which program is the harness, which folders a session may write
beyond its own, which it never reads, where its links may lead, and which variables it gets. They are in a
file only the Runner writes (D176), and the person changes them in Tillerly Desktop, on **Settings › This
machine** — the CLI's path on Settings › Harness, beside what it is about (D206).

The page shows what agents and tickets wrote, so it is not trusted to open anything by itself. It asks the
application; the application asks the person, in a dialog the page cannot press, when the change lets a
session reach more — or names the program, or gives it a variable —; and only then does it run the Runner's
command, which writes the file. What closes something is done at once; a variable removed is asked while
sessions run, since what runs them starts again without it. The service takes no part: it never
learns what a machine allows.

```mermaid
flowchart TD
    P["Settings › This machine: a folder, a variable<br/>Settings › Harness: the CLI's path"] --> A["Tillerly Desktop reads the change"]
    A --> Q{"Does it let a session reach more?"}
    Q -- "no" --> W
    Q -- "yes" --> D["A dialog of the application:<br/>the folder whole, a variable by its name"]
    D -- "not confirmed" --> N["Nothing changed, what was typed stays"]
    D -- "confirmed" --> W["The Runner's command writes the machine's settings"]
    W -- "a variable" --> S["its value in the Runner's service, which starts again"]
    W --> T["The page shows it; the next session has it"]
    S --> T
```

In a browser the page says to open Tillerly Desktop: there is no way to these settings from anywhere but
the machine ([desktop](../documents/desktop.md#settings--this-machine-d206)).

## What the Runner reads and reports besides sessions

**Its configuration is the member's settings** (D56): the repositories folder of Settings ›
Projects, and the login mode of Settings › Harness. The Runner reads them from the service when a job
starts and before each check, so a change on the dashboard holds for the next session. Where the
harness's CLI is belongs to the machine instead ([above](#the-machines-settings)): the program that runs
is never named by the service.

**Whether the harness is ready is the Runner's word** (D57, D73). At each hello, on **Check now**, after
a change of the CLI or the login, and every 5 minutes, the Runner reports for each harness: where it
found the CLI, its version, whether it is logged in, and the MCP servers the harness has authorized
itself, with their status. The service decides whether a member's sessions can start from that
report, never by running a CLI of its own: online, it has none.

**The plan usage** of the harness account, the share of each limit already used, is read by the
Runner the same way: after each hello, every 5 minutes, and on **Refresh**. A reading runs no model
and costs nothing.

**The member's folder is listed by the Runner** (D85). **Save and
list repositories** on Settings › Projects asks the member's Runner, as **Check now** does; it reads
the folder on its machine and reports its repositories, which the service saves as projects. The
service reads no path a member sets, and gives no folder by default. With the Runner away, the
folder is saved and the page says it is not listed. A remote reaches the service without the user
and password a git rule may write in it, and a listing it refuses is answered with why.

**The session files left behind.** A session's settings and MCP configuration hold credentials and
its run token, and are deleted when it ends. A Runner killed outright cannot; so every 5 minutes it
deletes the files of any session it no longer holds.

## Where the code comes from

Each member chooses where all of their projects come from, never a mix (D66): **their folder**, or
**their code host** (Bitbucket, GitHub or GitLab, chosen at each import when they have a token on more than one: the import opens on one whose last test passed or never ran, and names each with how its test went, D229). The choice decides the **checkout** of every session: where
on the machine it works.

**From the folder.** When a job starts, the Runner lists the repositories folder and takes the clone
directly inside it whose git remote is the project's, whatever its folder is named. The member's
clone is used as it is: their branch, their dependencies, their `.env`. A clone missing from the folder fails the
session: "payments cannot be checked out on this machine: it is not in the repositories folder".

**From the code host: the Runner's own clones** (D83). The member
needs no folder at all:

- **Where.** Beside the data folder, never inside it: on macOS
  `~/Library/Application Support/Tillerly-clones/<host>/<owner>/<repository>` (from a checkout,
  `~/.tillerly-clones/…`), with a resolver's tickets'
  repositories beside each clone, as in a folder. The resolver's sandbox forbids the whole data
  folder, so a clone there would be out of reach of its own checks.
- **How.** Cloned over SSH with the machine's own git login, the one the member pushes with. No
  credential that reads or writes the code leaves the service.
- **Fresh before every session.** The Runner fetches the clone, following a renamed default branch
  too. When no triage or planner of this Runner is reading the clone, it also moves its working tree
  to the tip of the project's base branch; while one reads it, it only fetches. A resolver always
  works in its tickets' own repositories, made from the refs the Runner fetched (below).
- **Failures.** A clone that cannot be made refuses the session: "payments could not be cloned:
  <git's first line>". A fetch that fails lets the session start on what was fetched before, with a
  line in its log saying so.
- **Dependencies.** A fresh clone has none installed and no `.env`. A resolver installs them in its
  worktree with the repository's own command, from the public registries its sandbox reaches; any other
  host is asked of the member first (D202). Those kept on the code host itself do not install,
  since the sandbox cannot reach it (D87), and the resolver reports that check as not run. The
  development secrets stay on the machine: a project that needs them is one of the folder.
- **Nothing is deleted on its own.** The Runner never deletes a clone or a worktree by itself: a
  worktree may hold work not pushed, and the machine is the member's. Settings › Worktrees lists its worktrees (D84,
  D89, D206), old layout and new; the one chosen shows its branch,
  last commit and whether it holds changes not committed or commits not pushed, and opens its Builder
  ticket; **Delete the worktree** asks first, saying what is lost, and is refused while a session is queued or running on the ticket, on its slot, or — for
  a worktree of no project of the member — on any project (D91). The Runner deletes only a worktree
  it listed itself, whole and with no link in its path, and the local branch, never the code host's
  nor the one the clone's work starts from. A session's sandbox writes no folder of
  the Runner's worktrees but its own slot's (D90): what the Runner lists and deletes there is never a
  session's. The disk the clones take is a known gap.

How a deletion goes, from the click to the row that disappears — the service never names a path,
and the Runner checks the place again right before it deletes:

```mermaid
sequenceDiagram
    actor M as Member
    participant D as Settings › Worktrees
    participant S as The service
    participant R as Runner
    R->>S: its worktrees, at its hello, when a session ends and on Refresh
    M->>D: Delete the worktree, after reading what would be lost
    D->>S: delete this worktree (the id the Runner gave it)
    alt a session of the member keeps it, or the Runner is offline
        S-->>D: refused, and why, on its row
    else
        S->>R: delete the worktree of this id
        R->>R: lists again and finds the id
        R->>R: no session in its slot now, nothing in its path a link
        R->>R: deletes it, and its local branch
        R->>S: the listing after it, and how the deletion went
        S-->>D: the row gone, or why it is still there
    end
```

The Runner reaches git with hardened settings: it accepts only a clone address of the expected
shape, runs none of the clone's own hooks, and makes each clone apart before moving it in place, so
a clone stopped half-way is never taken for a whole one.

## The Runner's tools: a resolver's git, confined

Every command of a resolver runs in its **sandbox** (D86), git's included; the sandbox writes no `.git` folder and cannot reach the code host (D87). So each ticket
gets a **repository of its own** beside the clone, its git data out of any `.git`, borrowing the
clone's objects. The resolver commits there; what needs the code host, the Runner does, through a
small MCP server for its own sessions: its only listener, on `127.0.0.1`, reached with a running
session's run token. Four tools, each taking a ticket of the session, never a command or a path:

- **Open a worktree**: the Runner fetches the clone and makes the ticket's repository, from its
  pushed branch when there is one, else from the base branch.
- **Sync a worktree**: the Runner fetches; the resolver merges what came, in its sandbox.
- **Push a branch**: from the clone, with the member's git login, never forced. A branch someone
  else moved meanwhile is refused, and the resolver syncs first.
- **Remove a worktree**: when the resolver saw the ticket merged or declined.

A fifth, which no agent calls by itself, is the harness's permission prompt: it asks the member for what no
rule of the session allows, and waits for the answer (D154).

The job names the session's slot and tickets (the open ones its slot holds, and the one it is
started for): the sandbox protects each one's git configuration and hooks by their exact paths, and
the folders of the other slots whole — every folder of the Runner's worktrees but its
own slot's, beside its clone and beside the others (D90), since the Runner lists and deletes there; the Runner makes a repository where no session writes, then
moves it in place. A ticket followed
midway gets its repository in its next session. The resolver's own `git push` fails: its repository
has no address to push to. Worktrees of the old layout stay, with anything not pushed; a ticket
resumed starts again from its pushed branch.

The same server **relays the workflow tools** of every session (D94): an agent calls
its Runner, and the Runner passes the call on to the service with its own token beside the run
token, then hands the answer back as it came. The service takes a run token only from the Runner of
the run's owner, so a run token alone — read from a session's files, or printed by one of its
commands — opens nothing. When the service cannot be reached, the agent is told so and may call
again. Online, a confined session's commands cannot reach the service's host at all.

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| The agents run on the member's machine (D5, D7, D9) | Their CLI, login, plan, repositories and secrets are there; a server would have to hold everyone's logins | A shared server; a cloud runner in the first version (D12) |
| The Runner connects out and keeps one stream (D5) | No inbound port, no NAT or VPN to cross; what a security review accepts, as for self-hosted CI runners | The service reaching into the machine |
| The service sends jobs, never commands (D6) | A compromised service cannot run a shell on a member's machine | Shell commands sent to the machine |
| The Runner pairs itself, the member approves (D75) | Nobody using the dashboard can run the repository's script; the device flow of `gh auth login` | A pairing command with the dashboard's code (D71); a list of Runners waiting on the dashboard |
| A token per Runner, hashed, checked at every request (D54) | Revocable, and it says whose Runner it is; a revocation holds at once | A token per member typed by hand; a code at every start |
| Pairing or revoking is allowed while sessions run | A lost machine never blocks a new one | Refusing a pairing while sessions run |
| One stream per member, only the owner's jobs (D55) | A Runner runs only its owner's work, with their credentials (D6, D32) | One stream filtered at the Runner |
| The repositories folder and the login mode are set on the dashboard (D56) | A member has one Runner: their settings and their Runner's are one | A configuration file on the machine |
| What the machine alone may decide is in a file only the Runner writes (D176, D206) | A compromised service must not choose the program that runs, nor open the sandbox | The CLI's path sent by the service |
| The harness's readiness and plan usage are the Runner's report (D57, D73) | Online, the service has no member's CLI | The service running each member's CLI |
| The Runner's own clones, over SSH, fetched each session (D83) | No folder needed, code read as it is on the code host, no code credential leaves the service | A short-lived token from the service (D9's first idea); clones in the data folder; a worktree per session for the triage and the planner |
| Clones and worktrees are never deleted by the Runner (D84) | A worktree may hold work not pushed | Deleting the clones when the Runner is revoked; pruning what is no longer a project |
| A worktree is deleted only by its owner, whole and by the id the Runner listed it with, never while a session of theirs keeps it (D89, D91) | The service must never name a path to delete, and a session writes beside the clones | A path sent by the service; matching a project by its remote only |
| A session never writes a folder of the Runner's worktrees but its own slot's (D90) | The Runner lists and deletes there outside any sandbox: a link a session put there would lead it out | The Runner's own checks only |
| A resolver's git in its sandbox; the push is the Runner's, through tools on `127.0.0.1` (D86) | A push hook could be skipped with a shortened option, and rules on git's words give way to a quoted word | Wider deny rules; a push check git can skip; a route of the service asked at each push; converting the old worktrees |

## Not built yet

- **Windows**, and the Runner's service tried on a Linux machine.
- **The hosted service**, shared by an organization: built in the code, planned, not offered (D183).
- **Phase 3**: a Runner in a container, for an organization that allows an API key (D12).
- **Tillerly Desktop's open question**: the machine renamed.

## Further reading

- [runner](../documents/runner.md): the pairing, the protocol, the restarts, Settings › This machine,
  [the Runner's tools](../documents/runner.md#the-runners-tools),
  [the relay of the workflow MCP server](../documents/runner.md#the-relay-of-the-workflow-mcp-server)
- [workspace](../documents/workspace.md#checkouts): the checkouts, the clones and
  [the tickets' repositories](../documents/workspace.md#the-tickets-repositories)
- [harness](../documents/harness.md#readiness): readiness and [plan usage](../documents/harness.md#plan-usage)
- [security](../documents/security.md#what-child-processes-and-agents-receive): what a session receives, and its sandbox
- [CONTEXT.md › Agent Runtime](../CONTEXT.md#agent-runtime) and [the online service](../CONTEXT.md#planned-the-online-service)
