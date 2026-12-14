import { MapIcon } from 'lucide-react';
import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { NewPlanPage } from './NewPlanPage';
import { NEW_PLAN_PATH, PLAN_ROUTE, PLANS_PATH } from '@/lib/pages/paths/plans';
import { PlanPage } from './PlanPage';
import { PlansPage } from './PlansPage';

// The plans, in the sidebar: /plans opens the first that needs the member (D146).
export const PLANS_PAGE = pageOf(
  { path: PLANS_PATH, place: 'frame', nav: { label: 'nav.plans', icon: MapIcon, badge: null } },
  () => <PlansPage />,
);

// The form of a new plan, a route of its own (D146): the router ranks it before a plan's id.
export const NEW_PLAN_PAGE = pageOf({ path: NEW_PLAN_PATH, place: 'frame' }, () => <NewPlanPage />);

export const PLAN_PAGE = parsedPageOf(
  { path: PLAN_ROUTE, place: 'frame' },
  idRouteSchema,
  ({ id }) => <PlanPage id={id} />,
);
