import { Inject, Injectable } from '@nestjs/common';
import type { Notification } from '@tillerly/runner/protocol/notifications/notifications.types';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import type { PermissionRequestRecord } from '../permission-requests/permission-requests.interface';
import type { RunFinishedEvent } from '../runs/runs.interface';
import type { TicketRecord } from '../work/work.interface';
import { DASHBOARD_TENANT_PREFIX } from '../tenants/tenants.constants';
import { NOTIFICATION_PAGES } from './notifications.constants';
import { NotificationTitleUtils } from './utils/notification-title.utils';
import type { HumanActionView } from '../work/human-actions/human-actions.types';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';
import type { WorkNotification } from './notifications.types';

// A notification of the Runner app as the protocol states it (D158): its kind, the ticket's
// key, a title, the dashboard's page it opens and whose work it is — never the words, which the
// app writes.
@Injectable()
export class NotificationMapper {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly titles: NotificationTitleUtils,
  ) {}

  // A human action opened, a resolver's stopped or failed session among them (D159): its item.
  ofHumanAction(action: HumanActionView): WorkNotification {
    return {
      kind: 'human_action',
      ticketKey: action.ticketKey,
      title: this.titles.ofHumanAction(action),
      path: `${NOTIFICATION_PAGES.work}/${encodeURIComponent(action.id)}`,
      count: null,
    };
  }

  // A build failed on its pull request: Work, where Your tickets says it.
  ofBuildFailed(ticket: TicketRecord): WorkNotification {
    return this.ofTicket('build_failed', ticket);
  }

  // Its pull request opened by a resolver: Work, where Your tickets opens it.
  ofPullRequestOpened(ticket: TicketRecord): WorkNotification {
    return this.ofTicket('pull_request_opened', ticket);
  }

  // Another actor's session that failed: its page.
  ofSessionFailed(event: RunFinishedEvent): WorkNotification {
    return {
      kind: 'session_failed',
      ticketKey: null,
      title: null,
      path: `${NOTIFICATION_PAGES.session}/${encodeURIComponent(event.runId)}`,
      count: null,
    };
  }

  // A session of theirs asks a Permission request (D154, never muted: D161): what it asks as the
  // title, its run's page, where the dialog answers it.
  ofPermissionRequest(request: PermissionRequestRecord): WorkNotification {
    return {
      kind: 'permission_request',
      ticketKey: request.run.ticketKeys[0] ?? null,
      title: this.titles.ofPermissionRequest(request.target),
      path: `${NOTIFICATION_PAGES.session}/${encodeURIComponent(request.runId)}`,
      count: null,
    };
  }

  private ofTicket(
    kind: 'build_failed' | 'pull_request_opened',
    ticket: TicketRecord,
  ): WorkNotification {
    return {
      kind,
      ticketKey: ticket.key,
      title: null,
      path: NOTIFICATION_PAGES.work,
      count: null,
    };
  }

  // What waits for the member when their app's stream opens (D161): its count, Work.
  ofWaiting(count: number): WorkNotification {
    return {
      kind: 'waiting',
      ticketKey: null,
      title: null,
      path: NOTIFICATION_PAGES.work,
      count,
    };
  }

  // The notification of a tenant's work, named (D175): a person's app hears every tenant of theirs.
  toldIn(notification: WorkNotification, tenant: WorkTenant): Notification {
    return {
      kind: notification.kind,
      ticketKey: notification.ticketKey,
      title: notification.title,
      link: this.linkOf(tenant, notification.path),
      count: notification.count,
      tenant,
    };
  }

  // The dashboard's page of a tenant's work: under its tenant, so that a personal tenant's ticket
  // opens there and not in the organization.
  private linkOf(tenant: WorkTenant, path: string): string {
    return `${this.config.dashboardUrl}${DASHBOARD_TENANT_PREFIX}/${encodeURIComponent(tenant.id)}${path}`;
  }
}
