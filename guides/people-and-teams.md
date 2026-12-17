# People, teams and who owns what

This guide follows a person through the tool: from the invitation that brings them into an
organization, through the work that becomes theirs, to the day an admin deactivates them. On the
way it shows who may change what, and why every piece of work has exactly one owner.

**This is the hosted service, which is planned and not offered yet.** Tillerly Desktop, installed on
a person's own machine, serves the one person who installed it: no organization, no team, no
invitation and no password (D183, D185). The code of what follows is built and tested, unless this
guide says otherwise; on that machine the pages do not show it and the service refuses it. What is
said below of a person's own projects, connectors, harness and Runner holds there too.

## The shape: an organization, its teams, its members

Three levels hold the people.

- An **organization** is a company using the service. Its data names it, each top-level row and
  the others through their parent, so a second company needs no migration of anyone's data (D1,
  D25).
- A **team** is a group of members, made by an organization admin. A member works only from a team
  (D51).
- A **member** is a person of the organization, in its teams or in none yet. A person is a member
  of one organization for now (D62).

Beside their organization, every person has a space of their own, named **Personal** on screen, where
they work alone and no team is asked (D174). **Work in**, in the menu at the head of the sidebar,
moves them from one to the other.

Below each member sits what is theirs: their projects, their connectors and credentials, their
harness, their Runner and their work.

```mermaid
flowchart TD
    O["Organization"] --> PAY["Team: Payments"]
    O --> PLAT["Team: Platform"]
    PAY --> ANA["Member: Ana"]
    PAY --> BEN["Member: Ben"]
    PLAT --> BEN
    ANA --> PROJ["Her projects"]
    ANA --> CRED["Her connectors and credentials"]
    ANA --> RUN["Her Runner, on her machine"]
    ANA --> WORK["Her work: plans, Builder tickets, sessions, human actions"]
    RUN --> RES["Her resolvers, up to the organization's limit"]
    PROJ --> REPOA["acme/payments"]
    PROJ --> REPOB["acme/ledger"]
```

A member can be in several teams, with a role in each: Settings › Teams shows them a row per team when the member is chosen. Teams decide who may run anything and who may move whose work
(Reassign, below); they own no work. Work belongs to members.

## The roles, and what each one can do

The admin configures people; each member configures their own work (D47).

| Role | What they do |
| --- | --- |
| **Organization admin** | Makes and renames teams, puts people in them, sets every role, invites anyone into the organization or a team, sets the organization's limit of resolvers and how long its logs are kept, deactivates a member |
| **Team admin** | Invites people into their team, as members of the organization, and manages that team's members |
| **Member** | Sets their own projects, connectors, harness and Runner; works from their teams; changes nothing that is someone else's |

The dashboard hides what a role cannot do, and the service refuses it anyway. Two protections sit
in the database itself, so no race can break them: an organization always keeps an admin (D38), and
a person is in one organization at a time (D62). Making an admin a member again asks first, even of
oneself: only another admin can give the role back.

