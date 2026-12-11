# Domain events

> **Owns** the outbox: the `domain_events` table, the catalog of domain events and their payloads, how a producer appends an event in the transaction of its fact (`PrismaDomainEventWriter`), and how `DomainEventsService` delivers the events to their listeners — after a commit, at start and every minute — until each is handled.
> **Depends on** [persistence](persistence.md), [tenancy](tenancy.md).
> **Depended on by** [background-work](background-work.md), [delivery](delivery.md), [runs](runs.md), [plan-publishing-and-implementation](plan-publishing-and-implementation.md), [pull-request-follow-up](pull-request-follow-up.md), [builder](builder.md), [reassign](reassign.md), [runner-app](runner-app.md).

[CONTEXT.md](../CONTEXT.md#domain-events) lists the domain events and who handles them, and its decisions say why there is an outbox: the Builder writes its Steps from facts of Planning, the Agent Runtime and Delivery, no context may call the Builder, and an event must not be lost when the service restarts in the middle of one. This node describes the mechanism. Each producer's node says which events it appends, and each listener's node says what it does with them.

The outbox's consumers are the Builder ([builder](builder.md)): `BuilderEventsListener` registers a listener per event, and `BuilderService` reads a ticket's timeline (`timelineOf`, the events of one subject, newest first); and Planning: `PlanRunListener` listens to `RunFinished` to end the publishing of a plan when its publisher's session ended, however it ended ([plan-publishing-and-implementation](plan-publishing-and-implementation.md)); the Permission requests (D154): `PermissionRequestsListener` listens to `RunFinished` to close what the run left pending ([policies](policies.md)); and the Runner app's notifications (D158): `NotificationsListener` listens to `HumanActionOpened`, `PermissionRequestAsked`, `BuildChanged` and `TicketStatusChanged`, and tells its member's Runner app what waits for them ([runner-app](runner-app.md#notifications-d158)).

## The table

`domain_events` ([`schema.prisma`](../apps/api/prisma/schema.prisma)):

| Column | What it holds |
| --- | --- |
| `id` | an autoincrement integer: the order of the facts. It never leaves the service. |
| `name` | the event's name, such as `TicketStatusChanged`. |
| `tenant_id` | the tenant of the row the event is about (D25, [tenancy](tenancy.md#the-owner-of-a-row)): two organizations may share a ticket key. `Cascade`: an organization deleted takes its events. |
| `subject_key` | the Jira key the event is about, when it has one: the timeline of a Builder ticket reads by it. |
| `payload` | `jsonb`: the **whole event**, its `name` included, written as it is (`DomainEventMapper.toData`, `DomainEventData`) and read back by one schema (`JsonUtils.parseValue`). |
| `created_at`, `handled_at` | when it was appended, and when every listener of its name succeeded. |

Two indexes: `(handled_at, id)` for the dispatcher's read of what is pending, and `(tenant_id, subject_key, id)` for a ticket's timeline, read in its organization (`bySubject(tenant, key, limit)`, `DomainEventsService.timelineOf`). A stored event carries its organization (`StoredDomainEvent.organizationId`): the Builder's listener finds the Builder ticket of its key in that organization.

## The catalog

[`domain-events.validators.ts`](../apps/api/src/domain-events/domain-events.validators.ts) declares every event as one zod discriminated union on `name`. Events never name a provider (CONTEXT.md, "The domain never names a provider"). The catalog reuses the enums of the contexts it speaks of: `actorTypeSchema`, `runStatusSchema`, `ticketStatusSchema` and `runBlockedCodeSchema`.

| Event | Payload | Subject | Appended by |
| --- | --- | --- | --- |
| `RunQueued`, `RunStarted`, `RunFinished` | `runId`, `actorType`, `status`, `projectId`, `planId`, `planTicketId`, `followUpTicketId`, `error` (an event stored before the picked tickets went may still carry a `pickedTicketId`, stripped when read) | the Jira key of the planned or followed-up ticket; none for a session with neither (a plan's turn, a triage) | `PrismaRunLifecycleRepository` (`RunLifecycleMapper.toRunEvent`): `create`; `start`; `finish`, and `cancel`, `cancelOwn`, `markInterrupted` through `endWhere` ([runs](runs.md#runfinished)). Each write is conditional on the status it moves from and announces only a run it moved, so a run is announced RunFinished once, whoever ends it |
| `RunBlocked` (D150) | the run's payload above, and `code`: why the queued run waits — `runner_offline`, `runner_connecting`, `runner_not_paired` or `other` (`runBlockedCodeSchema`, [runs](runs.md#dispatch)). Never the reason itself, which names the member and would stay: the events are never deleted | as the run's other events | `PrismaRunLifecycleRepository.block` (`RunLifecycleMapper.toRunBlocked`), only when it wrote a reason another than the run's, on a run still `queued`. Read by no listener, and left out of a Builder ticket's timeline (`TIMELINE_EVENTS`, [builder](builder.md)): it is there for the Outcomes' wait for an offline Runner ([outcomes](outcomes.md)) |
| `ImplementationRequested` | `planId` | none | `PrismaPlanImplementationRepository.requestImplementation` ([plan-publishing-and-implementation](plan-publishing-and-implementation.md)) |
| `PlanPublished`, `PlanPublishFailed` | `planId` | none | `PrismaPlanPublishingRepository.finishPublishing`, by the status it writes (`PUBLISHING_OUTCOME_EVENTS`), only when it moved the plan out of `publishing` |
| `OwnerChanged` | `planId`, `from` and `to` (`{ id, name }`: the two members as they were named when it happened) | the Builder ticket's key | `PrismaBuilderTicketRepository.reassign`, for each of the plan's Builder tickets still open — active or declined (`CANCELLABLE_STATUSES`), its own or its plan ticket's, and the old owner's — that a Reassign moves with its plan, read in its transaction before the writes ([reassign](reassign.md)). Read by no listener: the Builder's timeline shows it ("Reassigned to" the member) |
| `TicketStatusChanged` | `ticketId`, `projectId`, `status` | the ticket's key | `PrismaTicketRepository`: `create`, `reclaimClosed`, `cancelOpen` (the Builder's Cancel), `changeOwn` and `change` when they set a status, `recordPullRequest` ([delivery](delivery.md)) |
| `HumanActionOpened` (D158) | `humanActionId`, `memberId` (the item's member) | the item's ticket key; none for an item of no ticket | `PrismaHumanActionRepository.add` (`HumanActionMapper.toOpened`), in the transaction of the item's insert — every write of a human action goes through it: the tools', a session that stopped or failed (D159) —; a collision with the item already open announces nothing more ([delivery](delivery.md)). Read by `NotificationsListener` only ([runner-app](runner-app.md#notifications-d158)), and left out of a Builder ticket's timeline (`TimelineEventName`, [builder](builder.md)): the item is Work's |
| `PermissionRequestAsked` (D154) | `permissionRequestId`, `memberId` (the run's member) | its run's first ticket key; none for a run of no ticket | `PrismaPermissionRequestRepository.add` (`PermissionRequestMapper.toAsked`), in the transaction of the request's insert; a post sent again announces nothing more ([policies](policies.md)). Read by `NotificationsListener` only, which tells it while the request is still pending, never muted (D161, [runner-app](runner-app.md#notifications-d158)); left out of a Builder ticket's timeline: the request is its session's |
| `HeadCommitChanged` | `ticketId`, `projectId`, `commit` (the full hash) | the ticket's key | `PrismaTicketRepository.setHeadCommit`, only when the commit moved ([pull-request-follow-up](pull-request-follow-up.md)) |
| `BuildChanged` | `ticketId`, `projectId`, `commit`, `state` (the folded state: `waiting`, `running`, `passed`, `failed`) | the ticket's key | `PrismaBuildRepository.record`, when the folded state of the head commit moved ([pull-request-follow-up](pull-request-follow-up.md)) |

Two events are deliberately not in the catalog. `BuilderTicketStarted`: the Builder's timeline reads the facts of the other contexts, and a Start is one of its own writes. `TicketClaimed`: a claim creates or reopens the ticket `in_progress`, which `TicketStatusChanged` already says, with the ticket, its repository and its key. The in-process `RunFinished` of `RunEventsService` ([runs](runs.md)) is a separate mechanism and stays as it is.

## Appending: in the producer's transaction

A producer's Prisma repository injects `PrismaDomainEventWriter` ([`prisma-domain-event.writer.ts`](../apps/api/src/domain-events/prisma/prisma-domain-event.writer.ts)) and writes through it:

```ts
return this.outbox.transaction(async (tx) => {
  const row = await tx.ticket.update({ where: { id }, data: { status }, select: ticketEventSelect });
  return { value: undefined, events: [this.mapper.toStatusChanged(row)] };
});
```

- **One transaction.** The writer runs the repository's statements and appends the events they announce (`AnnouncedWrite<T>`: `value` and `events`), so an event exists exactly when its fact does. Its transaction is `PrismaTransactions.run`: inside one another module opened (D46), such as a Reassign's, the fact and its events join it, and are rolled back with it ([reassign](reassign.md)).
- **The dispatch.** It asks for `DomainEventsService.dispatch()` once the outermost transaction committed (`PrismaTransactions.afterCommit`): its own, or the one it joined. No producer's service has to remember it. Its read of the outbox, on another connection of the pool, sees only what is committed: run before the outer commit, it would miss the events of the transaction it joined (seen on PostgreSQL). A transaction that rolls back, or runs again after a conflict, dispatches nothing of that attempt. It runs outside the transaction's async context (`AsyncLocalStorage.exit`): inside it, the whole drain would inherit the transaction, and every listener writing through `Transactions.run` or `client()` would join one already closed (Prisma's P2028).
- **What an event names.** It is built by the producer's mapper (`toStatusChanged`, `toHeadCommitChanged`, `toRunEvent`, `toRunBlocked`, `toPlanEvent`, `toBuildChanged`, `toOwnerChanged`, `toOpened`) from rows read inside the transaction, with the select that event needs — the organization included (`NewDomainEvent.tenantId`): the run's, the ticket's, the plan's (`planEventSelect`, read back after `finishPublishing`'s conditional write and returned by `requestImplementation`'s update), the followed ticket's for a build, the Builder ticket's for a Reassign, the human action's owner for `HumanActionOpened`.
- **A write that changes nothing announces nothing.** A conditional `updateMany` reads its rows back with `take: count`, as `setHeadCommit` does. Writes that may not set a status use `TicketEventsUtils.statusAnnounced`.
- **Why a Prisma-level collaborator.** The writer is the one Prisma-level collaborator other modules' `prisma/` files may inject: the outbox row must be in the producer's transaction, and a transaction cannot cross an abstract repository.

## Delivering: `DomainEventsService`

[`domain-events.service.ts`](../apps/api/src/domain-events/domain-events.service.ts):

- **Listening.** A listener's module calls `on(name, listener)` when it starts. The listener receives a `StoredDomainEvent` (`id`, `subjectKey`, `createdAt`, the typed `event`). Listeners are `EventEmitter2` listeners (`@nestjs/event-emitter`, imported by the module with `EventEmitterModule.forRoot()`), registered through this typed method rather than `@OnEvent` decorators.
- **When it delivers.**
  - `dispatch()` runs after a producer's commit, without waiting for the listeners.
  - `onApplicationBootstrap` catches what was committed or failed before a stop.
  - The `domain-events-replay` loop runs every `DOMAIN_EVENTS_REPLAY_MS` = 1 min ([`domain-events.constants.ts`](../apps/api/src/domain-events/domain-events.constants.ts)) and retries a listener that failed.
- **One drain at a time.** A call that arrives during a drain sets `dispatchAgain`, and the running drain reads again once it ends, as the run queue's dispatcher does.
- **A pass.** The pending events (`handled_at` null) are read oldest first, `DOMAIN_EVENTS_BATCH` = 100 at a time, after a cursor (`DomainEventsUtils.cursorAfter`). Each one goes through `emitAsync(name, stored)`. When every listener of its name resolved, it is marked handled (`markHandled`, conditional on `handled_at` null).
- **A failure.** A listener that rejects leaves its event pending. The failure is logged (`domain-events: <name> <id> was not handled: <cause>`), and the events after it are still delivered. A drain never throws.
- **An unreadable event.** A row whose payload its schema no longer reads (`DomainEventMapper.toPending` gives `event: null`) is marked handled and logged, so that it never blocks the outbox.

## Where it lives

| File | Role |
| --- | --- |
| [`apps/api/src/domain-events/domain-events.module.ts`](../apps/api/src/domain-events/domain-events.module.ts) | Global module: imports `EventEmitterModule.forRoot()`, and exports the service and the writer |
| [`apps/api/src/domain-events/domain-events.service.ts`](../apps/api/src/domain-events/domain-events.service.ts) | `on`, `timelineOf` (the events of the names a timeline shows), `ticketMergesWithin`, `waitsWithin` and `firstNamed` (the tickets merged and the runs' waits of a code in a window of days, and the first event's time of a name, for [outcomes](outcomes.md)), `dispatch`, `drain`, the replay loop and the start dispatch |
| [`apps/api/src/domain-events/domain-event.repository.ts`](../apps/api/src/domain-events/domain-event.repository.ts), [`prisma/prisma-domain-event.repository.ts`](../apps/api/src/domain-events/prisma/prisma-domain-event.repository.ts) | `pending(after, limit)`, `bySubject(tenant, subjectKey, limit)` (every event of a key in its organization, which the tests read), `timeline(tenant, subjectKey, names, limit)` (a ticket's timeline: only the names asked, filtered in the query so that the others take none of its limit), `ticketMergesWithin(tenant, window)`, `waitsWithin(tenant, window, code)` and `firstNamed(tenant, name)` (for [outcomes](outcomes.md), held by the index `(tenant_id, name, created_at)`: the `TicketStatusChanged` to `merged` of a window of days, and the waits of a `RunBlocked` code that began in it — the `RunBlocked` alone, each run's read once in its order by a window function, its next block of another code beside each wait —, each placed in its period and bucket in the viewer's time zone by `PeriodSqlUtils`; a row's payload is the event whole, its fields under `payload->'payload'`; and when the first event of a name was written), `markHandled(ids, at)` |
| [`apps/api/src/domain-events/prisma/prisma-domain-event.writer.ts`](../apps/api/src/domain-events/prisma/prisma-domain-event.writer.ts) | `transaction(write)`, for the producers' Prisma repositories: the write, its events, the dispatch once the outermost transaction committed (`PrismaTransactions.afterCommit`) |
| [`apps/api/src/domain-events/domain-event.mapper.ts`](../apps/api/src/domain-events/domain-event.mapper.ts), [`prisma/prisma-domain-event.types.ts`](../apps/api/src/domain-events/prisma/prisma-domain-event.types.ts) | The select, a row to a pending event and an event to a row, the row and transaction types |
| [`apps/api/src/domain-events/domain-events.validators.ts`](../apps/api/src/domain-events/domain-events.validators.ts), [`.types.ts`](../apps/api/src/domain-events/domain-events.types.ts), [`.interface.ts`](../apps/api/src/domain-events/domain-events.interface.ts), [`.constants.ts`](../apps/api/src/domain-events/domain-events.constants.ts) | The catalog, `DomainEvent`, `DomainEventOf<N>`, `DomainEventListener<N>`, the stored and pending shapes, the cadence and the batch |
| [`apps/api/src/domain-events/utils/domain-events.utils.ts`](../apps/api/src/domain-events/utils/domain-events.utils.ts) | `split` (readable and unreadable) and `cursorAfter` |
| [`apps/api/test/domain-events/domain-events.spec.ts`](../apps/api/test/domain-events/domain-events.spec.ts) | The tests below |

## Gotchas

- **A listener runs again.** An event is handled only when **every** listener of its name succeeded. If one of two fails, both receive the event again. A listener is idempotent, or it is wrong.
- **Order is not guaranteed across a failure.** A failed event is retried after the ones behind it are delivered. A listener that depends on order compares what it receives with what it stored (the Builder's Step `attempt`), rather than trusting arrival order.
- **One consumer, one `handled_at`.** The handled mark is on the event, not per listener. A second context listening to the same events needs a deliveries table (`domain_event_deliveries(event_id, consumer)`), or a listener that fails for good blocks the other's retry forever. The Runner app's notifications are that second listener of `BuildChanged` and `TicketStatusChanged` (D158): they live with it by telling an event once per process and only while it is recent (`ToldEventsUtils`, [runner-app](runner-app.md#gotchas)).
- **Nothing is pruned.** Handled events stay as the timeline of the Builder tickets. The table grows with every fact.
- **Every producer's write is a transaction**, and `create`, `start` and `finish` of a run read the run back for its event: Serializable, so one that conflicts with another is run again, whole, up to 5 times (`PrismaTransactions.run`, [persistence](persistence.md)).

## Against the standards

- **An undeclared seam.** The producers' Prisma repositories (`PrismaRunLifecycleRepository`, `PrismaPlanRepository`, `PrismaTicketRepository`, `PrismaBuildRepository`, `PrismaBuilderTicketRepository`, `PrismaHumanActionRepository` (D158), `PrismaPermissionRequestRepository` (D154)) import `PrismaDomainEventWriter` from `domain-events/prisma/`, another module's internals: deliberate (the event is appended in the transaction of its fact), but stated nowhere a module's exports say → an abstract `DomainEventWriter` token at the module's root, its Prisma class in `prisma/`.
- **Some events have no integration test.** The writer, the outbox repository and the ticket and build writes are tested on a migrated PostgreSQL database ([`outbox.spec.ts`](../apps/api/test/integration/outbox.spec.ts), [`delivery-events.spec.ts`](../apps/api/test/integration/delivery-events.spec.ts), [testing](testing.md)), and so are most of the others: `RunQueued`, `RunStarted` and `RunFinished` of `create`, `start`, `finish` and `cancel`, and `RunBlocked` once per change, by five passes at once too ([`run-status.spec.ts`](../apps/api/test/integration/run-status.spec.ts); a `RunQueued`'s organization in [`run-triage.spec.ts`](../apps/api/test/integration/run-triage.spec.ts)), `PlanPublished` once for two ends of a publishing ([`plan-publishing.spec.ts`](../apps/api/test/integration/plan-publishing.spec.ts)), `OwnerChanged` ([`reassign.spec.ts`](../apps/api/test/integration/reassign.spec.ts)), `HumanActionOpened` once per item opened, none for one already open, through what the Runner app hears ([`notifications.spec.ts`](../apps/api/test/integration/notifications.spec.ts)). Not on PostgreSQL: `ImplementationRequested`, `PlanPublishFailed`, and the `RunFinished` of `cancelOwn` and `markInterrupted` → a test each on `migratedDatabase()`.
- **`if` in the service.** `drain` has the edge guard of a dispatcher (`if (this.dispatching)`), the shape the skill names as the model, and `deliverPending` loops on a cursor. Every decision about an event's content is in `DomainEventsUtils`.

## Tests

[`domain-events.spec.ts`](../apps/api/test/domain-events/domain-events.spec.ts) builds the service with `new`, a real `EventEmitter2` and an in-memory outbox:
- the mapper's round trip, and an unreadable payload;
- `split` and `cursorAfter`;
- each listener receives its own events, in order, and they are handled;
- a failing listener leaves its event pending and the next ones handled;
- a failed event is delivered again;
- an unreadable event is dropped;
- more than a batch is fully delivered;
- two drains never run at once;
- a ticket's timeline has only its readable events, newest first.

[`outbox.spec.ts`](../apps/api/test/integration/outbox.spec.ts), on a migrated PostgreSQL database: a write and its event commit together, and roll back together; an event handled keeps its first time; a timeline reads its own events, and only the names asked, the others taking none of its limit; a write joining a transaction another module opened dispatches after that transaction committed, outside it, and its dispatch reads the event — which fails when the dispatch starts before that commit; a write in a transaction that then fails dispatches nothing.
