import { queuedRunViewSchema } from '@tillerly/contracts/runs/runs.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { CONTROL_PATH } from './control.constants';
import type { ControlService } from './control.service';
import type { DesktopMinimumService } from '../desktop-versions/desktop-minimum.service';
import { controlDesktopMinimumBodySchema, controlJobBodySchema } from './control.validators';

// The fake's control, as the fake vendors' (e2e/vendors): what a test sets and resets through — the
// example again, the minimum version of Tillerly Desktop, a session started for a person —, never a
// route of the API. Reached by anyone who reaches 127.0.0.1.
export class ControlRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly control: ControlService,
    private readonly reset: () => void,
    private readonly desktopMinimum: DesktopMinimumService,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      // The example again, as at the start: every write, sign-in and pairing forgotten.
      this.define.empty(`POST ${CONTROL_PATH}/reset`, { caller: 'anyone' }, () => this.reset()),
      // The minimum version of Tillerly Desktop from now on: under it, 426 UPDATE_REQUIRED.
      this.define.empty(
        `POST ${CONTROL_PATH}/desktop-minimum`,
        { caller: 'anyone', body: controlDesktopMinimumBodySchema },
        (call) => this.desktopMinimum.set(call.body.minimum),
      ),
      // A session started for a person, as the dashboard starts one (D172): its run queued, its job
      // sent to their Runner when it is connected, at its hello else.
      this.define.json(
        `POST ${CONTROL_PATH}/jobs`,
        queuedRunViewSchema,
        { caller: 'anyone', body: controlJobBodySchema },
        (call) => this.control.startJob(call.body),
      ),
    ];
  }
}
