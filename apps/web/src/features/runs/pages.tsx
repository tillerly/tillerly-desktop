import { parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { RUN_ROUTE } from '@/lib/pages/paths/runs';
import { RunPage } from './RunPage';

// The page of a session: the sidebar has no entry for it.
export const RUN_PAGE = parsedPageOf(
  { path: RUN_ROUTE, place: 'frame' },
  idRouteSchema,
  ({ id }) => <RunPage id={id} />,
);
