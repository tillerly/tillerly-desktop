import { BuilderBuilders } from '../builder/builder.builders';
import { BuilderRoutes } from '../builder/builder.routes';
import { BuilderService } from '../builder/builder.service';
import { FiltersUtils } from '../common/utils/filters.utils';
import { RowsUtils } from '../common/utils/rows.utils';
import { TimeUtils } from '../common/utils/time.utils';
import type { FakeDependencies } from '../fake-control-plane.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import { PermissionRequestsBuilders } from '../permission-requests/permission-requests.builders';
import { PermissionRequestsRoutes } from '../permission-requests/permission-requests.routes';
import { PermissionRequestsService } from '../permission-requests/permission-requests.service';
import { ReassignBuilders } from '../reassign/reassign.builders';
import { ReassignUtils } from '../reassign/utils/reassign.utils';
import { WorkBuilders } from '../work/work.builders';
import { WorkRoutes } from '../work/work.routes';
import { WorkService } from '../work/work.service';
import { PlansBuilders } from './plans.builders';
import { PlansRoutes } from './plans.routes';
import { PlansService } from './plans.service';

// Planning, the Builder, Work, the Permission requests and Reassign: their builders, their state in
// the world by tenant, their services and their routes, built once by the composition root.
export const plansRouteGroups = (deps: FakeDependencies): RouteGroup[] => {
  const rows = new RowsUtils();
  const time = new TimeUtils();
  const reassign = new ReassignUtils();
  const filters = new FiltersUtils();
  const plansBuilders = new PlansBuilders(time, reassign);
  const plans = new PlansService(
    deps.world,
    deps.world.storeOf((seed) => plansBuilders.stateOf(seed)),
    plansBuilders,
    rows,
    deps.sessions,
    new ReassignBuilders(deps.world),
  );
  const builderBuilders = new BuilderBuilders(plansBuilders, time, reassign);
  const builder = new BuilderService(
    deps.world,
    deps.world.storeOf((seed) => builderBuilders.stateOf(seed)),
    builderBuilders,
    rows,
    plans,
    deps.sessions,
  );
  const workBuilders = new WorkBuilders(plansBuilders, time);
  const work = new WorkService(
    deps.world,
    deps.world.storeOf((seed) => workBuilders.stateOf(seed)),
    rows,
    deps.sessions,
    filters,
  );
  const requestsBuilders = new PermissionRequestsBuilders(time);
  const requests = new PermissionRequestsService(
    deps.world,
    deps.world.storeOf((seed) => requestsBuilders.stateOf(seed)),
    requestsBuilders,
    deps.runnerEvents,
    deps.runs,
    filters,
  );
  return [
    new PlansRoutes(deps.define, plans),
    new BuilderRoutes(deps.define, builder),
    new WorkRoutes(deps.define, work),
    new PermissionRequestsRoutes(deps.define, requests),
  ];
};
