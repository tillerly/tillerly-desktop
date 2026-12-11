import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { WorkNotification } from './notifications.types';
import { OptionalUtils } from '../common/utils/optional.utils';
import { DomainEventsService } from '../domain-events/domain-events.service';
import type { StoredDomainEvent } from '../domain-events/domain-events.interface';
import type { DomainEventOf } from '../domain-events/domain-events.types';
import { PermissionRequestQueriesService } from '../permission-requests/permission-request-queries.service';
import { RunEventsService } from '../runs/dispatch/run-events.service';
import type { RunFinishedEvent } from '../runs/runs.interface';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { TicketRecord } from '../work/work.interface';
import { NotificationMapper } from './notification.mapper';
import {
  BUILD_STATES_TOLD,
  FAILED_SESSIONS_TOLD,
  TICKET_STATUSES_TOLD,
} from './notifications.constants';
import { NotificationsService } from './notifications.service';
import { ToldEventsUtils } from './utils/told-events.utils';

// What waits for a member, told to their Runner app (D158), to its owner: a human action opened
// (HumanActionOpened — a resolver's session that stopped or failed among them, D159), a build failed
// on a ticket's pull request (BuildChanged), a ticket's pull request opened (TicketStatusChanged to
// pr_open), another actor's session that failed (the dispatch's end of a run, which names its
// member), and a Permission request a session of theirs asked (PermissionRequestAsked, D154, D161).
// Live only: an event of the outbox is told once, while it is recent (ToldEventsUtils); an
// item closed, or a ticket gone, before it is read tells nothing; a kind the member muted is not
// sent (NotificationsService, D161).
@Injectable()
export class NotificationsListener implements OnModuleInit {
  constructor(
    private readonly events: DomainEventsService,
    private readonly runEvents: RunEventsService,
    private readonly humanActions: HumanActionsService,
    private readonly permissionRequests: PermissionRequestQueriesService,
    private readonly tickets: TicketQueriesService,
    private readonly mapper: NotificationMapper,
    private readonly notifications: NotificationsService,
    private readonly told: ToldEventsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  onModuleInit(): void {
    this.events.on('HumanActionOpened', (stored) => this.humanActionOpened(stored));
    this.events.on('PermissionRequestAsked', (stored) => this.permissionRequestAsked(stored));
    this.events.on('BuildChanged', (stored) =>
      this.ticketTold(stored, BUILD_STATES_TOLD[stored.event.payload.state], (ticket) =>
        this.mapper.ofBuildFailed(ticket),
      ),
    );
    this.events.on('TicketStatusChanged', (stored) =>
      this.ticketTold(stored, TICKET_STATUSES_TOLD[stored.event.payload.status], (ticket) =>
        this.mapper.ofPullRequestOpened(ticket),
      ),
    );
    this.runEvents.onFinished((event) => this.sessionFinished(event));
  }

  private async humanActionOpened(
    stored: StoredDomainEvent<DomainEventOf<'HumanActionOpened'>>,
  ): Promise<void> {
    const { humanActionId, memberId } = stored.event.payload;
    const opened = this.optional.itemsWhen(this.told.firstTime(stored, new Date()), [stored]);
    for (const { tenantId } of opened) {
      const action = await this.humanActions.viewOf({ tenantId }, humanActionId);
      await this.tellAll(
        { tenantId, memberId },
        this.optional
          .itemsWhen(action?.done === false, this.optional.listOf(action))
          .map((open) => this.mapper.ofHumanAction(open)),
      );
    }
  }

  // A Permission request asked, while it is still pending and its session running: never muted
  // (D161) — the column's CHECK refuses it among the mutes.
  private async permissionRequestAsked(
    stored: StoredDomainEvent<DomainEventOf<'PermissionRequestAsked'>>,
  ): Promise<void> {
    const { permissionRequestId, memberId } = stored.event.payload;
    const asked = this.optional.itemsWhen(this.told.firstTime(stored, new Date()), [stored]);
    for (const { tenantId } of asked) {
      const request = await this.permissionRequests.pending({ tenantId }, permissionRequestId);
      await this.tellAll(
        { tenantId, memberId },
        this.optional.listOf(request).map((pending) => this.mapper.ofPermissionRequest(pending)),
      );
    }
  }

  // A fact of a ticket that is told, to the ticket's owner: the ticket its subject key names on
  // the event's project.
  private async ticketTold(
    stored: StoredDomainEvent<DomainEventOf<'BuildChanged' | 'TicketStatusChanged'>>,
    told: boolean,
    notificationOf: (ticket: TicketRecord) => WorkNotification,
  ): Promise<void> {
    const keys = this.optional.listOf(stored.subjectKey);
    const tellable = this.optional.itemsWhen(told && this.told.firstTime(stored, new Date()), keys);
    for (const key of tellable) {
      const ticket = await this.tickets.findByKey(
        { tenantId: stored.tenantId },
        { projectId: stored.event.payload.projectId, key },
      );
      await Promise.all(
        this.optional
          .listOf(ticket)
          .map((found) => this.notifications.tell(found.owner, notificationOf(found))),
      );
    }
  }

  private async sessionFinished(event: RunFinishedEvent): Promise<void> {
    await Promise.all(
      this.optional
        .itemsWhen(event.status === 'failed' && FAILED_SESSIONS_TOLD[event.actorType], [event])
        .map((failed) =>
          this.notifications.tell(failed.owner, this.mapper.ofSessionFailed(failed)),
        ),
    );
  }

  private async tellAll(
    owner: OwnerRef,
    notifications: readonly WorkNotification[],
  ): Promise<void> {
    await Promise.all(
      notifications.map((notification) => this.notifications.tell(owner, notification)),
    );
  }
}
