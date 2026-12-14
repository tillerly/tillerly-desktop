import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { TEAM_MEMBER_ROUTE, TEAMS_PATH } from '@/lib/pages/paths/teams';
import { TeamsPage } from './TeamsPage';

// Settings › Teams: the organization's people, the one section a member of no team reaches (D51).
// No member is chosen: the first shown is.
export const TEAMS_PAGE = pageOf(
  { path: TEAMS_PATH, place: 'settings', section: 'settings.teams' },
  () => <TeamsPage memberId={null} />,
);

// A member chosen on Settings › Teams, in the URL, shown beside the others: the same page
// for each, so that the main pane keeps its scroll.
export const TEAM_MEMBER_PAGE = parsedPageOf(
  { path: TEAM_MEMBER_ROUTE, place: 'settings' },
  idRouteSchema,
  ({ id }) => <TeamsPage memberId={id} />,
);
