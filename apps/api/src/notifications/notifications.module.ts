import { Module } from '@nestjs/common';
import { PermissionRequestsModule } from '../permission-requests/permission-requests.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { TenantsModule } from '../tenants/tenants.module';
import { WorkModule } from '../work/work.module';
import { NotificationMapper } from './notification.mapper';
import { NotificationStreamsService } from './notification-streams.service';
import { NotificationMutesController } from './notification-mutes.controller';
import { NotificationsController } from './notifications.controller';
import { NotificationsListener } from './notifications.listener';
import { NotificationsService } from './notifications.service';
import { NotificationMutesUtils } from './utils/notification-mutes.utils';
import { NotificationTitleUtils } from './utils/notification-title.utils';
import { ToldEventsUtils } from './utils/told-events.utils';

// What waits for a member, told to their person's Runner app (D158, D175): the listener of the facts of
// the other contexts, the people's open streams and the route that opens one, filtered by the person's
// mutes, and the routes that read and write those (D161) — kept by Settings, which owns user_settings
// (D179): it writes no table.
@Module({
  imports: [PermissionRequestsModule, RunnersModule, RunsModule, TenantsModule, WorkModule],
  controllers: [NotificationsController, NotificationMutesController],
  providers: [
    NotificationsListener,
    NotificationsService,
    NotificationMutesUtils,
    NotificationStreamsService,
    NotificationMapper,
    NotificationTitleUtils,
    ToldEventsUtils,
  ],
})
export class NotificationsModule {}
