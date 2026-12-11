import { RUNNER_ROUTES } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { notificationMutesSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { NotificationsService } from './notifications.service';
import { RUNNER_BASE } from './runner.constants';

// The Runner app's notifications (D158, D161): its stream, with its Runner's token, and the person's
// mutes, read and replaced whole.
export class NotificationsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly notifications: NotificationsService,
  ) {}

  routes(): readonly FakeRoute[] {
    const mutes = `${RUNNER_BASE}/${RUNNER_ROUTES.notificationMutes}`;
    return [
      this.define.stream(
        `GET ${RUNNER_BASE}/${RUNNER_ROUTES.notifications}`,
        'runner',
        (call, response) => this.notifications.open(call.runner().userId, response),
      ),
      this.define.json(`GET ${mutes}`, notificationMutesSchema, { caller: 'runner' }, (call) =>
        this.notifications.mutesOf(call.runner().userId),
      ),
      this.define.json(
        `PUT ${mutes}`,
        notificationMutesSchema,
        { caller: 'runner', body: notificationMutesSchema },
        (call) => this.notifications.saveMutes(call.runner().userId, call.body),
      ),
    ];
  }
}
