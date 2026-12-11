import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Subscription } from 'rxjs';
import { PERMISSION_REQUESTS_CAPABILITY } from '@tillerly/runner/protocol/policies/policies.constants';
import { ErrorUtils } from '../common/utils/error.utils';
import { DomainEventsService } from '../domain-events/domain-events.service';
import { RunnerChannelService } from '../runs/remote-runner/runner-channel.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { PermissionRequestsService } from './permission-requests.service';

// What the Permission requests hear of the other contexts: a run's end (RunFinished, appended
// for every end — finished, cancelled, interrupted), which closes what it left pending; and a member's
// Runner whose hello said it asks, which is sent again the answers to the runs it holds. A failure of
// the second is logged: the Runner's next hello sends them again.
@Injectable()
export class PermissionRequestsListener implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('PermissionRequestsListener');
  private readonly subscriptions = new Subscription();

  constructor(
    private readonly events: DomainEventsService,
    private readonly channel: RunnerChannelService,
    private readonly requests: PermissionRequestsService,
    private readonly errors: ErrorUtils,
  ) {}

  onModuleInit(): void {
    this.events.on('RunFinished', ({ tenantId, event }) =>
      this.requests.closeOfRun({ tenantId }, event.payload.runId),
    );
    this.subscriptions.add(
      this.channel
        .arrivalsWith(PERMISSION_REQUESTS_CAPABILITY)
        .subscribe((owner) => void this.sendAgain(owner)),
    );
  }

  onModuleDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  private sendAgain(owner: OwnerRef): Promise<void> {
    return this.requests.sendAgain(owner).catch((error: unknown) => {
      this.logger.warn(
        `Could not send member ${owner.memberId}'s answers again: ${this.errors.messageOf(error)}`,
      );
    });
  }
}
