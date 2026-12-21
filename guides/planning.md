# A plan, from a brief to its implementation

This guide follows a **plan**: a change designed by a member with the **planner** agent, across
one or more repositories, from the first message on Plans to tickets on the tracker,
pages in the documentation, and resolvers implementing them in order. It ends with how the plan of
a Builder ticket differs.

The **member** is the person who installed Tillerly Desktop, on their own machine. Where the guide
speaks of a colleague or a Reassign, it describes the hosted service for teams, which is planned and
not offered yet.

## Two ways a plan starts

- **From a brief, on Plans (`/plans/new`).** The member gives a title, picks the repositories involved,
  optionally an epic, and writes the **brief**: what they want to build, in any language (the drafts
  are always in English). Not every change starts as a ticket: a design across repositories is
  drafted first, then published.
- **From the Builder**, with the Start of a ticket on Start Workflow. That plan revises one existing ticket; see
  [the end of this guide](#how-a-builder-tickets-plan-differs).

Only enabled repositories can be picked: a ticket of a disabled one could not be implemented.
When the repositories keep their documentation in different places, the member also says which
one receives the plan's decision records and domain terms; otherwise the first with documentation
does.

**Start planning** saves the plan with the brief as its first message, and queues the planner's
first **turn**.

## A turn of the planner

A turn is one planner **session** — one run of the agent — on the plan owner's **Runner**, their
own machine. It works in a folder of the plan and can read the plan's repositories, never modify
them. It reads only from the ticket tracker (Jira, GitHub or GitLab) and the documentation (Confluence today):
before its first question it reads each repository's decision records and domain model, and
searches the tracker for tickets already on the subject. Whatever it produces is a **draft**, saved
in the service through the tools of its role, never written to the tracker or the documentation.

A turn reads every message not answered yet and writes one answer. The member can write while
the planner works: the message waits, and the next turn starts by itself when this one ends.

```mermaid
flowchart LR
    B["Brief"] --> T["Turn: planner reads and asks"]
    T --> A["Member answers"]
    A --> T
    T --> D["Drafts"]
    D --> P["Publish"]
    P -->|"some items failed"| PP["Partly published"]
    PP -->|"Publish again"| P
    P --> OK["Published"]
    OK -->|"a draft edited"| D
    OK --> I["Implement"]
    I --> R["Resolvers, in blocking order"]
    R --> M["Merged"]
```

## The grilling

The planner works by **grilling**: it interviews the member about every branch of the design
until both understand it the same way. It reads the code and the documentation to answer what they
can answer, checks the member's words against the domain model, and pushes on fuzzy terms with
concrete scenarios.

It asks through a tool, not in its text: **1 to 3 questions** a turn, each with its **recommended
answer** and why, and up to three other answers to offer. It asks several only when they are
independent; when one answer could change another, it asks the first alone. The dashboard shows them
last in the conversation, one at a time with the way to the others, the recommendation
already picked: accepting the
planner's advice is one click. The member keeps it, picks another answer, or writes their own,
adds a comment if they like, and sends them **together, in one message**.

- The answered questions are the plan's **decisions**: the planner reads them with the plan at every
  turn.
- A turn that asks new questions withdraws those still open; an answer to a withdrawn question is
  refused, with the whole message, so nothing is half answered.
- While the planner answers, the cards can be read but not answered: they may change.

**Why batch the questions.** Every turn resumes a longer conversation, so each turn costs more than
the one before. With one question per turn, the tenth turn of one plan cost €3.92 against €1.17 for
the first, €24.69 in all. Asking up to three independent questions at once, answered in one message,
cuts the number of turns. Keeping the questions as data, rather than text in the reply, lets the
dashboard show them as cards answered in a click, and keeps the answers as decisions.

## One conversation, resumed

All the turns of a plan resume one **harness** conversation (the agent's command-line tool, Claude
Code today): the planner remembers the whole grilling without the service sending it again. The
alternative, a new session per message with the full transcript, would pay to re-read everything at
each turn.

When the harness cannot resume it — the conversation was lost on the machine — the next turn starts a
new one and replays the plan's messages. In an organization, the same happens when the plan is
reassigned to a colleague: the conversation lived on the old owner's machine, so the new owner's planner replays it
(D59).

**Repositories change as the design grows** (D79). The member adds or removes repositories on the
plan; the planner adds one the member asks for or agrees to, and never removes one. Each change
is written into the conversation as a notice. A session's folders are fixed when it starts, so a
repository added during a turn is read from the next one, which starts by itself.

## The drafts

The planner saves drafts as decisions crystallise; the member can edit, add or delete any of them
on the plan's page. Drafts stay in the service until the member publishes: everything is reviewed
before it reaches the tracker or the documentation.

**Ticket drafts.** Each has a repository, a type (story, task or bug), story points on the Fibonacci
scale, a priority, the service it impacts, a title and a description complete enough for an agent
to implement without asking anyone.

- **One ticket, one repository.** A ticket is one deployable unit in one repository; a change that
  spans two repositories is two tickets, the second blocked by the first. Each resolver session works
  in one repository.
- **T<N> is the order of work**, and the **blocking chain**: a ticket can only be blocked by tickets
  before it, which also rules out cycles. Moving a ticket so that it would break the chain is
  refused, and the positions stay 1 to n with no gap.

```mermaid
flowchart LR
    first["T1 payments: expose the refund status"] -->|blocks| second["The second, checkout-web: show the refund status"]
    first -->|blocks| third["The third, notifications: email the refund status"]
    second -->|blocks| fourth["The fourth, checkout-web: hide refunds already settled"]
```

Here T1 starts first. Once it is merged, the second and the third start together, each on the
owner's least busy resolver (two resolvers work them at once, one works them in turn); the fourth
waits for the second.

**Decision records and domain terms.** An ADR (architecture decision record) draft is offered
sparingly: only for a decision that is hard to reverse, surprising without its context, and the
result of a real trade-off. A **domain term** is a word of the domain model the plan settled.

**The epic** is optional: no epic (the default), a new one created at publish, or one of the open
epics of the repositories' trackers, found by words of its title. It cannot
change once a ticket is published.

## Publishing

**Publish**, at the foot of the drafts beside the conversation, names what it writes ("Publish 2
tickets, 1 ADR and 1 term") and asks first. It waits while a question of the planner is open, and is
refused while the planner is answering.
When an ADR or a term has no page to go to in the documentation — no repository of the plan has a
Documentation, or it names no index of decision records or no domain model page —, the question says
so and offers **Publish without them**: the tickets are published, and those drafts wait until their
page exists, for a later Publish (D135). While the plan publishes, no draft can
change. Then the **publisher** agent, in a session of its own, works through the plan item
by item:

1. checks the chosen epic exists — one that does not stops the publishing —, or creates the new one;
2. creates each unpublished ticket on its repository's tracker, in T<N> order, with the label of planned
   tickets and the label of the repository's ticket filter, and records its key at once;
3. updates each **changed** ticket: its summary, its description and, where the tracker has them, its
   priority and points;
4. adds a "blocks" link for every blocker, never twice;
5. creates each ADR as a numbered page under the documentation's index of decision records, and adds
   the terms to the domain model page.

A failure on any other item is recorded on that draft and the publisher goes on. When it ends, the plan is
**Published** if every draft has its key or page — the ones left out for want of a page aside —, or
**Partly published** otherwise; **Publish
again** retries only what is left, since what has a key or a page is never created twice.

**A published ticket stays editable.** Editing it, or moving it to another T<N>, marks it
**changed** and puts the plan back to draft; **Publish changes** updates it on the tracker. It keeps
its repository and its type. A published ADR or term cannot change in the plan: it is changed in the
documentation.

**Nothing is ever deleted on the tracker.** A published ticket cannot leave the plan. When a
published ticket loses a blocker, the publisher does not remove the link: the member gets a human
action, on the Work page, asking them to remove it.

## Implement

**Implement** asks the resolvers to implement the published tickets. From then on, every 30 seconds,
the service starts each ticket that is **ready**: implementation requested, no session run for it
yet, and **every blocker merged**. It runs on the plan owner's resolver with the fewest active runs.
Each published ticket also enters the Builder as a **planned** Builder ticket, its plan and publish
Steps already done, and is followed there to its merge (D80, [A ticket, from Start to
merge](a-ticket-from-start-to-merge.md)).

Each ticket on the plan's page shows its **implementation state**: draft, published (not requested),
waiting for its blockers, ready, queued, implementing, not started (a session ended without taking it),
then the resolver ticket's own status — in progress, pushed, pull request open, needs you, merged,
declined, cancelled.

- A merge unblocks the next tickets even when no resolver runs: the service follows the pull
  requests itself (decided: "The service follows pull requests itself").
- A blocker merged outside the service, done by hand on the tracker, or declined, keeps its
  dependents waiting. **Start now** starts one ticket whatever its blockers.
- A session that ends without taking its ticket is not retried by itself: **Start again** does it.
- A ticket a resolver already holds is not started on another one: it goes on with **Resume**, on the
  resolver that has it (D207).

## How a Builder ticket's plan differs

A Start with a plan creates a plan around one existing ticket:

- It holds **T1** only: the tracker ticket copied once, already published, in the one repository
  it was started in — one of its site and project key, D132. The planner may draft ADRs and
  terms, but no other ticket.
- Its brief is fixed: review T1, grill the member on what is unclear, change T1 only where the
  revision improves it.
- T1 keeps the summary its author wrote; the publisher rewrites it only if the revision changed the
  title.
- The revision ends with **Implement** when T1 did not change, and the publisher does not run; or
  with **Publish** when it did, after which the Builder requests the implementation itself.
- **Start without a plan** creates the same plan, holding the ticket only: no brief, no planner
  to write to, nothing to publish or start from it (D228). The resolver starts at once.
- The plan cannot be deleted from the Plans page: it goes only when its Builder ticket is cancelled
  (D64).

## Why it works this way

| Choice | Why | What was rejected |
| --- | --- | --- |
| Drafts stay in the service until the member publishes | Everything is reviewed and edited before it reaches the tracker and the documentation | Writing to the documentation during the grilling |
| 1 to 3 questions per turn, answered in one message | Each turn costs more than the last: €1.17 the first, €3.92 the tenth, €24.69 in all | One question per turn; questions in the reply, parsed by the dashboard |
| One harness conversation, resumed | The planner remembers the grilling without replaying it | A new session per message with the full transcript |
| Repositories change during the conversation (D79) | A design finds what it touches as it goes | Only the human adds them; the repositories restated in every prompt, with no notice |
| One ticket, one repository | One deployable unit; one repository per resolver session; cross-repository work is a chain | Tickets spanning repositories |
| A dedicated publisher agent | Publishing writes the tracker and the documentation: other prompt, other permissions | Publishing through the triage agent |
| A published ticket stays editable | The plan stays the source of the design | Published drafts changed only on the tracker |
| Implementation starts from the plan | The service knows each ticket's repository and blockers | Resolvers picking planned tickets from the sprint |
| A plan's tickets in the Builder (D80) | Every ticket followed to its merge in one place | A section of the Builder with no Steps |
| The epic optional, chosen from a list | The epic is the team's choice; the list works for any tracker | The epic required; a key typed by hand |

## Not built yet

Nothing planned changes this flow itself. Around it:

- **Other trackers** than the three built — Jira, GitHub's issues and GitLab's — are adapters behind
  the same port. What an epic is on each is that adapter's to say: an issue with sub-issues
  on GitHub, the group's own epic on GitLab, where only Premium and Ultimate have epics — on Free a
  plan publishes its tickets with none.

## Further reading

- [plans](../documents/plans.md): the plan, the conversation, the questions, the drafts and their rules
- [plan-publishing-and-implementation](../documents/plan-publishing-and-implementation.md): the
  publisher item by item, the implementation states
- [actors](../documents/actors.md) and [prompts-and-permissions](../documents/prompts-and-permissions.md):
  what the planner and the publisher may do
- [The agents](the-agents.md), [People and teams](people-and-teams.md) (Reassign)
- [tillerly.dev › Plans](https://tillerly.dev/docs/plans/): how to use them
- [CONTEXT.md › Planning](../CONTEXT.md#planning), [› Plan aggregate](../CONTEXT.md#plan),
  [› Policies](../CONTEXT.md#policies), [› Decisions](../CONTEXT.md#decisions)
