# Plan publishing and implementation

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/plan-publishing-and-implementation.md](generated/plan-publishing-and-implementation.md) (D190).

[Publish](../CONTEXT.md#planning) is the **Publisher** actor creating the drafts of a plan on the ticket trackers of its repositories and in the Documentation of the one repository it publishes on ([plans](plans.md#where-a-plan-publishes-its-adrs-and-terms)), and updating the changed tickets ([decision](../CONTEXT.md#decisions): "A dedicated publisher actor"). [Implement](../CONTEXT.md#planning) is asking the resolvers to implement the published tickets; each one starts when its blockers are merged ([Implementation readiness](../CONTEXT.md#policies)). Both belong to the **Planning** context, in `apps/api/src/plans/`; both ask the Agent Runtime for sessions and never run anything themselves. A planned ticket, once a resolver claims it, is a Delivery ticket: Planning reads its status (through `TicketsService`) and never writes it ([context map](../CONTEXT.md#bounded-contexts)).

The plan, its drafts and what can be edited are in [plans](plans.md).

Two families of `plans/`, each with its service, its repository and its contract: `publishing/` and `implementation/`. Both read the plan through `PlansService` (owned, held) and write their own columns of `plans` and `plan_tickets` through their repository.

```mermaid
flowchart LR
  subgraph publishing["plans/publishing/"]
    PlanPublishingService --> PlanPublishingRepository
    PlanPublishingService --> PublishRulesUtils
    PlanPublishingService --> TicketSummaryUtils
    PlanPublishingService --> DocumentationUtils
  end
  subgraph implementation["plans/implementation/"]
    PlanImplementationService --> PlanImplementationRepository
    PlanImplementationService --> PlanTicketViewsService
    PlanTicketViewsService --> ImplementationStateUtils
  end
  PlanTicketViewsService --> TicketSummaryUtils
  PlanPublishingService --> PlansService(["PlansService"])
  PlanPublishingService --> PlanDraftRepository(["drafts/ PlanDraftRepository"])
  PlanPublishingService --> PlanConversationRepository(["PlanConversationRepository"])
  PlanImplementationService --> PlansService
  PlanRunListener(["PlanRunListener"]) --> PlanPublishingService
  PlanQueriesService(["PlanQueriesService"]) --> PlanImplementationRepository
```

Each ticket's view is built by `PlanTicketViewsService` with `PlanMapper.toTicketView`, of the facts `ImplementationStateUtils` and `TicketSummaryUtils.ofTicket` give, its pull request's page from its project's code host (`CodeHostsService.pullRequestUrlOf`). `ImplementationState` and `ImplementationSnapshot` stay in `plans.types.ts` and `plans.interface.ts`: the ticket's view, which the dashboard imports, is the plans module's.

Read, not owned: [`plans.controller.ts`](../apps/api/src/plans/plans.controller.ts) (the three routes), [`plan-run-listener.service.ts`](../apps/api/src/plans/plan-run-listener.service.ts) (calls `finish`, writes the outcome message), [`plans.service.ts`](../apps/api/src/plans/plans.service.ts) (`getOwnedOrThrow`, `whyNotHeld`), [`plan-queries.service.ts`](../apps/api/src/plans/plan-queries.service.ts) (the planned tickets the Builder reads), [`plan-drafts.service.ts`](../apps/api/src/plans/drafts/plan-drafts.service.ts) (the human action for removed links), [`builder.service.ts`](../apps/api/src/builder/builder.service.ts) (`CancelRelease`: `withdraw` before a planned Builder ticket's delete, `restore` on its refusal, one `at`), [`plan.repository.ts`](../apps/api/src/plans/plan.repository.ts) (`finish` reads the plan, null once gone) and [`plan-draft.repository.ts`](../apps/api/src/plans/drafts/plan-draft.repository.ts) (the records of the drafts), [`plan-conversation.repository.ts`](../apps/api/src/plans/plan-conversation.repository.ts) (the epic's failure, a message), [`plans.errors.ts`](../apps/api/src/plans/plans.errors.ts), [`TicketCard.tsx`](../apps/web/src/features/plans/components/TicketCard.tsx) and [`TicketLinks.tsx`](../apps/web/src/features/plans/components/TicketLinks.tsx) (where the card shows them), [`queries.ts`](../apps/web/src/features/plans/queries.ts) (the three writes), [`labels.ts`](../apps/web/src/features/plans/labels.ts) (`IMPLEMENTATION_STATE`), [`run-queue.service.ts`](../apps/api/src/runs/queue/run-queue.service.ts) (`enqueuePublish`, `enqueueImplementation`), [`run-planner.service.ts`](../apps/api/src/runs/planning/run-planner.service.ts) (`publisherTarget`, the resolver's ticket sources), [`project-target-rules.utils.ts`](../apps/api/src/runs/planning/utils/project-target-rules.utils.ts), [`ticket-selection.utils.ts`](../apps/api/src/runs/planning/utils/ticket-selection.utils.ts), [`new-ticket-fields.utils.ts`](../apps/api/src/runs/utils/new-ticket-fields.utils.ts) (`labelsOf`), [`publisher.tools.ts`](../apps/api/src/mcp/tools/publisher.tools.ts) (the publisher tools), [`publisher/`](../apps/api/prompts/publisher/).

## The page

On `/plans/:id` ([`PlanPage.tsx`](../apps/web/src/features/plans/PlanPage.tsx), co-owned with [plans](plans.md#the-pages)). What Publish and Implement offer is decided in [`publishing.ts`](../apps/web/src/features/plans/publishing.ts), what a planned ticket offers and shows in [`implementation.ts`](../apps/web/src/features/plans/implementation.ts); the words are in the `plans` namespace ([`en/plans.ts`](../apps/web/src/lib/i18n/en/plans.ts)), a claimed ticket's in Delivery's. The API decides: the page only disables what it would refuse, and a refusal is shown by `ErrorNotice` under the button that failed, in the API's message.

The three actions below are the plan's owner's only: a colleague's plan shows none of them ([plans](plans.md#plansid--planpage)).

- **Publish** ([`PublishButton`](../apps/web/src/features/plans/components/PublishButton.tsx)) — a `ConfirmButton` at the foot of the detail pane ([`PlanFoot`](../apps/web/src/features/plans/components/PlanFoot.tsx), `footActionOf`: Publish while something is left to publish or nothing is published, else Implement). Its word (`publishLabelOf`): "Publish again" when the plan is `publish_failed`; "Publish changes" when every draft is published and some tickets are changed; otherwise what it writes, counted by kind, "Publish 2 tickets, 1 ADR and 1 term" (the drafts left out not counted), or "Publish" for nothing. Under it, why it waits, the first rule that does not hold (`publishWaitOf`, `PUBLISH_RULES`), so that it never greys out in silence: "A plan publishes once it has a ticket: ask the planner for one.", "Answer the planner’s questions to publish.", "Everything is published: change a ticket to publish it again.", "A session of this plan is queued or running: Publish waits for it to end." (a planner turn waiting for its machine included), "Publishing: the publisher writes your tracker and your docs."; else "Nothing reaches your tracker or your docs before you publish." (`publishNoteOf`), and for a partly published plan how many drafts were not published (`failedCountOf`). The question (`publishTitleOf`) names what the publisher writes, each count with its plural: "Publish 1 draft?", "Publish 3 drafts and 2 changed tickets?", "Publish 1 changed ticket?", or "Publish the plan?" when it counts nothing. Then "The publisher creates the tickets on the tracker of each repository and the ADRs and terms in its documentation, and updates the changed tickets." / **Publish**. **When the documentation has no page for some drafts** (`PlanSummaryView.documentationLeftOut`, the API's count of the ADRs and terms not published yet that the repository it publishes on has no page for — none of its repositories has a Documentation, or it names no ADRs' index or no domain model page; D135), the question warns instead: "… `<n>` ADR(s) and domain term(s) will not be published: the documentation has no page for them. Choose one on Settings › Projects, then publish again." / **Publish without them** (`publishDescriptionOf`, `publishConfirmLabelOf`), and Publish sends `{ withoutDocumentation: true }` (`publishBodyOf`). The counts leave those drafts out (`unpublishedCountOf` subtracts `leftOutCountOf`), so a plan whose only drafts left have no page offers nothing to publish. It is enabled (`canPublish`) when the plan has a ticket draft, no question of the planner open, something to publish (an unpublished draft of any kind — a ticket without key, an ADR without page, a term not on the domain page, but those left out — or a changed ticket), no active run (planner or publisher), and is not `publishing`. It spins while the request runs and while the plan is `publishing`. Under it: `PLAN_ALREADY_PUBLISHING`, `NOTHING_TO_PUBLISH`, `PLANNER_STILL_ANSWERING` (below).
- **Implement** ([`ImplementButton`](../apps/web/src/features/plans/components/ImplementButton.tsx)) — a `BusyButton` in Publish's place once every draft is published, no confirmation, enabled once a ticket has a Jira key (`isImplementable`). Its word becomes "Start ready tickets" once implementation was requested (`implementLabelOf`). Its tooltip (`implementHintOf`): "Publish the plan first", "Start the resolvers: each ticket starts when its blockers are merged", or, once requested, "Implementation is on: each ticket starts when its blockers are merged". Under it: `PLAN_NOT_PUBLISHED`, `RESOLVERS_NEED_ENABLED_PROJECT`.
- **On each ticket card** ([plans](plans.md#the-pages)): beside `T<N>` ([`TicketPublication`](../apps/web/src/features/plans/components/TicketPublication.tsx)), the ticket's key linked on the tracker of its repository's project (`useTicketUrlOf` of the workspace barrel, [workspace](workspace.md); text until the projects are read), the implementation badge, and "Changed · publish again" (warn) for a published ticket edited since (`isChangedTicket`); a ticket with no key shows a "Draft" badge instead. "Not published: <error>" ([`PublishError`](../apps/web/src/features/plans/components/PublishError.tsx)) under each draft, ticket, ADR or term, the publisher failed. The **implementation session** link (the ticket's newest run) and **PR #n** (the PR of its Delivery ticket, linked to the `pullRequestUrl` the API answers: the page of the pull request on its project's own code host, `CodeHostsService.pullRequestUrlOf({ codeHost, repo, id })`, null for a code host no plug-in brings) ([`TicketLinks`](../apps/web/src/features/plans/components/TicketLinks.tsx)). **Start now** ([`StartTicketButton`](../apps/web/src/features/plans/components/StartTicketButton.tsx), `START_ACTION` and `ticketStartOf`) for a ticket with a key in `not_requested`, `waiting` or `ready`, **Start again** in `failed` and in `cancelled` (its Builder ticket was cancelled, D80); nothing in a session or once claimed. It does not ask; the toast says "<KEY> queued on a resolver"; each card owns its write, so only its button spins and its refusal (`TICKET_NOT_PUBLISHED`, `PROJECT_OF_TICKET_DISABLED`) is said under it.
- The publisher's outcome arrives in the conversation as a "Dashboard" message with its **session** link.

**The implementation badge** ([`ImplementationBadge`](../apps/web/src/features/plans/components/ImplementationBadge.tsx), `implementationBadgeOf`, `IMPLEMENTATION_STATE` in [`labels.ts`](../apps/web/src/features/plans/labels.ts)): `draft` "Draft" (neutral); `not_requested` "Published" (ok, as a published plan); `waiting` "Waiting for <keys>" (needs-you; the blockers' keys, or T<N>, comma-separated); `ready` "Ready" (waiting); `queued` "Queued" (waiting); `running` "Implementing" (accent, spinning); `failed` "Not started" (err). Then Delivery's [ticket statuses](../CONTEXT.md#delivery), with its words and tones (`TICKET_STATUS` of the tickets barrel, [delivery](delivery.md): each status written by `ticketStatusLabel`, its word a `tickets:` key, the badge reading `['plans', 'tickets']`): "In progress", "Pushed · open the PR", "PR open", "Needs you", "Merged" (ok), "Declined", "Cancelled" (its Builder ticket was cancelled: a planned ticket's, whose plan keeps it, D80; **Start again** is offered). The form of a published ticket says the resolver read the description when it started once the state is `queued` or later (`RESOLVER_STARTED`, read by `publishedNoteOf` of [plans](plans.md#the-pages)).

| Write | Request | Effects (what is read again, D197) |
| --- | --- | --- |
| `usePublishPlan` | `POST /plans/:id/publish` | `PLAN_WRITE`: `plan` and `session` — `planKeys.all`, `builderKeys.projectTicketViews`, `runKeys.all`, `actorKeys.all`, `overviewKeys.all`: a session is queued; a published ticket becomes "of a plan" on the Builder's list |
| `useImplementPlan` | `POST /plans/:id/implement` | the same |
| `useImplementTicket` (of the tickets feature, [delivery](delivery.md): a session's page starts a planned ticket again too, D206) | `POST /plans/:id/tickets/:ticketId/implement` | the same |

While a publisher or planner run is active the plan is read every 1.5 s (`WATCHED_MS` of `lib/query/cadences.ts`, [`queries.ts`](../apps/web/src/features/plans/queries.ts)): the keys, the badges and the outcome follow the publisher.

## The API

The three routes are in [`plans.controller.ts`](../apps/api/src/plans/plans.controller.ts); only Publish has a body. Each refusal is a domain error answered `{ code, message }` ([http-edge](http-edge.md)), given here as status, code and message.

| Route | What it does | Body | Answers | Refusals |
| --- | --- | --- | --- | --- |
| `POST /api/plans/:id/publish` | Sets the plan `publishing` and queues a publisher session (`PlanPublishingService.start`) | `publishPlanBodySchema`: `withoutDocumentation` (boolean, default `false`): the human agreed to leave out the ADRs and terms the documentation has no page for (D135) | 204 | `404 PLAN_NOT_FOUND` "Plan <id> not found"; `403 PLAN_NOT_YOURS` (only its owner publishes it); `400 PLAN_ALREADY_PUBLISHING` "The plan is already being published" (the plan read is `publishing`, or the conditional write finds it `publishing`, or — after the status was written — a publisher run of its owner is already queued or running); `400 NOTHING_TO_PUBLISH` "The plan has no ticket to publish"; `400 DOCUMENTATION_PAGE_NOT_SET` (below, never with `withoutDocumentation`); `400 PLANNER_STILL_ANSWERING` "The planner is still answering: publish once it is done"; and, the conditional write matching nothing as it lands, as a fresh read says it ([plans](plans.md#what-can-be-edited-when)): `404 PLAN_NOT_FOUND`, `403 PLAN_NOT_YOURS` (reassigned meanwhile), `PLAN_ALREADY_PUBLISHING`, else `409 PLAN_CHANGED_MEANWHILE` |
| `POST /api/plans/:id/implement` | Records that implementation is requested, then starts every ready ticket (`PlanImplementationService.request`) | — | 204 | `404 PLAN_NOT_FOUND`; `403 PLAN_NOT_YOURS` (its owner only); `400 PLAN_NOT_PUBLISHED` "Publish the plan before implementing it" (no ticket has a key); `400 RESOLVERS_NEED_ENABLED_PROJECT` "Enable <repos> on the Projects page first: the resolvers work only on enabled projects" (any published ticket in a disabled project); and, the held write matching nothing as it lands, as a fresh read says it (`PLAN_NOT_FOUND`, `PLAN_NOT_YOURS`, else `409 PLAN_CHANGED_MEANWHILE`) |
| `POST /api/plans/:id/tickets/:ticketId/implement` | Starts one published ticket now, whatever its blockers and whether implementation was requested (`PlanImplementationService.startTicket`) | — | 204 | `403 PLAN_NOT_YOURS` (its owner only); `404 PLAN_NOT_FOUND`; `404 PLAN_TICKET_NOT_FOUND` "Ticket <id> not found in this plan"; `400 TICKET_NOT_PUBLISHED` "Publish the ticket before implementing it"; `400 PROJECT_OF_TICKET_DISABLED` "Enable <repo> on the Projects page first"; `403 TICKET_HELD_BY_ANOTHER` "<KEY> belongs to resolver 2" while a resolver holds it open (D207); and, its withdrawal's clearing (held) matching nothing as it lands, as a fresh read says it (`PLAN_NOT_FOUND`, `PLAN_NOT_YOURS`, else `409 PLAN_CHANGED_MEANWHILE`) |

`PLAN_ALREADY_PUBLISHING` is declared in `runs/runs.errors.ts` (the queue raises it too) and `RESOLVERS_NEED_ENABLED_PROJECT` in `projects/projects.errors.ts`; the others are in `plans/plans.errors.ts`. Each is given to `assertFound` or `assertAffected` as a function, `() => new X()`, built only when it is thrown (D122). Strictly, a held write that matches nothing with the plan its owner's and `publishing` is refused `400 PLAN_BEING_PUBLISHED` for Implement and a ticket's Start (`PlansService.whyNotHeld`'s default), though neither write checks the status.

**MCP tools of the publisher** (`mcp/tools/publisher.tools.ts`, registered in [workflow-mcp](workflow-mcp.md), bound to the plan of the run that holds the token). A refusal is a tool error with the message as text and the code in `_meta.code`:

| Tool | Calls | Arguments | Refusals |
| --- | --- | --- | --- |
| `get_plan_for_publish` | `PlanPublishingService.payload` | — | `PLAN_NOT_FOUND` "Plan <id> not found" |
| `record_published` | `recordPublished` | `recordPublishedShape`: `item`: `epic` \| `ticket` \| `adr` \| `domain_term`; `id`?, `key`?, `url`?, `pageId`? | `PUBLISH_ITEM_INCOMPLETE` "An epic needs its key" · "A <item> needs the id of its draft" · "A ticket needs its Jira key" · "An ADR needs its page URL"; `PUBLISHED_DRAFT_NOT_FOUND` "No <item> draft <id> in this plan" |
| `record_publish_error` | `recordError` | `recordPublishErrorShape`: `item`; `id`?; `message`: 1–2000 | `PUBLISHED_DRAFT_NOT_FOUND` "No <item> draft <id> in this plan" |

**Background loop**: `PlanImplementationService.tick`, `@Interval('plan-implementation', PLAN_IMPLEMENTATION_MS)` (30 s, `plans.constants.ts`) — see *Implementation*.

**Event**: `PlanRunListener` handles the publisher's `RunFinished` from the outbox ([domain-events](domain-events.md); [plans](plans.md) owns the listener).

## Publishing

### Starting

`PlanPublishingService.start` reads the plan (`PlansService.getOrThrow`), the repository it publishes on (`DocumentationUtils.publishesIn`, Planning's own rule in `plans/utils/`, [plans](plans.md#where-a-plan-publishes-its-adrs-and-terms)) and whether a planner turn is queued or running (`RunQueriesService.hasActivePlannerTurn`), and asks one rule table, `PublishRulesUtils.startRefusal` ([`publish-rules.utils.ts`](../apps/api/src/plans/publishing/utils/publish-rules.utils.ts)), whose first rule that does not hold is the refusal:

| # | Rule | Refusal |
| --- | --- | --- |
| 1 | the plan is not `publishing` | `400 PLAN_ALREADY_PUBLISHING` |
| 2 | it has a ticket draft | `400 NOTHING_TO_PUBLISH` |
| 3 | without `withoutDocumentation`, with an ADR or a domain term not published yet, one of its repositories has a Documentation | `400 DOCUMENTATION_PAGE_NOT_SET` "None of the repositories of the plan has a Documentation: choose one on Settings › Projects" |
| 4 | without `withoutDocumentation`, with an ADR not published yet, the repository it publishes on names its ADRs' index | `400 DOCUMENTATION_PAGE_NOT_SET` "Choose the ADRs' index of `<repo>` on Settings › Projects" |
| 5 | without `withoutDocumentation`, with a domain term not published yet, that repository names its domain model page | `400 DOCUMENTATION_PAGE_NOT_SET` "Choose the domain model page of `<repo>` on Settings › Projects" |
| 6 | no planner turn is answering | `400 PLANNER_STILL_ANSWERING` |

A plan of tickets only is never refused for its documentation, and neither is a Publish the human agreed to without it (`withoutDocumentation`, D135): the ADRs and terms the documentation has no page for are then left out — out of the payload, out of `finish`'s pending rule — and stay drafts, published by a later Publish once the repository it publishes on has their page. Then `start` writes `publishing` with a conditional write, `PlanPublishingRepository.startPublishing(owner, { planId, documentationProjectId })` (`updateMany` on `editablePlanWhere`: the plan still its owner's and not `publishing`), so two clicks cannot both pass, and a Publish its old owner sends as a Reassign moves the plan writes nothing; a count of 0 is refused as a fresh read says it (`assertAffectedOr` → `PlansService.whyNotHeld(…, new PlanAlreadyPublishing())`: `PLAN_ALREADY_PUBLISHING` for a plan publishing, else gone, another member's, or `PLAN_CHANGED_MEANWHILE`). The same write **stores the repository `publishesIn` resolved** as the plan's `documentation_project_id`: always, since `publishesIn` is null only when no repository is chosen and none has a Documentation, where the column already holds null. The Plan tab then shows that repository as chosen; then `RunQueueService.enqueuePublish` ([runs](runs.md)), for the plan's owner as it was read, which refuses when a publisher run of the plan is already active for that member (`RunQueueRepository.hasActiveForPlan(owner, planId, actorId)`) and otherwise creates one (slot 1, trigger `manual`); one queued as a Reassign moved the plan is dropped by the run planner, and its end finishes the publishing ([plans](plans.md#what-can-be-edited-when)). When it refuses, `PlanPublishingRepository.stopPublishing` gives the plan back the status it had (a conditional write on `publishing`) before the refusal is answered: nothing is left publishing a plan no run publishes. Publisher sessions are keyed by plan in the dispatcher, like the planner's. The session's prompt is the publisher's Default prompt (`apps/api/prompts/publisher/`, its core and its instructions) with `planTitle` and the guides `ticketsGuide` and `documentationGuide` ([prompts-and-permissions](prompts-and-permissions.md)); its connectors are the Tickets of the plan's repositories and, as its only documentation, the Documentation connection of the repository **stored** on the plan (`documentationProjectId`, one of its repositories, read by the run planner with no rule of its own; the other repositories' Documentation is left out, and with none stored, or a stored one with no Documentation, it has no documentation connection); it runs in `<plansDir>/<planId>` with no repository (`RunPlannerService.publisherTarget` names the plan, the Runner's checkout finds its folder, [workspace](workspace.md#checkouts)).

While the plan is `publishing`, `PlanDraftsService.editable` refuses every draft change, and every draft write holds it in its `where` (`editablePlanWhere`, [plans](plans.md#what-can-be-edited-when)).

### What the publisher receives

`payload` computes everything so that the publisher only copies (`PublishPayload`, `plans.interface.ts`). Each ticket's values come from its project's Tickets connector (`found.project.connectors.tickets`: its project key and its label, [workspace](workspace.md#connectors-by-role)): nothing falls back to a team or Scope value, and the service reads no project beyond the plan record.

| Part | Field | Computed as |
| --- | --- | --- |
| `plan.epic` | `key` | `plan.epicKey` |
| | `createNew` | no key and `createEpic` |
| | `ticketProjectKey` | the first ticket's `ticketProjectKey`, else `''` |
| | `siteUrl` | the first ticket's `siteUrl`, else `null` |
| | `labels` | none |
| `documentation` | `projectName`, `adrLocation`, `domainLocation` | the repository the plan publishes on (`publishesIn`) and the two pages of its Documentation, each `null` for none (`DocumentationUtils.pagesOf`); the story points field and the epic as parent are the guide's (`prompts/guides/jira.md`) |
| `tickets[]` (T<N> order) | `published`, `changed` | `ticketKey` set; `ticketKey` and `changedAt` set |
| | `ticketProjectKey` | the project key of the project's Tickets, `''` when it has none; the publisher creates the ticket in "the project given as its `ticketProjectKey`" (`publisher.md`) |
| | `siteUrl` | `TicketTrackersService.siteUrlOf` of the project's Tickets, its connector's URL: the site the publisher creates it on |
| | `issueType` | `TicketSummaryUtils.issueTypeOf`: `Story`, `Task`, `Bug` |
| | `summary` | `TicketSummaryUtils.summaryOf({ origin, repoName, codeHostRepo, impactedService, position, title })` = `<short name of the repository> \| <impacted service> \| T<N> - <title>`, trimmed (`RepositoryNameUtils.shortNameOf` with the project's `codeHostRepo`, [workspace](workspace.md)); an imported ticket keeps its title |
| | `labels` | `labelsOf` (trimmed, unique, non-empty) of: `PLANNED_LABEL` (`ai-planned`, the code's), the label of the project's Tickets filter (so that the ticket lands in it) |
| | `components` | `[]`: a project names no component; kept in the payload for the publisher's prompt |
| | `blockedBy[]` | `{ id, position, ticketKey }` of each blocker |
| `adrs[]` | — | only when `adrLocation` is set, else none (`DocumentationUtils.adrsPlaced`): Publish left them out |
| | `date` | the day the payload is read (UTC), not the day of the draft |
| | `ticketKeys` | every ticket of the plan that has a Jira key |
| `domainTerms[]` | — | only when `domainLocation` is set, else none (`DocumentationUtils.termsPlaced`) |
| | `published` | `publishedAt` set |

### One item at a time

The order of work is the publisher prompt's, not code: check the given epic exists (if not, record the error and stop) or create it; create each unpublished ticket in T<N> order and record its key right after; update each changed ticket (summary, description, priority, points only) and record it again with the same key; on a failure record the error and go on; add a `Blocks` link for every blocker of a created or updated ticket that has a key, never twice, never deleting one; create each unpublished ADR as a numbered child page of the ADRs' index (`adrLocation`) and add its row to the index's table; update the domain model page (`domainLocation`) once and record each term; a page the payload names `null` comes with no draft for it (the human chose to publish without it), and the step is skipped; end with a report table.

What the service does with each record — `recordPublished` picks the recorder of the item from a table (`PlanPublishingService.recorders`, a `Record<PublishItem, …>`):

| Call | Writes |
| --- | --- |
| `record_published` epic | `PlanPublishingRepository.recordEpic`: `plan.epicKey = key`, `createEpic = false` |
| `record_published` ticket | `PlanDraftRepository.recordTicketPublished`, `updateMany({ where: { id, planId } })`: `ticketKey`, `publishedAt = now`, `publishError = null`, `changedAt = null` |
| `record_published` adr | `recordAdrPublished`: `pageUrl`, `pageId` (null when not sent), `publishedAt = now`, `publishError = null` |
| `record_published` domain_term | `recordDomainTermPublished`: `publishedAt = now`, `publishError = null` |
| `record_publish_error` epic, or any item without `id` | a `system` message `Publishing the epic failed: <message>`, tied to the publisher's run (`runId`: one with no run would be read by the planner's next turn, `TURN_INPUT_ROLES`), through `PlanConversationRepository.addMessage` |
| `record_publish_error` ticket / adr / domain_term | `PlanDraftRepository.recordPublishError` (a table by item): `publishError = message` on the draft |

A ticket recorder asks for the draft id before the key, an ADR recorder for the id before the URL. Every draft write is scoped by `planId` in its `where`, and a count of 0 is refused (`assertAffected` → `PUBLISHED_DRAFT_NOT_FOUND`): a publisher cannot record an item of another plan.

### Finishing

When the publisher's run ends — however it ended: the dispatch finished it, it was cancelled while it waited, or a restart marked it interrupted — the outbox delivers its **RunFinished** to `PlanRunListener`, which calls `PlanPublishingService.finish`. A delivery that fails stays pending and comes again (after the next commit, at start, every minute), so the plan is never left `publishing`. `finish` reads the plan (none, deleted meanwhile: nothing to do): the plan is `publish_failed` when any ticket has no key or is changed, any ADR has no page URL, any term is unpublished — of those the Documentation it publishes on has a page for (`adrsPlaced`, `termsPlaced`, read from the repository stored at Publish: the others were left out, D135) —, or a new epic was asked and has no key; otherwise `published`, and `publishedAt` is set (it keeps its previous value on a failure). `PlanPublishingRepository.finishPublishing` writes both only while the plan is `publishing` (`updateMany`), in one transaction with the event the status announces (`PUBLISHING_OUTCOME_EVENTS`): **PlanPublished** or **PlanPublishFailed**, through the outbox ([domain-events](domain-events.md)). A plan no longer publishing — the same end delivered again — is left alone and `finish` answers `null`. Only when it moved the plan, the listener adds a `system` message tied to the run: `Published: every draft is on the ticket tracker, and in the documentation when it has a page for it.` or `Publishing did not complete: publish again to retry what is left.` (`PUBLISH_OUTCOME`), followed by the publisher's final message, read from the run (`RunsService.get(runId).summary`; none for a run cancelled before it started).

### The summary of a ticket

The `summary` the publisher writes comes from `TicketSummaryUtils.summaryOf`, by the ticket's `origin` (`SUMMARY_FORMATS`, [`ticket-summary.utils.ts`](../apps/api/src/plans/publishing/utils/ticket-summary.utils.ts)):
- **A planned ticket** follows ship-design: `<prefix> <repository> | <impacted service> | T<N> - <title>`, the repository by its short name. `TicketSummaryUtils` receives `RepositoryNameUtils` (exported by `ProjectsModule`); `TicketSummaryUtils.ofTicket`, which `PlanTicketViewsService` and `PlanPublishingService` call, passes the project's `codeHostRepo`.
- **An imported ticket** (the Builder's T1) keeps its own: its title, as it is, with no prefix, repository, service or `T<N>`. Its Jira summary is rewritten only with the title the revision gave it.

### Publishing again

Publishing is safe to repeat because the payload marks what is published: the publisher skips the drafts with a key or a page URL, retries those without, and updates the tickets with `changed: true` ([Changed](../CONTEXT.md#planning)). A ticket becomes changed when it is edited in the plan or moved to another T<N> ([plans](plans.md)). The publisher never deletes on Jira: when a published ticket loses a published blocker, `PlanDraftsService.saveTicket` adds the human action `remove the link "<B> blocks <T>" on Jira…` at save time, before any publishing.

### Status around publishing

```
draft ──start──► publishing ──finish──► published ──edit (plans)──► draft
                      │                                   
                      └──────finish──► publish_failed ──start──► publishing
```

There is no transition table. `start` writes `publishing` conditionally (any status but `publishing`); `finish` writes whichever status the drafts imply, with a plain update; the edit back to `draft` is the conditional `reopenIfPublished` of [plans](plans.md). `start` also accepts a `published` plan with nothing left to publish (the page disables the button, the API does not check), and the publisher then finds nothing to do.

## Implementation

### Requesting it

`PlanImplementationService.request`: refuses when no ticket has a key, or when any published ticket's repository is disabled; sets `implementationRequestedAt = now` (`PlanImplementationRepository.requestImplementation`, the plan's update held by its owner, `heldPlanWhere`, overwriting an earlier request, and announcing **ImplementationRequested** through the outbox each time, in the same transaction; 0 refused through `PlansService.whyNotHeld`); then `startReady`, which reads the plan again and queues for its owner then, `schedule` (`IMPLEMENTATION_TRIGGER`, [`implementation.constants.ts`](../apps/api/src/plans/implementation/implementation.constants.ts): the implementation of a plan, CONTEXT.md's Trigger). `requestAtStart` is the same for the plan of a Builder ticket started without a plan ([builder](builder.md#the-api)): what it starts at once is queued `manual` (`START_TRIGGER`), the member's own Start, "Started by you" on the session's page. There is no way to withdraw the request.

`startReady(planId, trigger)`: reads the plan, builds the ticket views (`PlanTicketViewsService.of`), and for each view in state `ready` calls `RunQueueService.enqueueImplementation({ projectId, planTicketId, trigger })` — the loop's ticks and Implement `schedule`, a Builder Start `manual` — and logs `Started <KEY> of the plan "<title>"`.

The loop, every 30 s: every plan with `implementationRequestedAt` set (`PlanImplementationRepository.implementationRequested(tenant)`, once per organization that has a requested plan — `tenantsImplementing`, on the partial index `plans_implementation_requested` — through `TenantPeriodicJob` (D192); each plan is a `PlanOfTenant`, which `startReady` reads it in), one after the other, `startReady`. A tick that fires while the previous one still runs is skipped (the `running` flag), each plan's `startReady` has its own `catch` (`Plan <id>: <message>`, an error), so one failing plan does not hold back the others, and the read of the plans is in a `try/catch` that logs `Tick failed: …`.

Its **ImplementationRequested** also puts the plan's published tickets in the Builder, as **planned** Builder tickets (D80, [builder](builder.md#the-tickets-of-a-plan-of-plans)); `implementing` lists every plan whose implementation was requested, for the Builder's boot.

`request` is also called by the Builder once T1 of a Builder ticket's plan is published, and at once by its **Start without a plan**, whose refusal removes the Builder ticket and its plan again: `PlansModule` exports `PlanImplementationService` for it ([builder](builder.md)). The plan of that Start only holds its ticket (D228): its page's foot offers neither Publish nor **Start ready tickets** (`isHolderPlan`, `features/plans/holder.ts`), since the Builder runs its ticket.

`startTicket` (**Start now** / **Start again**): by the plan's owner (`getOwnedOrThrow`); the ticket must be in the plan, have a key and an enabled repository, and be held open by no resolver (D207: `TicketsService.implementationRefusal`, [delivery](delivery.md#the-rules)) — its session would go to the least busy resolver, whose claim is refused; it goes on by **Resume**, on the resolver that holds it. The page offers no start in those states (`START_ACTION`): the refusal is for a page that has not read the claim yet. Nothing is written before it. Then its withdrawal is cleared (`PlanImplementationRepository.restoreImplementation`, held by the owner through the ticket's `plan`; 0 refused through `whyNotHeld`) and `enqueueImplementation` with trigger `manual`, for the owner as read, whatever its blockers or request.

`withdraw(viewer, request, at)` (D80, called by the Builder's **Cancel** of a planned ticket before it deletes the Builder ticket — `CancelRelease.before`, with the one instant `BuilderService.cancel` takes): by the plan's owner (`getOwnedOrThrow`), the ticket must be the plan's (`404 PLAN_TICKET_NOT_FOUND`), then sets `plan_tickets.implementation_withdrawn_at = at` (`PlanImplementationRepository.withdrawImplementation`, held by the owner through the ticket's `plan`; 0 refused through `whyNotHeld`). `restore(tenant, request, at)`, called when that delete is refused (`CancelRelease.refused`, the same `at`), undoes that withdraw only: `PlanImplementationRepository.undoWithdraw` clears `implementation_withdrawn_at` where it still equals `at`, in the organization, whoever holds the plan by then — a Reassign landing between the withdraw and the refusal moved the ticket with its plan, and it is the implementation's again on the new owner's side, while a withdraw written at another instant (the new owner's own cancel) is left. Start again's clearing is `restoreImplementation`, held by the owner. Once the Builder ticket is out, the Builder cancels the ticket's sessions that have not claimed it yet (`RunQueueService.cancelPlanTicketRuns`, [runs](runs.md)) — not before, so that a refused Cancel stops nothing ([builder](builder.md#the-tickets-of-a-plan-of-plans)). The ticket then reads `cancelled` (below), which the loop never starts; **Start again** restores it.

### How a planned ticket becomes a resolver session

1. `enqueueImplementation` ([runs](runs.md)) returns the ticket's queued or running run of the same member when there is one (`RunQueueRepository.findActiveForPlanTicket(owner, planTicketId)`, scoped to the member); otherwise it creates a resolver run with `planTicketId` on the member's least busy resolver slot (fewest queued or running runs, the lowest slot on a tie).
2. When the run is prepared, `RunPlannerService` first drops it when its plan is no longer its member's (a Reassign moved it), or holds it while its member is in no team (`RunOwnerRulesUtils`); then drops or blocks it by its project (`ProjectTargetRulesUtils.blockerOf`: another member's project or one on no code host dropped; one missing from the folder, disabled, without a connector the resolver needs, or without a base branch blocked); then cancels it if the planned ticket has no key (`The planned ticket of this run is not on Jira yet`, `ticketBlockerOf`, whose last rule holds it while its resolver slot is turned off); otherwise it gives the resolver the target `{ source: 'plan', key, position, type, planTitle }`: it implements that ticket, on a `feat/` branch for a story or a task and `fix/` for a bug (`TicketSelectionUtils`).
3. The resolver claims the key through `claim_ticket`; from then on a Delivery ticket exists for the key in the organization (D61) and its status is the planned ticket's state ([delivery](delivery.md)).
4. The pull request sync marks that ticket `merged` when its PR is merged ([pull-request-follow-up](pull-request-follow-up.md)); the next tick sees the blocker merged and starts the tickets it unblocks.

### Implementation state

`ImplementationStateUtils.stateOf` (`utils/implementation-state.utils.ts`), a rule table: the first rule that holds names the state.

| # | Condition | State |
| --- | --- | --- |
| 1 | no Jira key | `draft` |
| 1b | its Builder ticket was cancelled (`implementation_withdrawn_at`, D80) | `cancelled`, whatever its Delivery ticket, runs or blockers |
| 1c | started again after that cancel: its Delivery ticket `cancelled`, its newest run `queued` or `running` (D80) | `queued` / `running` — until its session takes the ticket again; one that ends without taking it reads `cancelled` again (rule 2) |
| 2 | a Delivery ticket exists in the ticket's repository with its key | that ticket status (`in_progress`, `pushed`, `pr_open`, `needs_human`, `merged`, `declined`, `cancelled`) |
| 3 | the newest run of the planned ticket is `queued` or `running` | `queued` / `running` |
| 4 | the planned ticket has any other run (`succeeded`, `failed`, `cancelled`) | `failed` |
| 5 | implementation not requested | `not_requested` |
| 6 | some blocker not merged | `waiting` |
| 7 | otherwise | `ready` |

`PlanTicketViewsService.of` gathers the facts: the Delivery tickets by key (`TicketQueriesService.byKeys`: one per key in the organization, D61, on whichever member's project holds it) and the runs of the plan's tickets, newest first (`RunQueriesService.runsOfPlanTickets`, by `queuedAt` desc). `waitingFor` is always computed: the blockers whose Delivery ticket (in the blocker's repository, with its key) is not `merged`, named by their key, or `T<N>` when the blocker has none. The PR id comes from the Delivery ticket.

Only `ready` is started by the loop. A session that ends without claiming the ticket leaves it `failed`, and the human decides to retry ("A session that ends without taking its ticket is not retried by itself").

## Gotchas

- **A publisher cancelled before it started leaves the plan `publish_failed`, not the status it had.** Its end is a RunFinished like any other, and `finish` judges the drafts: with nothing published, the plan is `publish_failed` and says "Publishing did not complete: publish again to retry what is left." The status before **Publish** (`draft` or `published`) is not kept.
- **The plan's status and its message are two writes.** `finishPublishing` commits, then the listener adds the message. A failure between them leaves the plan finished without the message; the delivery that comes again finds the plan no longer publishing and adds nothing.
- **The planner can run during publishing.** `start` refuses while a planner turn is active, but `sendMessage` does not refuse while the plan is `publishing`; the dispatcher keys the two actors apart, so both sessions run on the plan at once.
- **Recording a ticket again can change its key.** `record_published` for a ticket matches `{ id, planId }` only: a changed ticket recorded with another key replaces its `ticketKey`.
- **An epic failure is a chat message, not a field.** `recordError` for `epic` (and for any item sent without an `id`, which is then reported as an epic failure) adds a `system` message; `finish` sees the failure only through the tickets and the epic left without a key.
- **`publishedAt` of a ticket moves at each re-publish**, because recording a changed ticket sets it again.
- **A cancelled session counts as a try.** A `cancelled` last run makes the ticket `failed` (`Not started`), so a queued implementation session cancelled by hand, or by turning a resolver off, is never started again by the loop.
- **A blocker unblocks only through its Delivery ticket.** It counts as merged when the Delivery ticket of the blocker's repository and key is `merged`. A blocker done by hand on Jira, merged outside the service, or `declined`, keeps its dependents `waiting` for ever: **Start now** is the way out.
- **The loop never forgets a plan.** `implementationRequestedAt` is never cleared, so every plan ever implemented is read in full, with its ticket views, every 30 seconds.
- **Start now on a `not_requested` ticket** starts it without requesting the plan's implementation; its dependents are still not started until **Implement**.
- **A ticket changed after its resolver started** keeps the description the resolver read; the form says so (`A resolver already started it: it read the description when it started.`). Not for a `cancelled` one (`RESOLVER_STARTED.cancelled` false): its Builder ticket may have been cancelled before any resolver started, and **Start again** starts a session that reads the description as it is then.
- **An epic without a ticket project.** A new epic takes the ticket project of the first ticket: when that project has no Tickets connector, the epic's `ticketProjectKey` is `''` and the publisher cannot create it (it records the error); choose the Tickets of the plan's repositories first.
- **The summary names the repository by its short name** (`RepositoryNameUtils.shortNameOf`: without `<owner>-` when the repository is named after the owner of its Bitbucket repository); a project with no Bitbucket repository keeps its full name. The summary does not tie a ticket to its repository: the label of the project's filter, put on every planned ticket, does ([builder](builder.md#the-tickets-of-the-projects)).

## Against the standards

- **The contract is not complete** — `ImplementationState` (`plans.types.ts`) is a union written by hand over `TicketStatus`, not a zod enum of `plans.validators.ts`; the web imports it type-only, and its tables (`IMPLEMENTATION_STATE`, `START_ACTION`, `RESOLVER_STARTED`) are exhaustive over it → `implementationStateSchema`.
- **A view assembled in a service** — `PlanPublishingService.payload` and `publishTicketOf` build `PublishPayload` field by field → a mapper method from the plan record and the workspace facts.
- **Branching on a kind** — `recordError` still branches on `item === 'epic' || !id` (the recorders of `recordPublished` are a table) → a `Record<PublishItem, …>` of error writers, the "no id" case refused or routed by the table. `finish` returns early on `if (!plan)` (a plan deleted meanwhile) → a named guard, or the plan gone answered by the repository.
- **Read-then-write around publishing** — the planner-turn check of `start` is a read before the write; the status write and the session creation are two writes with no transaction between them (see Gotchas) → the publisher run created in the same transaction as the status, or the status trusted only once the run exists.
- **"A planned ticket never has two queued or running sessions"** is `enqueueImplementation`'s `findActiveForPlanTicket` then `create`, and the read is scoped to the member: a session its old owner queued as a Reassign moved the plan, until the run planner drops it, is not seen by the new owner's Start; the loop, `request` and **Start now** all reach it → a partial unique index on the active runs of a plan ticket (`runs (plan_ticket_id) WHERE status IN ('queued','running')`), its collision mapped in the run repository.
- **Background loop** — the tick is guarded and its interval named, but nothing says why it is 30 s, and each tick re-reads every requested plan forever → the reason next to `PLAN_IMPLEMENTATION_MS`, and a "done" condition (every ticket merged or declined) that drops a plan from the loop.
- **No transition table for `PlanStatus`** — `start` (conditional), `finish` (plain update) and `reopenIfPublished` (conditional) each write a status from their own reasoning → `PLAN_STATUS_TRANSITIONS: Record<PlanStatus, PlanStatus[]>` and an `assertTransition` on every write.
- **N+1** — each tick builds full ticket views per plan → the facts of every requested plan in one read.
- **Web: the API's rules restated** — `publishing.ts` restates `finish`'s pending rule (`unpublishedCountOf`, `changedCountOf`) and `start`'s refusals (`canPublish`), and `isImplementable` restates `PLAN_NOT_PUBLISHED`: a rule changed in the API leaves the button offering what is refused, or hiding what is allowed → the counts and whether each action is open in `PlanDetailView`, built by the mapper.

## Tests

Each util is built with `new`; the web half runs on Vitest and MSW, with the contract's types ([testing](testing.md)).

[`PlanPage.test.tsx`](../apps/web/src/features/plans/PlanPage.test.tsx) ([plans](plans.md#tests)) drives **Publish** through the page: confirmed through "Publish 1 draft?" it starts the publisher; with an ADR left out, the question says so and **Publish without them** sends `{ withoutDocumentation: true }`; a refusal is said under the button (served as `start` answers it: `400 PLAN_ALREADY_PUBLISHING`). End to end, [`plans-publish.spec.ts`](../e2e/tests/plans-publish.spec.ts) (D131): a plan with a ticket and an ADR on a repository with no Documentation — its planner's first turn cancelled, the stack runs no Runner —, published from its page: the question names the ADR left out, **Publish without them**, the plan is publishing. Seen failing with the body sent `false`. [`plans.spec.ts`](../e2e/tests/plans.spec.ts): **Start now** on a ticket a resolver took since the page read it, refused under its button with the resolver that holds it, no session queued; read again, the card says where the ticket is and offers no start.

[`planned-builder-tickets.spec.ts`](../apps/api/test/integration/planned-builder-tickets.spec.ts) ([builder](builder.md)), on PostgreSQL: `startTicket` on a ticket a resolver holds open refused `TICKET_HELD_BY_ANOTHER`, nothing queued and its withdrawal kept; started once it is declined (D207); the ready tickets of Implement queued `schedule`, those of a Builder Start `manual`.

Not tested:

- On the web: **Implement** and **Start now** through the page (the toast), the badge and links on a card, **Publish** disabled or spinning while the plan is publishing.
- A `cancelled` last run giving `failed`; a blocker with no key (`T<N>`); several blockers.
- `PlanPublishingService`: the conditional write of `start`, the payload (components, the epic's ticket project from its first ticket, `changed`), the recorders per item (including the `planId` scoping), `recordError`, `finish`'s pending rule.
- `PlanImplementationService`: the refusals of `request` and `startTicket` (but a ticket held open, above, and their owner's, `PLAN_NOT_YOURS`, in [`plan-owner.spec.ts`](../apps/api/test/integration/plan-owner.spec.ts), with `withdraw`'s `PLAN_TICKET_NOT_FOUND`; the held writes and `undoWithdraw` at its instant in [`reassign.spec.ts`](../apps/api/test/integration/reassign.spec.ts), [plans](plans.md#tests)), `startReady` starting only `ready` tickets, the tick and its guard, the least busy resolver choice.
- No concurrency test (two publishes, a tick next to **Start now**), no test of a plan left `publishing` by a cancelled run, no MCP test of the publisher tools.

Every spec, what it proves and its describes: [generated/plan-publishing-and-implementation.md](generated/plan-publishing-and-implementation.md#tests).
