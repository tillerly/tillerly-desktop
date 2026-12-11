import { Injectable, Logger } from '@nestjs/common';
import { catchError, defer, EMPTY, from, mergeMap, type Observable } from 'rxjs';
import type { Notification } from '@tillerly/runner/protocol/notifications/notifications.types';
import { ErrorUtils } from '../common/utils/error.utils';
import { OptionalUtils } from '../common/utils/optional.utils';
import { PermissionRequestQueriesService } from '../permission-requests/permission-request-queries.service';
import { RunnerOwnersService } from '../runners/runner-owners.service';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { SettingsService } from '../settings/settings.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { TenantsService } from '../tenants/tenants.service';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { NotificationMapper } from './notification.mapper';
import type { NotificationStreamEvent } from './notifications.interface';
import type { WorkNotification } from './notifications.types';
import { NotificationStreamsService } from './notification-streams.service';
import { NotificationMutesUtils } from './utils/notification-mutes.utils';

// What a person's Runner apps are told, of every tenant of theirs, each named (D175), filtered by
// the person's mutes (D161, D179): a notification of a kind they muted is not sent, nor one of a
// membership no longer theirs (a deactivation), and a stream that opens begins with the count
// of what waits for them in each tenant, when something does — read from the state as it
// is, nothing replayed.
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');

  constructor(
    private readonly streams: NotificationStreamsService,
    private readonly settings: SettingsService,
    private readonly humanActions: HumanActionsService,
    private readonly permissionRequests: PermissionRequestQueriesService,
    private readonly owners: RunnerOwnersService,
    private readonly tenants: TenantsService,
    private readonly mapper: NotificationMapper,
    private readonly mutes: NotificationMutesUtils,
    private readonly optional: OptionalUtils,
    private readonly errors: ErrorUtils,
  ) {}

  // A stream of the person's, its summaries first: told to this stream alone, never to their other
  // machines'. A summary that cannot be read is left out, the stream kept.
  open(runner: PairedRunnerRef): Observable<NotificationStreamEvent> {
    const summary = defer(() => from(this.waitingOf(runner.userId))).pipe(
      mergeMap((notifications) => from(notifications)),
      catchError((error: unknown) => {
        this.logger.warn(`No summary of what waits: ${this.errors.messageOf(error)}`);
        return EMPTY;
      }),
    );
    return this.streams.open(runner, summary);
  }

  // To each open stream of the member's person, named with its tenant, unless they muted its kind or
  // the membership is no longer theirs.
  async tell(owner: OwnerRef, notification: WorkNotification): Promise<void> {
    const userId = await this.owners.userOf(owner);
    const [mutes, present, tenant] = await Promise.all([
      this.settings.mutesOf(userId),
      this.owners.ownersOf(userId),
      this.tenants.workTenantOf(owner),
    ]);
    const shown =
      this.mutes.shown(mutes, notification.kind) &&
      present.some((one) => one.memberId === owner.memberId);
    this.optional
      .itemsWhen(shown, [notification])
      .forEach((told) => this.streams.push(userId, this.mapper.toldIn(told, tenant)));
  }

  // What waits for the person in each tenant of theirs, one summary per tenant with something waiting.
  private async waitingOf(userId: string): Promise<Notification[]> {
    const mutes = await this.settings.mutesOf(userId);
    const summaries: Notification[][] = [];
    for (const owner of await this.owners.ownersOf(userId)) {
      const [openActions, pendingRequests, tenant] = await Promise.all([
        this.humanActions.countOpen(owner),
        this.permissionRequests.countPending(owner),
        this.tenants.workTenantOf(owner),
      ]);
      const count = this.mutes.waitingOf({ mutes, openActions, pendingRequests });
      summaries.push(
        this.optional
          .itemsWhen(count > 0, [count])
          .map((waiting) => this.mapper.toldIn(this.mapper.ofWaiting(waiting), tenant)),
      );
    }
    return summaries.flat();
  }
}
