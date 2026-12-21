# Safety: what is protected, from whom, and how

The tool holds a member's tokens and starts agents that run commands in their repositories with
their logins. This guide goes from the outside in: who can reach the service, how credentials are
kept, what each agent may touch, how long a run's secrets live, and where a human must decide.

It tells Tillerly Desktop first: everything on one person's machine, with nobody else in it. What
belongs to the hosted service, for working as a team, is said as such: it is built in part, and not
offered yet.

## What is worth protecting, and from whom

The service holds the members' **credentials** — tokens for the ticket tracker, the code host, the
CI provider, the documentation and the logs (Jira, Bitbucket, GitHub, GitLab, Buildkite, Confluence
and Datadog today), a harness API key when one is used — and the key that encrypts them. Its agents work on the
member's machine, with their repositories, their harness login and their git login, and they can
write tickets, documentation pages and branches. Who could try to misuse that:

| Attacker | How they would reach it |
| --- | --- |
| A web page open in the member's browser | Requests to the service on `127.0.0.1`, or a host name that resolves to it |
| Content an agent reads | A ticket, a pull request comment, a documentation page or a file with instructions planted in it |
| An agent itself | The tools it is given, and the commands it runs |
| A process posing as a member's **Runner** | The route that hands out jobs, with their credentials |
| Another account on the same machine | The data folder |

```mermaid
flowchart LR
    subgraph Browser["The member's browser"]
        X["Any web page"]
    end
    subgraph Machine["The member's machine"]
        D["Dashboard, in Tillerly Desktop's window"]
        API["Service on 127.0.0.1"]
        R["Runner"]
        subgraph Sandbox["A session, its policy and sandbox"]
            A["Agent"]
        end
        K["The system's keychain: the keys"]
        DB["PostgreSQL, on a Unix socket"]
    end
    subgraph Outside["Outside services"]
        T["Ticket tracker"]
        DL["Documentation, logs"]
        C["Code host"]
        CI["CI provider"]
    end
    D -->|"JSON, through the application"| API
    X -.->|"refused"| API
    R -->|"Runner token"| API
    A -->|"run token, its tools only"| R
    R -->|"relayed, Runner token beside it"| API
    R --> A
    API -->|"reads only"| T
    API -->|"read scopes only"| C
    API -->|"read builds only"| CI
    A -->|"granted MCP servers, as the person"| T
    A -->|"granted MCP servers"| DL
    A -->|"Runner's tools, its tickets only"| R
    R -->|"pushes the session's branches"| C
    API --- K
    API --- DB
```

## Who can reach the service

The service listens on `127.0.0.1` only, and nothing can change that: no other machine reaches it.
That is not enough by itself. Any web page open in the member's browser can send requests to
`127.0.0.1`, and a host name the attacker controls can be made to resolve to it (DNS rebinding). A page
served from another port of the same machine is the same site to the browser, which sends it the
person's sign-in too, and the service starts agents with the member's logins, so a forged request
could do real harm. A **local access policy** runs before
anything else and answers only four callers (decision "The service refuses requests that do not come
from the dashboard, from an agent or from the Runner", D114 and D116):

- **The dashboard.** In Tillerly Desktop its window never calls the service: the application does, for
  it, with a header no web page can send. In a browser, in development and online, a request must name
  the service's own host, so a rebound host name is refused; one the browser marks as cross-site is refused, reads included (some reads call the tracker with
  stored tokens); a write must carry the dashboard's own origin; bodies are JSON only, so no HTML
  form can post to it.
- **The agents**, on the workflow MCP server, each with its **run token** (below).
- **The Runner**, on its own routes only, with the token its pairing gave it. That token opens
  nothing else: on the dashboard's routes it counts for nothing.
- **A super admin**, on the platform's routes only, two ways and each on its side (D114, D116): with
  the platform's token, from the server itself only — sent from anywhere else, the token is refused
  whatever else comes with it, so a stolen token opens nothing from the internet —; or signed in on
  the dashboard, the control panel, as a call of the dashboard like any other — on the server itself
  that way is refused, so a stolen sign-in opens nothing there.

```mermaid
flowchart LR
    T["curl on the server,<br/>the platform's token"] --> R{"/api/platform"}
    C["The control panel,<br/>a super admin's sign-in"] --> R
    X["The token from anywhere else"] -.->|refused| R
    Y["A sign-in on the server itself,<br/>no token"] -.->|refused| R
    R --> G["The platform's guard:<br/>the token's hash, or a super admin's sign-in"]
```

