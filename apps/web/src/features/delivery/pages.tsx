import { InboxIcon } from 'lucide-react';
import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { WORK_ACTION_ROUTE, WORK_PATH } from '@/lib/pages/paths/delivery';
import { WorkPage } from './WorkPage';

// Work: the home, first in the sidebar, with the count of the open human actions beside it. It
// shows the first open human action.
export const WORK_PAGE = pageOf(
  {
    path: WORK_PATH,
    place: 'frame',
    nav: { label: 'nav.work', icon: InboxIcon, badge: 'openHumanActions' },
  },
  () => <WorkPage id={null} />,
);

// A human action chosen on Work, in the URL.
export const WORK_ACTION_PAGE = parsedPageOf(
  { path: WORK_ACTION_ROUTE, place: 'frame' },
  idRouteSchema,
  ({ id }) => <WorkPage id={id} />,
);
