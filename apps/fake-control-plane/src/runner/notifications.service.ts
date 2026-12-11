import type { ServerResponse } from 'node:http';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import { NOTIFICATION_EVENT } from '@tillerly/runner/protocol/notifications/notifications.constants';
import { notificationSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import type {
  MutableNotificationKind,
  Notification,
  NotificationMutes,
} from '@tillerly/runner/protocol/notifications/notifications.types';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';
import { DASHBOARD_TENANT_PREFIX } from '@tillerly/contracts/tenants/tenants.constants';
import { STATUS } from '../http/http.constants';
import { FAKE_DASHBOARD_URL } from '../people/people.constants';
import type { AcmeWorld } from '../world/acme-world';
import { EXAMPLE_WAITING, RUN_PAGE_PATH, STREAM_HEADERS, WORK_PAGE_PATH } from './runner.constants';

// The Runner app's stream of what waits for its person (D158, D161): every stream of theirs open — an
// app per machine —, the count of what waits sent first when something does, then a session of theirs
// that failed; a kind they muted is not sent. Each names the tenant it is of. Their mutes, read
// and written by the app.
export class NotificationsService {
  private readonly streams = new Map<string, ServerResponse[]>();
  private readonly mutes = new Map<string, MutableNotificationKind[]>();
  // Whether an ended run is told: a failed session is (session_failed), the others are not.
  private readonly told: Record<RunStatus, boolean> = {
    queued: false,
    running: false,
    succeeded: false,
    failed: true,
    cancelled: false,
  };

  constructor(private readonly world: AcmeWorld) {}

  open(userId: string, response: ServerResponse): void {
    response.writeHead(STATUS.ok, STREAM_HEADERS);
    this.streams.set(userId, (this.streams.get(userId) ?? []).concat(response));
    response.on('close', () =>
      this.streams.set(
        userId,
        (this.streams.get(userId) ?? []).filter((open) => open !== response),
      ),
    );
    for (const waiting of EXAMPLE_WAITING.get(userId) ?? []) {
      this.write(response, {
        kind: 'waiting',
        ticketKey: null,
        title: null,
        link: this.linkOf(waiting.tenantId, WORK_PAGE_PATH),
        count: waiting.count,
        tenant: this.world.workTenantOf(waiting.tenantId),
      });
    }
  }

  // A session of the person's ended: told when it failed, unless they muted it.
  ended(userId: string, run: RunDetailView, tenant: WorkTenant): void {
    if (!this.told[run.status] || this.mutesOf(userId).muted.includes('session_failed')) return;
    for (const response of this.streams.get(userId) ?? []) {
      this.write(response, {
        kind: 'session_failed',
        ticketKey: run.targetTicketKey,
        title: null,
        link: this.linkOf(tenant.id, `${RUN_PAGE_PATH}${run.id}`),
        count: null,
        tenant,
      });
    }
  }

  // The dashboard's page of a tenant's work, under its tenant, as the API writes it.
  private linkOf(tenantId: string, path: string): string {
    return `${FAKE_DASHBOARD_URL}${DASHBOARD_TENANT_PREFIX}/${encodeURIComponent(tenantId)}${path}`;
  }

  mutesOf(userId: string): NotificationMutes {
    return { muted: this.mutes.get(userId) ?? [] };
  }

  saveMutes(userId: string, mutes: NotificationMutes): NotificationMutes {
    this.mutes.set(userId, mutes.muted);
    return this.mutesOf(userId);
  }

  // A reset: every mute forgotten, every stream ended — its app connects again, to the example as it
  // was at the start.
  reset(): void {
    this.mutes.clear();
    for (const responses of this.streams.values()) {
      for (const response of responses) response.end();
    }
    this.streams.clear();
  }

  private write(response: ServerResponse, notification: Notification): void {
    const parsed = notificationSchema.parse(notification);
    response.write(`event: ${NOTIFICATION_EVENT}\ndata: ${JSON.stringify(parsed)}\n\n`);
  }
}