CORS was rejected: it grants access, it does not refuse it. The policy is about the browser: a
program already running as the member could forge any request, or read the key and reach the
database directly anyway.

### Signing in

**On your own machine there is no password** (D185). One installation is one person, the system's
user. Tillerly Desktop signs them in by itself with a **local secret**, made at the first start and kept
in the system's keychain, which its window never sees. A password would defend nothing there: whoever
is the system's user can read the database anyway.

**In the hosted service, and in development, people sign in with an email and a password** (D115).
Every request of the dashboard is signed in, and who is asking is read from the sign-in alone
([tenancy › Signing in](../documents/tenancy.md#signing-in)):

- **A password is never kept.** The service keeps a slow, salted hash of it (Node's scrypt), 12 to
  128 characters, compared in constant time, and never in a log, a view or an error — a refused
  sign-in never repeats what was sent.
- **A sign-in is a row, carried by a cookie.** Signing in, or joining from an invitation's link,
  makes a row and gives the browser a random token in a cookie the page's code cannot read
  (HttpOnly), sent only on the dashboard's own requests (SameSite=Strict) and, online over HTTPS,
  only over HTTPS and only to that host. The service keeps the token's hash, made with
  `TILLERLY_TOKEN_KEY`, so a copy of the database signs nobody in. It ends after 7 days unused and 30 at
  most; **Sign out** deletes it at once; a password changed ends every other sign-in of the person,
  a password set from a link or a deactivation every one.
- **A super admin's sign-in is short and guarded harder** (D116): it opens every organization's
  registry from the internet with a password only — no second factor, the user's choice —, so
  it ends after 30 minutes unused and 8 hours at most, and five wrong passwords in 30 minutes hold
  their email, where everyone else has ten in ten. A super admin is never a member of an
  organization: the database refuses it, so their sign-in opens no organization's work.
- **A forgotten password is set again with a code sent by email** (D174): six digits, 15 minutes, five
  tries, for everyone but a super admin.
- **Or with a link, shown once**. Whoever is above the person makes a
  password link: an organization admin for a member, a super admin for anyone of an organization, the
  platform's token for a super admin. The service keeps only its fingerprint (made with
  `TILLERLY_TOKEN_KEY`), shows it once, keeps one open per person, and lets it be used once within 24
  hours; the token is after the `#` of the link, which no server logs
  ([people-and-teams.md](people-and-teams.md#password-links-a-forgotten-password)).
- **Wrong passwords are counted** per address and per email, a kind of D97's limit of its own: past
  it, every sign-in of that address or that email is refused for the window, the right password too
  — unlike a token, a password can be guessed. An unknown email, an account with no password yet and
  a wrong password get the same answer, in the same time, so the page never tells which emails have
  an account. The count lives in the service's memory: a restart forgets it.
- **In development** the member signs in the same way, with the password of `TILLERLY_DEV_PASSWORD`
  in `apps/api/.env`, which the service never prints; no development identity signs in whoever
  reaches a development service. A person with no account yet makes one with a code sent to their
  email, or from an invitation's link ([people-and-teams.md](people-and-teams.md#signing-in)).

**Pairing a Runner** (D54, D75): on your own machine Tillerly Desktop pairs it by itself, with no code
(D185). Elsewhere the Runner prints a code, its member approves it on the dashboard,
and only the Runner that printed it is given its token, once. The service keeps only hashes and
checks the token at every request, so **Revoke** holds at once. Pair only a Runner you started
yourself: it runs your sessions with your credentials. The flow is in [the-runner.md](the-runner.md).

**Reached from elsewhere, the hosted service** (D93, D95, D97). For a Runner on another machine, or a browser
over HTTPS, a reverse proxy stands in front of the service on the same host: it holds the
certificate, serves the dashboard's files, and forwards the API and the workflow MCP server to
`127.0.0.1`, where the service still listens alone. The dashboard and the service are then one
address (`TILLERLY_PUBLIC_URL`), so the same policy holds: that address's host and origin are admitted
besides the machine's own. Three things change with it:

- **The service counts who asks.** Each address may call each route so many times a minute, the
  routes a Runner reaches before it is paired fewer (each route counts apart), and an address that
  sends ten wrong tokens in ten minutes has its next wrong ones refused 429 for ten; wrong passwords
  are counted apart, per address and per email (above). A right token
  always passes: a token is never guessed, and refusing it would let anyone sharing a Runner's
  address, an office's network, keep it out. The address is the one the proxy names, only a proxy on
  the same machine is believed, and without a proxy nobody's word about an address is.
- **The hashes have a key.** The tokens and pairing codes the service checks are kept as hashes made
  with a key that is not in the data folder (`TILLERLY_TOKEN_KEY`, in the service's environment; in the
  keychain on a person's machine): a
  copy of the database alone does not let anyone try a pairing code against it. Changing the key
  makes every Runner pair again, unanswered invitations and open password links stop working, and
  everyone is signed out.
- **Every door is tried against another organization** (D118, D121): every route of the service, every tool of the workflow MCP server,
  every route of the Runners' side, every background loop and every route of the platform is tried by
  a test against a person of another organization and, where the door is a member's, a teammate —
  the other's ids answer as ids that do not exist and change nothing; a loop does each organization's
  work with its own member's credential, on its own rows; the platform refuses every person of an
  organization; a link, a password or a pairing code of one organization acts on nothing of
  another's. A door added later without its test fails the tests.
- **Still private.** The service behind its proxy is tried on one machine or a private network,
  never put on the internet (D92): the host is public once the server is done (D110).

```mermaid
flowchart LR
    B["A browser"] -- "HTTPS" --> P
    R["A member's Runner,<br/>another machine"] -- "HTTPS + its token" --> P
    subgraph H["The service's host"]
        P["Proxy: certificate,<br/>the dashboard's files"]
        A["Local access policy"]
        L{"Rate limits<br/>by address"}
        S["The service, 127.0.0.1"]
        P -- "/api, /mcp + the client's address" --> A
        A -- "the right host and origin" --> L
        L -- "within the limits" --> S
    end
    A -. "another host or site" .-> Y["403, refused"]
    L -. "too many, or a wrong token after 10" .-> X["429, refused"]
```

## Credentials: encrypted, never returned, never logged

A **credential**, a secret the service stores for a connector or a harness, is:

- **Encrypted with a local key** (AES-256-GCM). In Tillerly Desktop the key is in the system's keychain,
  made at the first start, with the service's other secrets (D184); in development it is a file of the
  data folder, readable by its owner only. On a server it comes from the provider's secret manager
  with the rest of the service's environment, at every start, and the service refuses to start without
  it (D127). Plain text in the database was rejected. Losing the key loses every credential, which is
  then typed again ([where-things-live.md](where-things-live.md)).
- **Never returned once stored.** The dashboard shows only a hint, the last four characters. A form
  never fills in an old secret: replacing one always means typing a new one.
- **Never written where it does not belong**: not in a log, a prompt, a run log, an error message, a
  ticket comment or a documentation page; an unexpected failure is answered "Internal error".
- **Sent only to the server it was given for.** A connector's address is `https`, or `http` on this
  machine alone, so a token never crosses a network unencrypted (D221). A tracker token goes only to its
  own site's address; moving any connector to another server — another scheme, host or port — deletes
  its credential with the move, before anything is tested, and the page asks the token again (D222).
- **Tried before it is stored.** A token typed is tested with its connector first; one its service
  refuses is never stored, and the one stored before stays (D223).
- **Dated.** The dashboard warns 14 days before it expires; expired, or refused by its service, it
  holds every session that needs it, saying what to renew.

## Read-only where the service reads

The service reads three outside services for itself, and writes nothing with their tokens: the
**ticket tracker** (the tickets and their comments), the **code host** (pull requests, their
comments, repositories) and the **CI provider** (builds). Bitbucket's and Buildkite's tokens are asked for
with read scopes only, and reach no agent; Jira's is the member's personal token, which could write. On
GitHub and GitLab one token serves all three: it only reads the code and the pull requests, and writes
issues, which the agents do with it when the tickets are there (D129, D162). Everywhere a resolver reads
pull requests through the service's own tools.

That is why **a resolver cannot reply on a pull request**. When it cannot answer a reviewer, the
question goes to the dashboard, with a reply ready to paste, and the human decides what to say
(decision "What the resolver cannot answer goes to the dashboard only"). Giving the resolver a
token that can write was rejected.

What the agents do write, they write **as the person** (D11): tickets and documentation through the
MCP servers of the member's connectors, and branches, which the Runner pushes with the machine's own
git login. No stored credential can write code (D22, D83), and none reaches an
agent's sandbox (D87).

## What each agent may do

Each agent has a **policy**, written in no harness's words: what it may do
with files, the shell and git, and which MCP servers it may call. The harness adapter on the Runner
turns it into the harness's own rules. A session whose harness cannot guarantee its policy does not
run with a warning: it waits, saying what cannot be guaranteed.

| Agent | Files | Shell | Git |
| --- | --- | --- | --- |
| Triage | read | none | none |
| Resolver | edits its worktrees only | any command, in a sandbox | in the sandbox; the Runner pushes its tickets' branches, which the service names — never the base branch — (D136) |
| Planner | read | none | reads the history, in a sandbox |
| Publisher | read | none | none |

An agent reaches only the connectors of the project it works on, with the access its role needs: the
triage reads the logs and writes tickets, a resolver writes tickets and reads the documentation, the
planner only reads, the publisher writes both.

**Every other MCP server is denied whole**. A harness loads servers by itself, the member's own and
every connector of their account: an agent could reach for a similarly named connector instead of
the one it was granted, with 23 of an account's connectors — mail, drive, a deploy tool — in its
reach. The rest is hidden from the agent, not merely refused; loading none of the
harness's own servers was rejected, since some sessions need one.

And for every agent: **no agent reads the files git ignores** in the clones it works from (`.env`, a
local configuration, `.mcp.json`, whatever their names) with its tools or its sandboxed commands,
and **none changes the clone itself**.

**No session reads a `.env` file anywhere** (D113): the Runner denies every one of them —
their variants (`.env.local`, `.env.production`, …) and `.envrc` too, all but `.env.example`, which
holds no secret and which a change adding a variable edits — to a session's tools and to its
sandboxed commands, and hands no session the service's secrets should the member's shell export
them. In a checkout, the database's password is in the service's own `apps/api/.env`, beside
`TILLERLY_TOKEN_KEY`: the database must stay out of every session's reach. In Tillerly Desktop there is
no such file: the database has no password and answers on a socket, which no session opens, in a folder
no session reads. **On Linux**, Claude Code's sandbox skips a rule that
names a file in any folder, so the Runner names each `.env` by its path instead, looking below the
home and the service's own folder when a session starts; one made later, or buried deeper than eight
folders, is refused to the session's tools only ([security](../documents/security.md)).

**Nor through a link** (D176): Claude Code reads what a repository's `CLAUDE.md` imports by
itself, checks the path as the import writes it, then follows a link — so `@docs/setup.md`, a link to
the clone's `.env`, put the secret into a session, past every rule. Before a session starts, the Runner
looks at every link of its clones, its worktrees or its plan's folder, committed or not — eight
folders down, never in `node_modules` and the like — and refuses the session when one lands on a file
it may not read, on a folder holding one, or on any folder outside its working folders — whose own links it never walks —, naming the link; a folder it cannot list refuses the
session too, since a link there could not be checked — the check never fails open in silence. And since Claude Code follows an import outside a repository only once
you have approved it for that folder in an interactive session, the Runner refuses a session while
such an approval stands for one of its folders (D176): a build tool's links (`bazel-*`,
nix's `result`) and the folders you allow on your machine are the only links out it lets be
([runner](../documents/runner.md#against-a-compromised-control-plane-d176)).

## What a member widens: their Policy

The policies above are the code's. **Policies** (D153) — in the sidebar after Outcomes (D156) — shows each agent's
tools and what the code always refuses, and lets a member widen what their own sessions may do, in
layers — the code's permissions, then its **fixed limits**, which no rule opens, then the member's
rules ([policies](../documents/policies.md)):

- **a command run outside the sandbox**, exactly as its rule writes it — an argument added runs it in
  the sandbox, so that the agent cannot hand the program a file it wrote there;
- **a tool** of one of the member's connectors, or every tool of a custom MCP server of theirs;
- **a destination**, a host and a port the proxy refuses otherwise, such as a test database on
  `localhost`;
- **a command secret**: a variable the Runner fills before each session, outside the sandbox, with the
  output of a command of the member's, such as a short-lived token — the command may read a keychain or
  a password store, which an agent's command never does (D224). The command runs with the member's
  login, and the agent can read the value it prints; the Runner keeps the value out of the run's log
  and its summary, and the service never holds it. A secret never sets what a program or the harness
  reads its own settings from (D225).

The fixed limits are checked twice, by the service when a rule is added and by the Runner on every
job: outside the sandbox never git, a shell, an interpreter, a package's installer, a test runner, what
runs another program or what reads the member's credentials, by the program's name, nor a program in a
folder anyone writes (D224); never the code hosts — a name below one included —, the service's port on
any host, the cloud's metadata or the hidden files, and a registry every session reaches already needs
no rule (D226). Outside the sandbox nothing of the sandbox holds — the proxy, the hidden files, the
tickets' git —: a member allows only what they would run themselves.

**The job carries commands** (D6 amended by D153): those its member allowed, which the Runner runs
past its fixed limits. A compromised service could send one the fixed limits do not name — they are a
list of names, never a boundary —, so **the member's machine confirms each one** (D160): the Runner runs outside the sandbox only the commands and command secrets its machine
confirmed, by their exact words, asked once in Tillerly Desktop's own window **Confirm on this machine** (from
a checkout, in a terminal too) and kept on that machine under its pairing. A line the service
changes is asked again; one refused stays in the sandbox. The answer comes back on a socket of the
member's user, which neither the service nor a session reaches: a session's sandbox opens no Unix
socket, so an agent cannot confirm its own command
([policies](../documents/policies.md#the-machine-confirmations-d160),
[security](../documents/security.md#the-threat-model-today)).

### When a session needs more: a Permission request

A session that needs what nobody granted asks instead of failing (D154): a command
outside the sandbox, a tool of an MCP server its agent is not given, a host on the loopback its proxy
refuses. Its Runner sends the member a **Permission request**; the dashboard shows it in a dialog on
whatever page they are — the command whole, and for a command the warning that outside the sandbox it
reaches every file and every host of the machine —, the sidebar counts what waits, and the session's page lists what it asked. The member answers **Once**, **This session**,
**Always** (a rule of their Policy, exactly as asked) or **Deny** (for the rest of the session);
**Later** puts the dialog aside until something new is asked. The session waits for the answer until
its own timeout, nothing more.

Two things keep an answer from being more than the member meant. An answer once covers the call the
member saw: the same tool asked with other arguments is asked again. And a command allowed on the
dashboard is still **confirmed on the machine** before it runs: the dashboard's answer travels
through the service, which D160 does not trust with a command, so the Runner asks its app's **Confirm
on this machine** as for any line of a Policy — refused, or with no app to ask, the command is denied.
A destination and a tool are not lines of D160: the dashboard's answer is theirs
([policies](../documents/policies.md#the-permission-requests-d154)).

```mermaid
sequenceDiagram
  participant S as Session (sandbox)
  participant R as Runner
  participant API as Service
  participant D as Dashboard
  participant M as Member
  participant A as Tillerly Desktop
  S->>R: a command outside the sandbox, a tool, a host
  R->>R: the fixed limits, then the session's own answers
  R->>API: Permission request (pending)
  API->>A: notification, never muted
  D->>API: what waits (every few seconds)
  D->>M: the dialog, on any page
  alt Once · This session · Always · Deny
    M->>D: the answer
    D->>API: the answer (Always: a rule of the Policy too)
    API->>R: permission-answered
    alt a command allowed
      R->>A: Confirm on this machine
      A-->>R: confirmed: it runs · refused: denied
    else a tool or a host allowed
      R-->>S: it runs
    end
  else Later
    M->>D: put aside until something new is asked; the sidebar's line brings it back
  else the session ends first
    API->>API: the request closed, an answer refused
  end
```

## The resolver's sandbox, and its git

A resolver runs the repository's own checks, whatever they are, so no list of allowed commands could
describe it. Instead its commands run in the harness's **sandbox** (D176). They write in its
worktrees, in a temporary folder and in the tools' true caches — npm's, yarn's, pnpm's, Gradle's,
the downloads of cargo and go —, and nowhere else of the home: a folder whose code runs later outside
the sandbox (Maven's repository, go's modules, what `npx` runs) is written only once the member allows
it on their machine — a folder inside the home, never the home itself, `/` nor a folder holding the home
(D227): allowed, every session could change what starts at the next login (`~/Library/LaunchAgents`, `~/.config/systemd/user`) and the programs kept in the home, outside the sandbox.
They read the rest of the disk, but never the data folder, Tillerly's own
application (D203), the SSH keys, the files a git login keeps its credentials in, nor the known
folders of credentials: the clouds', the clusters', the registries', the signing keys, a password
manager's, the keychains' files, the browsers' profiles and Claude Code's login. Nor do they get the
member's environment: only a short list of variables a toolchain needs, and those the member adds. The network is **closed** (D202): a
session reaches the public registries — npm, PyPI, Maven and Gradle, Go, Rust, RubyGems, the containers,
a code host's anonymous downloads — and the hosts its member's Policy names, such as the company's own
registry; any other host is asked of the member while the session waits, as a command is, and Always
writes it into the Policy. All of it goes through **a proxy of the Runner's, one per
session** (D133): the proxy refuses the code hosts — every one the service has an
adapter for, whichever the project's is (D87) — and the control plane, by their names, and the
loopback and the cloud's metadata, by the address it resolved — the loopback but for a host and a port its member's Policy names, never the service's port (D153); it answers the agent with the rule
that refused it, and it records every host the commands asked for — never what they sent. The run's
page shows them on its **Sandbox** card, the refused first ([runs](../documents/runs.md#the-run-page)),
so a session talked into calling a host it had no reason to is seen. If the sandbox or its proxy
cannot start, the session fails. On Linux, where Claude Code's sandbox skips a rule naming a file in any
folder, the Runner names each `.git` it finds by its path instead, as it does each `.env`; one created
where none was is not refused there yet ([security](../documents/security.md)).

**Git runs in the sandbox too (D86), and nothing runs outside it** but the commands its member's Policy names, never git ([above](#what-a-member-widens-their-policy)). Each ticket of the session has a repository of its own beside the clone, in its slot's
folder, whose git configuration and hooks the sandbox protects by their exact paths (a wildcard would
let the folder be renamed and replaced); the Runner makes it where the session cannot write,
and the other slots' folders are out of its reach (otherwise a file
the session wrote could run a command of its own outside the sandbox, or in another slot's git). So
is every folder of the Runner's worktrees but its own slot's, beside its clone and beside
the others (D90): the Runner lists, reads and deletes the worktrees there for Settings › Worktrees, outside
any sandbox, and a link a session put there could lead it to rewrite another repository's
configuration and delete a folder of the home. The Runner also trusts nothing there on
its word: it lists only whole repositories with no link in their path, checks again right before it
deletes one, and never lets git enter a submodule. What needs
the code host is a tool the Runner serves the session:
open, sync, push or remove a ticket's worktree, each taking a ticket of the session, never a command
or a path. The Runner pushes the branch from the clone with the member's git login, never forced.
The resolver's own `git push` fails: its repository has nowhere to push to. The repository's own
hooks do not run in a session; the checks the resolver runs stand in for them.

What a resolver's commands may write, beside its clone, for a session of slot 1 of `checkout`:

```mermaid
flowchart TB
    subgraph HOME["The member's home: not written, but for what is green"]
        CACHES["the tools' true caches, and the folders the member allowed"]
        subgraph OWN["checkout.tickets, its project's"]
            SLOTONE["slot-1, its own slot: writable,<br/>but each ticket's git configuration, hooks and the folder repositories are made in"]
            SLOTSOTHER["slot-2 and the other slots: denied"]
            OLD["the tickets of the layout before the slots, and their git data: denied"]
        end
        OTHER["the worktree folders of every other clone: denied"]
        CLONE["the clones it works from, and any .git: denied"]
        DATA["the data folder, the SSH keys, git's configuration: denied"]
    end
    classDef allowed fill:#e6f4ea,stroke:#1e8e3e,color:#000
    classDef denied fill:#fce8e6,stroke:#d93025,color:#000
    class SLOTONE,CACHES allowed
    class SLOTSOTHER,OLD,OTHER,CLONE,DATA denied
```

**Why the code host is out of reach** (D87): the keychain answers inside the sandbox, so git there
could find the member's login. The cost: dependencies kept on the code
host itself do not install in the sandbox, and the resolver reports that check as not run. With GitHub,
its packages registry (`npm.pkg.github.com`) is among the hosts denied, so a dependency kept there
does not install; its anonymous downloads (`codeload.github.com`, `*.githubusercontent.com`,
`ghcr.io`) stay open, so public installs work.

**Why rules on git's words are not enough**: git takes an option shortened, so `--no-veri` skips a
push hook, and a git held only by rules on its words could push to any branch its member's login may
write. **The planner's git** (log, show, search) runs in a sandbox that writes nothing and reaches no
host (D88); its rules stay as a deterrent, since a quoted word gets past them.

## A run's secrets live as long as the run

- **The run token.** Each session gets a random token, in the service's memory, revoked when it
  ends; its run keeps only a keyed fingerprint of it. It opens the workflow tools of its agent's
  role, bound to its run: a resolver changes only its own tickets. The agent sends it to its Runner,
  never to the service: the Runner passes each call on with its own token beside it, and the service
  takes a run token only from the Runner of the run's owner (D94). So a token read from a
  session's files, or printed by one of its commands, opens nothing on its own; and online, a
  confined session's commands cannot even reach the service's host. After a restart of the service,
  the Runner's hello brings back the tokens of the sessions still running, which it keeps in its
  journal on disk — each checked against its run's fingerprint, never taken on the Runner's word.
- **The session's files.** The harness's settings and its MCP configuration hold credentials in
  clear, so they live in a private folder and are removed when the session ends. A Runner killed hard
  cannot remove them, so every 5 minutes it removes those of any session it no longer holds — only
  while the service holds its connection, so a second Runner on the same folder never removes the
  files of the first one's sessions.
- **The job** the Runner receives carries its secrets in one named field, which neither side logs.
- **Process groups.** Every process the Runner starts runs in a group of its own. Stopping a session
  stops what it started too: a shell, a check, an MCP server.

## The Runner's own clones

For a member whose projects come from the code host, the Runner keeps its own clones beside the data
folder (D83). It clones and fetches over SSH with the machine's git login, so no
credential leaves the service. Its git is hardened: the address and branch a job names are checked
before git sees them (no option git would read, no command transport, no local path, no user or
password, nothing outside the clones folder), and git runs with no clone hooks, no file monitor, no
submodules and no maintenance. A clone stopped halfway is never taken for a clone, and the Runner
never deletes a clone or a worktree by itself.

## Human gates are safety too

The agents never decide what is worked on or what ships
([a-ticket-from-start-to-merge.md](a-ticket-from-start-to-merge.md)):

- **Start Workflow**: the resolvers take only the tickets the human starts.
- **Publish**: a plan's drafts stay in the service until the human publishes them.
- **Implement**: the end of a plan's revision; the resolvers write no code of a plan before it.
- **Opening the pull request**: a resolver pushes, then waits for the human to open it.
- **QA Done**, for each new head commit, and the merge, which stays the human's.

## Known gaps

What could be done to a person's machine through the Runner was reviewed before the code is public, and
closed (D176, D202, D203). These are the gaps left, each known and accepted or still to be decided:

- **Confined is not isolated.** The sandbox is a fence around a session's commands, not a machine of its
  own. They read whatever of the home is not in the list above — another project's code, a note with a
  password in it —, and a folder git ignores whole stays readable.
- **The keychain answers from inside the sandbox.** On macOS a command can read Claude Code's own login
  there, with no question asked. The command that does it is refused by its name, which another program
  gets around. The service's own keys are another matter: macOS asks the person first.
- **A package registry takes uploads too.** The network is closed but for the registries, and the proxy
  sees which host is reached, never what is sent: a session misled by what it reads, with an account's
  token in the same text, could publish there what it can read.
- **GitHub's tools for issues answer for pull requests too**, in every repository the token reaches. With
  the tickets there, only its instructions keep an agent from commenting on a pull request; it cannot
  touch the code that way.
- **On a public repository a session reads every comment of an issue.** With the tickets on GitHub or
  GitLab issues, a stranger's comment starts no session (D212), but an agent that reads the issue reads
  it too. On a pull request it reads only the comments of who may write in the repository.
- **One temporary folder is shared** by every session of the person (Claude Code's `/tmp/claude-<uid>`).
- **On Linux the fence is not tried yet**: Claude Code's sandbox there reads fewer of the rules, and the
  keychain answers any program of the person. No Linux version is released before that trial.
- **After a hard crash**, a session's files, with its credentials, stay in their private folder until the
  Runner sweeps them, within 5 minutes of its return.

The whole list, each with where the code stands, is the backlog of
[security](../documents/security.md#against-the-standards).

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| Listen on `127.0.0.1` and answer only the dashboard, the agents and the Runner | Binding keeps the network out, not a web page in the browser | CORS |
| A sign-in with an email and a password, a row behind an HttpOnly, SameSite=Strict cookie (D115) | One way in for any organization without its IT, used every day on one machine before it is online; a row can be ended at once | An identity provider first; a signed cookie with no table; `DevIdentity` kept in development; wrong passwords counted per address only |
| Credentials encrypted in the database, their key in the system's keychain on a person's machine (D184) | Secrets never leave the machine except to their own service; macOS's keychain asks the person before another program reads the key | Plain text; the keys in files only |
| No password on a person's machine (D185) | Whoever is the system's user reads the database anyway | An email and a password there as online |
| A confined session's network closed but for the registries and the member's destinations (D202) | An agent talked into sending code or a secret to a host of its choosing reaches none | The network open with a list of hosts refused; closed with no list, which stops every first install |
| HTTPS and the dashboard's files are a proxy's, in front of a service still on `127.0.0.1` (D93, D106) | The binding stays the first defence; one address for the dashboard and the service keeps the access policy whole, with no CORS | Node serving HTTPS on a public interface; the service serving the dashboard |
| The hashes of the tokens made with a key outside the data folder (D95) | A copy of the database alone is worthless, a short pairing code included | Plain hashes; rewriting or revoking what was hashed before (nothing was: each Runner pairs again) |
| Every `.env` but `.env.example` denied to a session (D113) | A `.env` holds a service's secrets, in whichever repository; in a checkout of Tillerly, its database's password and `TILLERLY_TOKEN_KEY` | The password in the data folder, which no session reads; a fixed password in the Compose file |
| Rate limits by address, each one a setting (D97) | Anyone who reaches the service can call the pairing, or guess tokens | Limiting only the routes without a token |
| The service only reads with its own tokens | The human decides what to reply on a pull request; the CI token reads builds and nothing else | The resolver replying with a code host token that can write |
| A policy in no harness's words, held or refused | Another harness reads none of Claude Code's rules; a session never runs with a capability its harness cannot hold | Claude Code's rules in the domain; running with a warning |
| Every MCP server not granted is denied | An agent reached a connector it was not meant to use | Loading none of the harness's servers; naming the server in the guide only |
| A member widens their own sessions in layers, past the code's fixed limits (D153, amending D6) | The sandbox held, but a member could neither see it nor change it, and an agent that needed a token could not get one; the Runner checks the limits again whatever the job says | The permissions the code's alone; a command as a prefix, which let the agent add a flag outside the sandbox |
| A sandbox for the resolver's commands | Each repository checks itself differently; the sandbox confines what no rule can list | A table of script names; a broad shell allow |
| A resolver's git in its sandbox; the push is the Runner's (D86) | The push hook could be skipped, and rules on git's words give way to a quoted word | Wider deny rules; a push check git can skip; converting the old worktrees |
| The code host denied to every sandboxed session (D87) | The keychain answers in the sandbox, so git there could push with the member's login | Hiding the credential files only; recording the gap |
| The planner's git in a sandbox that writes nothing (D88) | Its rules on words deter, they do not hold | Leaving its git outside a sandbox |
| A session never writes a folder of the Runner's worktrees but its own slot's (D90) | The Runner lists and deletes there outside any sandbox, and a link a session put there could lead it out | The Runner's own checks only; denying the whole home but the session's folders |
| The control plane sends a job, never a command (D6) | A compromised control plane cannot run a shell on a member's machine | Shell commands sent to the machine |

## Not built yet

- **A member's credentials only in their own jobs** (D32).
- **A second factor**, and a sign-in through a company's identity provider, come later behind the
  same identity port (D115); for the super admin, the short sign-in and the stricter count stand in
  for one meanwhile (D116).

## Further reading

- [security](../documents/security.md): the threat model, the access policy, where secrets are read
  and decrypted, and the backlog
- [prompts-and-permissions](../documents/prompts-and-permissions.md): the policies and how they become
  a harness's rules
- [policies](../documents/policies.md): a member's Policy, its fixed limits, the command secrets
- [connectors](../documents/connectors.md): credentials, their expiry and whose credential reads
- [runner](../documents/runner.md#pairing-d54-d75): pairing, the Runner's token, revocation; and
  [the Runner's tools](../documents/runner.md#the-runners-tools)
- [workspace](../documents/workspace.md#checkouts): the checkouts and the Runner's clones
- [tillerly.dev › Connectors](https://tillerly.dev/docs/connectors/): the credentials, for the person using the tool
- [CONTEXT.md › Decisions](../CONTEXT.md#decisions)
