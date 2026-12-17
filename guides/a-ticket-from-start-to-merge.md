# A ticket, from Start to merge

This guide follows one ticket of a member's projects through the **Builder**: from the list it is
picked in, through its Start, the plan, the code, the pull request, the build and QA, to its merge.
It also covers what happens around an open pull request, where most of a ticket's life is spent:
review comments, questions, red builds.

The story is that of the installed Tillerly Desktop: one person, the **member**, on their own
machine. Where it speaks of an organization, a colleague or a Reassign, it describes the hosted
service for teams, which is planned and not offered yet.

## What the Builder is

The Builder is a fixed flow of seven **Steps** — plan, publish, resolve, pull request, CI, QA,
merge; on screen the first is **Plan & revision** and the last **Merged** — and the pages that
follow it. A ticket put in it is a **Builder ticket**: the tracker
ticket, its plan, and the state of each Step. The member puts tickets in; they never draw or
change the flow.

The Builder's tickets are listed in the sidebar while the member is in the Builder, under
**Needs you**, **Working** and **Waiting on others**, and **Builder** opens on the first that needs
them. A ticket's page shows its seven Steps as a rail — a box per Step, drawn joined by arrows on
demand (**Show the flow**) —, what the session of the Step chosen did, condensed from its log, the
checks of its last commit, and at its foot, in a black card, what it waits for from the member,
with its button ([builder](../documents/builder.md#the-page-of-a-builder-ticket--builderid), D138,
D141).

The Builder runs no agent of its own. The planner, the publisher, the resolvers and the pull request
follow-up each already do one Step; the Builder coordinates them and adds only what nobody did:
following the build, QA, and one view of the journey. It is also the only way to hand a ticket to
the resolvers: they never search the tracker for work.

## Where the tickets come from

**Start Workflow** (`/builder/start`, at the foot of the Builder's list) lists **the tickets of your projects** — not the epics, nor those already in the Builder —, read live from the ticket
tracker (Jira, GitHub Issues or GitLab Issues) by the service itself, with the member's own
credential for each tracker site (D31), one search per site. Each enabled project is read with its **ticket filter**:
the tracker's project key, narrowed to a label when the project has one. A listed ticket can start
in any enabled project of its site and project key, those whose filter reads it first; when there
are several, Start asks which (D132). The label decides what is listed, not where it starts: a team
that puts its label on all its projects is offered all of them, and a project whose filter reads no
ticket — a label mistyped — is named above the list instead of disappearing from Start. One project
never takes the others' tickets with it (D134): a project whose Tickets name no project, or one its
tracker could not read — a GitHub repository the token does not see —, is named above the list, and
the other projects of its site are still listed; on GitHub and GitLab, a project whose Tickets were
left with no project named reads its own repository's issues.

- Each site gives its 1,000 most recently updated tickets. A site that cannot be read is named with
  why, and the other sites' tickets are still listed.
- The list shows every ticket not done yet, whoever it is assigned to, those that can start first, 25 at a
  time. A search by key or summary is above it; the filters are in the sidebar — the **code host**,
  when there is more than one, a checkbox per **repository** with how many tickets it reads, the **sprint** (All, the active and
  the next ones, Backlog). They live in the page's address, so a reload or a link keeps them, and
  so does the ticket chosen (`/builder/start/<key>`).

Reading the tracker from the service, rather than through an agent, makes the list instant and
free: an agent would be slow, cost money, and only search while it ran.

## The Start of a ticket

A ticket chosen in the list shows its Start beside it (in a sheet on a narrow window): its
key, a link to the tracker, its type and sprint, its summary; **Starts in**, the repository (a
choice only when several projects can take it); **Branch** (below); **With a plan** (the default:
the planner reviews the ticket with the member first) or **Without a plan** (a resolver starts at
once, for a small fix that is already clear); three lines of what happens next, the last saying how
many of the member's resolver slots are free now; then **Start Workflow**. The page stays on the
list, nothing chosen: a toast says the ticket is in the Builder, with **Open** to its page, and
the ticket leaves the list. A ticket that cannot start is listed after the others, dimmed, and its
detail says why — of a plan, with a link to it; a resolver has it; in progress on the tracker.
A bug the triage filed is started the same way from its item on Work, or from its triage on the Triage
page, in a popover, **Start…**.

**On a branch that already exists** (D136). Start also asks the **Branch**: by default **New
branch** `fix/PAY-123` or `feat/PAY-123`, or one of the repository's branches, found by its name,
each with its open pull request named beside it ("PR #3 open"). Chosen, the resolver continues the
work already on that branch instead of starting over, and the ticket's pull request is the one
already open from it, whoever opened it and whenever: its review comments are read like any other.
The service refuses the repository's base branch, a branch another open pull request goes to, and a
branch another open ticket is already on. A ticket already in the Builder takes an existing branch
by **Cancel**, then Start again on it: the cancel keeps its branch and its pull request.

**What refuses a start.** The page does not offer, and the service refuses, a ticket that is
already in the Builder; an epic; a ticket of a plan of the Plans page, which starts from its plan
([Planning](planning.md)); one no enabled project can take, its Tickets being on another site or
naming another project of the tracker (D132); and, in an organization, one held open by another
member's resolver (D61, D68). The page alone also leaves out a done one, and holds back one in
progress on the tracker under somebody else's name: somebody is already on it. One in
progress under the member's own account can start: their resolvers move tickets to In Progress under that account.

A start reads the ticket once and makes a faithful copy — summary, description, priority, points —
which becomes **T1** of a plan of its own, marked as already published.

## The Steps, in order

```mermaid
sequenceDiagram
    actor Dev as Member
    participant S as Service
    participant P as Planner
    participant R as Resolver
    participant H as Code host
    participant CI as CI provider
    Dev->>S: Start with a plan
    S->>P: first turn, review T1
    P-->>Dev: questions with recommendations
    Dev->>S: answers, then Implement
    S->>R: implementation session on T1
    R->>H: pushes its branch, through the Runner
    R-->>Dev: human action, open the PR
    Dev->>H: opens the pull request
    S->>H: pull request sync sees it open
    S->>CI: build sync reads the head commit
    Dev->>S: QA done
    Dev->>H: merges the pull request
    S-->>Dev: Builder ticket done
```

**1. Plan.** The plan is created with T1 as its one ticket, and the planner's first turn is queued:
"review this ticket, grill me on what is unclear, change T1 only where it improves it". The Step
runs while the planner works and **needs you** once it answered. The conversation is that of any
plan ([Planning](planning.md)), but the plan holds only T1: ADRs and domain terms are welcome, other
tickets are not. The member ends the revision with **Implement** when T1 did not change (publish
is skipped), or with **Publish** when it did (the Builder requests the implementation itself once
the publish succeeded).

**2. Publish.** Runs only when T1 changed: the **publisher** writes its title, description,
priority and points, where the tracker has them, to the tracker. An imported ticket keeps the summary its author gave it, unless
the revision changed the title. Pressing Implement on a changed T1 starts the resolver on what the
tracker still shows, and leaves this Step pending.

**3. Resolve.** A **resolver** session is queued on the member's least busy resolver **slot** — one
of the resolvers on their **Runner**, as many as the tickets they work at once. While the member has
pressed **Pause**, no session starts: each stays queued until **Resume** (D204). The session
**claims** the ticket, so no other resolver takes it; assigns it on the tracker to the member's
account and moves it to In Progress (on GitHub and GitLab, being assigned is what says so); has its **Runner** open a **worktree** (an isolated checkout
of the ticket, in a repository of its own) on `feat/PAY-123` for a story or task, `fix/PAY-123` for
a bug, from the base branch — or on the existing branch chosen at Start, from that branch, reading
its commits first and continuing them; implements the description; finds the repository's own checks and runs
them in a sandbox, its git included; commits, has the Runner push its branch, never forced
(D86), comments on the ticket which checks passed and which did not run, and moves it to In
Review (on GitHub and GitLab, its pull request says so). It ends with the ticket `pushed` and a **human action** — an item on the Work page — "open
the PR", with its link; on a branch whose pull request is already open, no item: its comment says
"Pushed to PR #N", and the service follows that pull request. Started without a plan, a ticket comes here at once.

**4. Pull request.** The resolver cannot open the pull request: the code host credential (Bitbucket,
GitHub or GitLab; each project names its own code host, D129, D162) only reads the code and its pull
requests. The member opens it; until then the Step **needs you**, and it **waits** while
the pull request is open, until the merge, as CI and QA move beside it. The **pull request watch**,
every 2 minutes, reads the member's open pull requests; its **pull request sync** sees it open, marks the ticket `pr_open`, ticks the human action, and follows its
**head commit**, its last commit.

**5. CI.** The **build sync** reads, every minute, the builds of each open pull request's head
commit from the CI provider (Buildkite, GitHub Actions or GitLab CI/CD), keeping those of the
ticket's repository. The newest build of each pipeline counts, and they fold into one state: any failed or cancelled is failed, any running is
running, all passed is passed; a green rebuild clears the red one. No setting per repository.

**6. QA.** Once the build is green, QA needs the member. **QA done** is informational — there is
no "QA failed" — and holds for that head commit: a new commit makes QA wait again.

**7. Merge.** Somebody merges the pull request on the code host. The pull request sync sees it and
the Builder ticket is **done**; a merge before QA done still closes it. The service writes nothing to
the tracker: moving a Jira ticket to Done is the team's, while GitHub and GitLab close the issue
themselves on a merge into the default branch, by the line the resolver ended its last commit with.

```mermaid
stateDiagram-v2
    direction LR
    state "Pull request" as PR
    [*] --> Plan: Start with a plan
    [*] --> Resolve: Start without a plan
    Plan --> Publish: T1 changed, Publish
    Plan --> Resolve: Implement, publish skipped
    Publish --> Resolve: published
    Resolve --> PR: branch pushed
    PR --> Resolve: review, answer or Fix the build
    PR --> CI: pull request opened
    CI --> CI: new head commit
    CI --> QA: build green
    QA --> Merge: pull request merged
    PR --> Merge: merged before QA done
    PR --> Declined: pull request declined
    Merge --> [*]
    Declined --> [*]
```

Each Step is pending, running, waiting (on a reviewer, a build not started), needs you, done,
skipped, failed, or closed (the pull request was declined), and counts its **attempts**: a review
sends the ticket back to resolve, a new commit back to CI and QA. The sidebar puts the tickets with a
Step that needs the member or failed under **Needs you**, on top; the page of each has the button of
what it waits for.

The Runner never deletes a worktree on its own. A resolver has it removed when one of its sessions is
the first to find the pull request merged or declined; when the pull request watch saw it first, or
the worktree is of an older layout, it stays, listed on Settings › Worktrees with what it still
holds, and its owner deletes it there (D84).

## Why only two gates

The member moves the flow at two places only: **Implement** (the end of the revision, or
**Publish** when T1 changed) and **QA done**. Everywhere else a fact already says a Step is done —
a session ended, a pull request opened, a build passed, a merge — and waiting for a click would add
nothing. The two gates are the decisions only a human can take: "this design is right" and "this
works". Opening the pull request is the member's too, not as a gate but because the resolver
cannot write on the code host. A failed Step stops, offers the action that already exists for it,
and never restarts by itself.

## How the Builder learns what happened

No part of the service calls the Builder to move a Step. The runs, Planning and the syncs each write
a **domain event** ("a run started", "the ticket's status changed", "the build changed") in the same
database transaction as the fact, into an **outbox**. The Builder listens and moves its own Steps.
Events not handled yet are delivered again at start and every minute, and handling one twice changes
nothing: a restart loses nothing, and the events double as the Builder ticket's timeline.

## Around the open pull request

**Review comments.** The **review listener**, the watch's second step on the same read, reads the
new comments of each open pull request every 2 minutes. A comment by someone other than the member queues a **review session** on the resolver
that holds the ticket (a fix of the build, which reads the comments too, while the build is red): it
evaluates every new comment, fixes what it can prove and may change, pushes to the same branch, and
hands the rest to the member — one human action per pull request with a reply ready to paste, one
per comment that needs a decision. It cannot reply on the pull request. The member's own
comments start nothing by themselves (a reply to a reviewer would cost a session); **Read the
comments** starts a review session that reads them (D81).

**On a public repository not everyone is heard** (D212). There anyone may comment, so only the comments
of who may write in the repository start a session, on the pull request and, when the ticket is an
issue of GitHub or GitLab, on that issue too: on GitHub who has write access — and, on a pull request,
the applications installed there —; on GitLab its developers and above; on Bitbucket the members of its
workspace. Of a pull request the session reads only those comments; of an issue it reads every one. A
stranger's pull request from a fork is never taken for a ticket's, whatever the name of its branch. In a
private repository, where only who was invited comments, everyone is heard.

Which comments are new is the code host's to say: the listener keeps a **cursor** of the newest
comment handled, one the code host's adapter writes and orders (a comment's time and id, on
Bitbucket, GitHub and GitLab alike; on GitHub only the time orders its three kinds of comments
together), and the resolver keeps its own, the last comment it evaluated. The comments after the
newer of the two are new ([the review listener](../documents/pull-request-follow-up.md#review-listener)).

```mermaid
sequenceDiagram
    actor Rev as Reviewer
    participant H as Code host
    participant L as Review listener
    participant R as Resolver
    actor Dev as Member
    Rev->>H: comments on the pull request
    loop every 2 minutes
        L->>H: the comments after the newest handled
        H-->>L: new comments, each with its cursor
        L->>L: keeps the newest cursor
    end
    L->>R: a review session, when one is not the member's
    R->>H: reads the comments after its last seen
    R->>R: fixes what it can prove, pushes the same branch
    R-->>Dev: one human action with a reply ready to paste
    Dev->>H: replies to the reviewer
```

**Questions the resolver asks** (D159). When a description leaves a question open, a decision is
not its to take, or a check keeps failing, the resolver does not push and writes nothing on the
ticket's tracker: it asks the member one to three questions, each with the answer it recommends
and why, and what it tried, then ends. The ticket waits for them (`needs_human`), and its item on
**Work** shows the questions with the recommendation picked, the other answers and **Another answer**, for the member's own words; **Answer
and resume** keeps the answers and queues a **resumption** at once, which reads them and goes on, or
asks again. Until then a new comment on the ticket's pull request, if it has one,
starts nothing; merged or declined, the ticket is closed all the same and its questions are done (D210). A resolver's session that failed — its harness did not
start, a timeout, a job its Runner refused — is an item of Work too, with **Resume** and, when a page
of Settings fixes it, the button that opens it (**Fix it on Settings › Harness**, **This machine** or
**Connectors**); one the member cancelled, or that its Runner's stop interrupted, is not. The session's
page ends with **Why it stopped**. A session refused a folder of the machine also offers **Allow this
folder** there: once every one is allowed, the ticket it stopped starts again by itself (D206). The member does not have to be watching the dashboard to learn
it: their [Tillerly Desktop](../documents/desktop.md#notifications-d158) shows a notification, "ACME-143
needs you" with the first question, whose click opens the item on Work (D158) — as it does for a
build that failed and a pull request opened on their tickets. The **answer listener** reads the ticket's comments on the tracker
only while its pull request is open, so a decision written there reaches the resolver (D82): the
time decides, not the author, because the resolvers comment with the member's own account.

```mermaid
sequenceDiagram
    autonumber
    participant R as Resolver session
    participant S as Tillerly
    participant D as Member (Work)
    alt a question, a decision, red checks
        R->>S: ask_questions: what it tried, 1 to 3 questions
        S->>S: the ticket waits (needs_human); its item holds the questions
    else its session failed
        S->>S: an item saying why, and where it is fixed
    end
    S-->>D: Needs you on Work, and a notification of their Tillerly Desktop (D158)
    alt questions
        D->>S: Answer and resume (the recommendation picked, or another answer)
        S->>R: a resumption that reads the answers
    else a failure
        D->>D: Fix it, on Settings
        D->>S: Resume
    end
```

**A red build.** CI turns red and offers **Fix the build**: a session that reads the failed builds and
their logs — through the reading tools of GitHub's or GitLab's own server and no other tool of it, or,
for Buildkite, through Tillerly itself (D163) — and pushes a fix, or asks the member when the failure is not the
change's. It never starts by itself on a red build. **Resume** is one button, named by what it
starts: **Fix the build** (a red build, even on a ticket waiting for a human), **Resume** (any
other ticket waiting for a human, or left in progress) or **Read the comments** (any other open
pull request), offered by the ticket's ask card, or at the foot of its page while nothing asks.

**One follow-up per ticket.** At most one **follow-up session** waits per ticket, held by the
database (D60). Comments or an answer that arrive while one is queued join it: it reads everything
new when it starts. Resume is refused while one is queued or running. It runs on the resolver
that holds the ticket, one session at a time: the reviews of two tickets of resolver 1 run one
after the other, even while resolver 2 is free (D58).

## Cancel, decline, merge

- **Merge** closes the Builder ticket as done; for a ticket of a plan it also unblocks the plan's
  next tickets ([Planning](planning.md)).
- **Decline** on the code host — a pull request closed unmerged, whatever the code host calls it
  (declined, superseded, closed) — closes it as declined, its Pull request and Merge Steps closed.
- **Cancel**, by the ticket's owner, at any Step until the merge. The pull request is read first,
  whatever the ticket waits for, and a code host that does not answer refuses the cancel rather than cancel a merge it could not see
  (D63). Then its sessions stop, its plan is deleted, and its resolvers' ticket becomes `cancelled`.
  Branch, pull request and tracker status are left as they are. The ticket can start again, from its
  first Step: a branch it had pushed is continued, not started over, while the code host still has
  it. A declined one is cancelled first. A ticket of a plan of Plans is withdrawn from its plan
  rather than deleted, and **Start again** on the plan puts it back (D80).
- **Reassign**, in an organization: a Builder ticket moves to a colleague only with its plan, with its queued sessions,
  its resolvers' ticket (branch and pull request kept) and its human actions, never while a session
  runs (D59): see [People and teams](people-and-teams.md).

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| A fixed flow, stored as data | Its Steps are the member's work, from plan to merge | Configurable templates; a free editor of flows |
| The Builder coordinates and runs no agent | Planner, publisher, resolver and syncs already do each Step | A workflow engine of its own |
| The Builder is the only way to the resolvers | The human decides what the agents work on | Resolvers searching the sprint; picking from a list beside the Builder |
| Every ticket by default, narrowed in the sidebar by code host, repository and sprint | The user chose these filters over a default of the member's own tickets: where the code lives and when it is due are how a ticket is found | Mine and the active sprint by default; an assignee filter of every account |
| Two human gates, Implement and QA done | Elsewhere a fact already says done | Every Step confirmed; QA as an automatic Step |
| Steps moved by events through an outbox | No context calls the Builder; nothing lost on a restart | Polling every context; each context calling the Builder |
| The member opens the pull request and replies to reviewers | The code host credential stays read-only; the human decides what to reply | The resolver replying with a token that can write |
| A stopped session asks on Work, never on the tracker (D159) | What stops a member's session is theirs to answer, in one place; the tracker's followers read no back-and-forth with an agent | A comment on the ticket answered there; a free-text reply; a conversation per ticket |
| On a public repository only who may write in it is heard (D212) | Anyone may comment there: a stranger could spend the member's plan and put words before their agent | Everyone heard; the same check in private repositories |
| An answer on an open pull request's ticket is told by its time | The resolvers comment with the member's account | Telling comments apart by author |
| Fix the build is Resume, by hand | One entry point; the box stays red until a green commit | A fix started by itself on every red build |
| Cancel leaves code host and tracker alone (D63) | The member decides what to close; a merge is never cancelled | Closing the PR or moving the ticket back; cancelling when the code host fails |

## Not built yet

- **A release Step** after merge, done when the merge commit's build passed its release gate.
  Today the flow ends at the merge.
- Recorded, not planned yet: a review listener that waits for a quiet moment, human actions that
  inform told apart from those that ask, a notification when a Step waits for its owner (Tillerly
  Desktop tells a human action, a build failed and a pull request opened, D158; none goes to Slack). An agent
  opening the pull request and posting replies was left for later.

## Further reading

- [builder](../documents/builder.md): the page, the flow, how each fact moves each Step
- [delivery](../documents/delivery.md): the resolvers' tickets, statuses, claims, human actions
- [pull-request-follow-up](../documents/pull-request-follow-up.md): the syncs, the listeners, Resume
- [domain-events](../documents/domain-events.md): the outbox
- [tillerly.dev › The Builder](https://tillerly.dev/docs/builder/): how to use it; [The agents](the-agents.md),
  [One session, under the hood](a-session-under-the-hood.md)
- [CONTEXT.md › Builder](../CONTEXT.md#builder), [› Delivery](../CONTEXT.md#delivery),
  [› Policies](../CONTEXT.md#policies), [› Decisions](../CONTEXT.md#decisions)
