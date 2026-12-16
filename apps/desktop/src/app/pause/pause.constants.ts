import { MY_RUNNER, RUNNERS_PATH } from '@tillerly/contracts/runners/runners.constants';
import { PAUSE_PATH } from '@tillerly/contracts/runs/pause/pause.constants';
import { API_PREFIX } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { ForwardedRoute } from '../dashboard/dashboard.interface';

// The person's sessions paused and resumed from the tray (D204): the API's routes it asks, out of the
// tenant's mount as the person's own are — whether they are paused, and the choice itself.
export const MACHINE_ROUTE: ForwardedRoute = {
  method: 'GET',
  path: `/${API_PREFIX}/${RUNNERS_PATH}/${MY_RUNNER}`,
};
export const PAUSE_ROUTE: ForwardedRoute = { method: 'PUT', path: `/${API_PREFIX}/${PAUSE_PATH}` };