A **super admin** runs the platform, above every organization (D35, D114, D116). They create an
organization, invite its first admin with a link, give anyone of it a password link, and read who is
in each organization — its people, its teams, its open invitations, never its work. They do it two
ways: signed in to the **control panel**, an application of its own (D178), or from a terminal
on the server itself with the platform's token. A super admin is a user of their own, never a member
of any organization: someone who also works in one has a second account, with another email. Super
admins are made only from the server, with the token, each given a password link to choose their
password ([tenancy › The control panel](../documents/tenancy.md#the-control-panel)).

## How an organization begins

Nothing a member sees creates an organization: the super admin does, from the control panel or the
platform's API, then hands the organization to its first admin.

```mermaid
sequenceDiagram
    actor S as Super admin
    participant P as The platform (control panel or API)
    actor A as First admin
    actor B as A colleague
    S->>P: create the organization "Acme"
    S->>P: invite ada@acme.example as admin
    P-->>S: the link of the invitation
    S-->>A: the link, by hand (no email is sent)
    A->>P: opens the link, chooses a name and a password, joins
    Note over A: admin of Acme
    A->>B: invites from Settings › Teams
```

The invitation the platform made shows *A super admin* as who invited, in the organization's
Invitations, where its admins can copy its link or revoke it. If the only admin leaves, the super
admin invites a new one, who then deactivates the old. The platform invites only people who are not
members yet, and never into a team: making the teams is the admin's work. Until the first admin
joins, nobody can sign in to the new organization: the platform's invitation is the only way in.

### The control panel

The **control panel** is an application of its own, under `/admin` at the dashboard's address, with
its own sign-in page (D178); a super admin who signs in on the dashboard's page is sent there. It has
no sidebar: its pages are in the header — **Organizations**, then **Prompt blocks** —, with their
name, which opens **Change password** and **Sign out**
([teams › The control panel](../documents/teams.md#the-control-panel)).

- **Organizations**: every organization with its admins, members, teams and open invitations
  counted, and when it was created; **New organization** asks only its name.
- **An organization**: its people, its teams and its open invitations — never its work (D35).
  **Invite** asks an email and a role, *admin* by default while the organization has no admin yet;
  the link is shown to copy and send. The invitations the platform made can be copied again and
  revoked; those an admin of the organization made are theirs to handle. Anyone still there, an admin
  or a member, has a **Password link**, for the day they forget theirs.
- **Prompt blocks**: the built-in blocks every member's Prompt Studio offers, the same for every
  organization, in their order — made, changed, moved up or down and deleted here, with no release.
  A block's text is copied into a prompt, never linked: a change reaches each member's Block Library
  at its next read, and the prompts that already contain the block keep their copy
  ([prompts-and-permissions › Prompt blocks](../documents/prompts-and-permissions.md#prompt-blocks)).

Who lands where is decided before any page is drawn:

```mermaid
flowchart TD
    A["Someone opens the dashboard"] --> Q{"Who is asking?"}
    Q -->|nobody signed in| S["The sign-in page, then back"]
    Q -->|a super admin| P["The control panel"]
    Q -->|a member| W["Their work in the organization (the teams, for a member of no team)"]
    Q -->|a person of no organization| N["Their own work, in Personal"]
```

A member who opens the panel's address is sent to their work, and the service refuses them anyway.

## Joining: invitations

Anyone can make an account of their own and work alone ([Signing in](#signing-in), below). An
organization is joined by an invitation only.

An admin invites a person by their email: into the organization with a role, and optionally into a
team with a role there (D37). A team admin invites into their own team (D42).

- The invitation is a link, open for 7 days. No email is sent: the inviter copies the link and sends
  it. Whoever may see the invitation can copy its link again at any time, so a lost link never means
  a new invitation (D43).
- One invitation is open per email and organization. It can be revoked.
- Opening the link writes nothing. The page first reads what the link offers — the organization,
  the role, the team and the email it was sent to — and the person joins only when they press
  **Join**. On the hosted service a browser only hands the link over, with **Open in Tillerly
  Desktop**: the same page opens in the application (D180).
- Someone whose email has no account yet chooses their name and a password on that page (D115): in
  one step they become a user, a member and signed in. Someone whose email already has an account
  signs in first, with that email, then presses **Join**. A link is joined once: two people pressing
  it at the same moment make one account, not two.
- Someone already in another organization is refused (D62). A second membership would never be
  seen: who is asking reads the first one.

Once they join, the person gets what every member starts with: their own copies of the built-in
connectors. Where their repositories are is theirs to say: no folder is given by default (D85).

**A member in no team runs nothing in the organization.** They see Settings › Teams there and nothing
else, and a triage schedule that fires for them waits. An admin can set up teams and invite people
before anyone is in
a team (D51).

## What each member sets for themselves

Most configuration is per member, because a machine, a plan and a login are personal.

- **Projects** (D48). A project is a repository of the code host, owned by one member. Two members
  may each have a project of the same repository, each with its own configuration. A repository on
  no code host is not a project.
- **The source of the projects** (D66, D67). All of a member's projects come from one place, never a
  mix: their repositories folder, or an import from their code host, read with their own credential.
  Imported projects start disabled. Changing the source keeps the projects and their configuration.
- **Connectors and credentials** (D30, D49). Each member holds their own; nobody holds a credential
  for others. When the service reads a tracker, a code host or a CI provider for some work, it uses
  the credential of the member that work is for (D31): an expired token stops only its owner's work.
- **Harness and models** (D44). A run uses its owner's harness, login and model.
- **The Runner** (D54, D175). One per person, on one machine at a time, taking only their jobs: those
  of the organization and those of their own space. See [the-runner.md](the-runner.md).
- **Tickets worked at once** (D58). How many resolvers run on their Runner, on Settings › Harness, up
  to the organization's limit, which an organization admin sets on Settings › Organization settings
  (D72).
- **Triage schedules** (D39). Each member turns the automatic triage of their own projects on or off,
  and chooses how far back it reads.

The limit of resolvers is the one place where an admin's choice reaches into members' settings.
Lowering it brings every member above it down at once, and is never refused: the tickets of the
resolvers turned off wait until they are raised again, and a session already running finishes
(D72). A member lowering their own number is refused while a resolver it would turn off has a session
of theirs queued or running.

## Every row has an owner

The **owner** is the member a row is for: whose Runner runs a session, who claimed a ticket, created
a plan, started a Builder ticket, or holds a connector, a credential or a human action. Every such
row names its owner and its organization.

- A **Builder ticket**'s owner is who started it, or whose plan put it in the Builder (D80). Its
  sessions run on their Runner, and its human actions are theirs.
- A ticket of the tracker is held by one member at a time in the organization (D61). Each member has
  their own project for a shared repository, so without this two members' resolvers could take the
  same ticket. **Start Workflow** refuses a ticket a colleague holds open.
- A closed ticket that another member's session claims again becomes theirs: it is new work.

## Only the owner changes their work

A member's work is changed by its owner only, organization admins included (D68). That covers a plan
(its drafts, messages, publishing, implementation, deletion), a resolver's ticket, a Builder ticket's
Steps and its cancel, a session's stop, a past triage's removal, and ticking a human action.

Colleagues read it. The Builder, Plans and Triage show the whole organization's work, and every view
of it names its owner (D69); the dashboard hides the actions that would change a colleague's work.
**Work**, the home page, shows only the viewer's own tickets and human actions, and so do the alerts
(D70).

Why so strict: a colleague's message to a planner, or a click on Publish, ran on the owner's harness
and credentials. The rule has no admin exception because moving work is a separate, deliberate act:
Reassign.

Three writes reach a colleague's work, each by decision (D68):

1. **Start** of a ticket ticks the triage's "groom it, then start it" item for that ticket, whoever's
   triage filed it: the work it asked for has started.
2. **Lowering the organization's limit** of resolvers, above.
3. **Reassign**, below.

## Reassign: moving work to someone else

A member goes on holiday, or a ticket needs another person's knowledge. **Reassign** moves a plan,
and everything open of it, to another member (D59).

What moves, in one transaction:

- the plan, with its repositories;
- its Builder tickets not yet merged or cancelled, with their resolvers' tickets — branch and pull
  request kept;
- its open human actions;
- its queued sessions.

A Builder ticket moves only with its plan. A started ticket has a plan of its own; a ticket that
came from a plan of Plans moves with that whole plan, so one plan never has two owners.

**Who may ask**: the owner, an admin of a team the owner is in, or an organization admin.
**To whom**: a member of a team the work goes through — any of the owner's teams when an
organization admin asks, else a team both the owner and the asker are in — never a deactivated one.

Three refusals protect the work:

- **Never while one of its sessions runs**: until it ends, Reassign is refused, and the dialog
  says why.
- **Never to a member who lacks a project of each repository** the work is on. Every row moves
  from the old owner's project to the new owner's project of the same repository. The dialog names
  the repositories to add.
- **Never a ticket started on an existing branch** its owner chose (D136): the new owner's machine
  would push, with their login, a branch they did not choose. They cancel the ticket and start it
  again, choosing the branch themselves.

After the move, the new owner's Runner makes each ticket's worktree again from its pushed branch
(D86), and their planner replays the plan's conversation from its messages. What the old owner never
pushed stays on their machine; the dialog warns of it. What was done — merged tickets, ended
sessions, ticked items — stays with the old owner as their history. The Builder ticket's timeline says "Reassigned
to" the new owner.

## Seeing what the members are doing

Everyone in the organization sees, on Settings › Teams, what each member is doing (D147): whether
their Runner is online and when it was last seen, how many projects they have enabled, how many
Builder tickets they have active, and what their sessions cost in the last 7 days. It is their work,
never their secrets: their projects, credentials and Runner stay their own. The service reads it for
the whole organization at once, every 15 seconds while the page is open.

## Deactivation: when someone leaves

A member is never deleted. An organization admin **deactivates** them (D74); nobody deactivates
themselves.

Deactivation is offered only once nothing live is theirs: no active Builder ticket, no plan being
implemented, no session queued or running, no open ticket of their resolvers, no item waiting for
them. The dialog lists what remains, with links, so the admin can reassign it or the member can
finish it. Then, in one transaction:

- they are signed out everywhere at once, and a password link they had stops working;
- their triage schedules are turned off;
- they leave every team;
- their credentials are deleted.

Their account and their own space stay theirs, so their Runner is not revoked: it is the person's, and
the organization's work just stops reaching it (D175).

Their projects, connectors, settings and history stay, with their name. They stay in the list of
Settings › Teams, last, marked *Deactivated*. An invitation of their email brings the same person back, with
their history. There is no separate Reactivate.

Why "once nothing live is theirs" and not "once nothing is theirs": their past runs, triages and
closed tickets are theirs forever, so the second would never come, while live work left behind would
have no one to run it. Handing their work over automatically was rejected: the admin reassigns it, or
the member finishes it, before the dialog lets them go.

```mermaid
sequenceDiagram
    actor P as Person invited
    participant W as Join page
    participant API as The service
    P->>W: opens the link an admin sent
    W->>API: what does this link offer?
    API-->>W: Acme, member, team Payments, maria@acme.example, has an account or not
    alt no account for that email
        P->>W: a name and a password (12 characters or more), Join
        W->>API: join with the name and the password
        API-->>W: user, member and sign-in made at once
        Note over P: a member of Acme, signed in
    else an account already
        P->>W: Sign in to join
        Note over P: signs in with their email and password, back on the Join page
        P->>W: Join
        API-->>W: member of Acme
    end
```

## Signing in

On the hosted service everyone signs in with their email and their password (D115), and in
development too. The sign-in is carried by a cookie the browser keeps and never shows to the page; in
Tillerly Desktop, by a token the application keeps and the page never sees (D175). On a person's own
machine nobody types anything: the application signs in the one person there is, who has no password,
and the menu offers neither **Change password** nor **Sign out** (D185). How a sign-in is checked is in
[tenancy › Signing in](../documents/tenancy.md#signing-in).

- **Making an account.** **Create one**, on the sign-in page, asks a name, an email and a password, then
  the code of 6 digits sent to that email: it works for 15 minutes and 5 tries. The code right, the
  person has an account, their own space and a sign-in, and belongs to no organization (D174). The page
  answers the same whether the email has an account or not: only the email says it.
- **How long it lasts.** In a browser a sign-in ends after 7 days unused, and 30 days at most, whatever
  its use; in Tillerly Desktop, after 30 days unused and 90 at most. Then the dashboard opens the
  sign-in page, and brings the person back to the page they were on.
  **Sign out**, in their menu at the head of the sidebar, ends it at once. A super
  admin's lasts 30 minutes unused and 8 hours at most: it opens every organization's registry.
- **Changing one's password.** The same menu has **Change password**: the current one, then the new
  one. Every other sign-in of the person ends; the browser they changed it from stays signed in.
- **Wrong passwords are counted**, per address and per email: past the limit, every sign-in of that
  address or that email is refused for a while, the right password too. An unknown email and a wrong
  password get the same answer, in the same time, so the page never tells which emails have an
  account. A super admin's email is held stricter: 5 wrong passwords in 30 minutes.
- **A forgotten password** is set again with a code sent by email, or from a password link (below).
- **In development**, the development seed's person signs in like everyone, with the
  password of `TILLERLY_DEV_PASSWORD` in `apps/api/.env`. Another person is tried as online: invite them,
  and open the link in a private window.

## Password links: a forgotten password

**Forgot your password?**, on the sign-in page, sends a code of 6 digits to the person's email, with the
same 15 minutes and 5 tries; with it they choose a new password, and every other sign-in of theirs ends
(D174). It is for everyone but a super admin, who gets no code, and the page never says whether an
account uses the email.

The other way needs no email: whoever is above the person gives them a **password link** (D115). An
organization admin makes one for any other member of the organization,
an admin too, from the member's detail on Settings › Teams; a super admin makes one for
anyone of an organization still there, an admin or a member, from the control panel; the platform's token makes one for a super admin. Their own password an
admin changes from their menu, giving the current one.

- **Shown once.** The service keeps only a fingerprint of the link, so it shows it when it is made
  and never again: copy it and send it then. A new link replaces the person's open one.
- **Once, within 24 hours.** The link asks the new password only; setting it signs the person in and
  ends every other sign-in of theirs. A used, replaced or expired link says so, and asks for a new
  one.
- **Making it changes nothing yet**: until the link is used, the old password still works.

```mermaid
sequenceDiagram
    actor A as Organization admin
    participant D as Dashboard
    participant S as The service
    actor P as Member who forgot their password
    A->>D: Settings › Teams, the member chosen, Password link
    D->>S: make a link for this member
    S-->>D: the link, shown once (only its fingerprint is kept)
    A-->>P: the link, by hand (no email is sent)
    P->>D: opens /password#…
    D->>S: whose link is this?
    S-->>D: their email, or "expired or already used"
    P->>D: a new password, Set password
    D->>S: set it
    S->>S: the link deleted, the password set, every sign-in of theirs ended
    S-->>D: a new sign-in for this browser
    Note over P: signed in, on the dashboard
```

What keeps everyone else out of a person's own machine, where there is no password, is that the service
answers only on `127.0.0.1`, and only its own dashboard, agents and Runner; a development machine is
kept the same way
([safety-and-secrets.md](safety-and-secrets.md)).

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| Admins configure people, members configure their own work (D47) | A member connects their own code host and manages their projects independently | The admin configuring each project, assigned to a team (D3, D4, D14, D26) |
| A project is one member's (D48) | A member connects their own code host and manages their projects independently | A project of the organization, imported once and assigned to one team at a time (D4, D14) |
| Connectors and credentials are each member's (D30, D49), read for the member the work is for (D31) | The agents act as the person (D11), and an expired token stops only its owner | A read-only code host credential of the organization (D22) |
| Owner-only changes, admins included (D68) | A colleague's action ran on the owner's harness and credentials | An admin stopping or changing anyone's work |
| Every view names its owner (D69) | One rule on every screen | A "mine" flag on every view; disabling instead of hiding |
| Work shows the viewer's own (D70) | The cards say *your* | The organization's work on Work, each row naming its owner |
| A member of a team sees the organization's work; a member of no team runs nothing (D50, D51) | People are the admin's, work is the member's; one organization works in the open | Every read filtered by team |
| One organization per person, for now (D62) | A second membership would never be seen | Accepting a membership the dashboard never shows |
| Reassign moves a plan and all its open work at once, never while a session runs (D59) | The work of a member who is away must go on | Reassigning a running session; a planned Builder ticket alone (two owners for one plan) |
| Deactivate, never delete, and only once nothing is live (D74) | History stays attributed; live work is never orphaned | Deleting the member and handing their history to someone; deactivating with automatic reassignment |
| Each member's resolvers, up to an admin's limit (D58, D72) | One member's resolvers never queue behind another's; the admin never waits on each member | Moving a lowered resolver's tickets onto resolver 1 (the Takeover); refusing the admin while a member is above the limit |

## Not built yet

- **The server.** The service is public on a European VPS once the server is set up (D110). Until then
  nobody can register on it or be invited.
- **An organization registered by a person.** For now only a super admin makes one (D174).
- **More than one organization per person** waits for later (D62).
- **An organization's bot** acting instead of the person is for later (D11, Phase 2).

## Further reading

- [tenancy](../documents/tenancy.md): the organizations, members, teams, invitations, the owner of
  every row, and deactivation in detail
- [registrations](../documents/registrations.md): an account made alone, and a forgotten password, with a
  code by email
- [teams](../documents/teams.md): Settings › Teams, `/join`, and what a member of no team reaches
- [reassign](../documents/reassign.md): what moves, who may ask, and the dialog
- [actors](../documents/actors.md): the tickets worked at once and the organization's limit
- [workspace](../documents/workspace.md#where-a-members-projects-come-from): a member's projects
- [CONTEXT.md › Planned: the online service](../CONTEXT.md#planned-the-online-service): its
  terms and its decisions
