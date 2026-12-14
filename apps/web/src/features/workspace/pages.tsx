import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { FirstProjectRedirect } from './components/FirstProjectRedirect';
import { PROJECT_ROUTE, PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { ProjectsPage } from './ProjectsPage';

// Settings › Projects, the first section: the first start fills it first. It goes to the first
// project.
export const PROJECTS_PAGE = pageOf(
  { path: PROJECTS_PATH, place: 'settings', section: 'settings.projects' },
  () => <FirstProjectRedirect />,
);

// A project chosen on Projects, in the URL, configured beside the others: the same page
// for each, so that the main pane keeps its scroll.
export const PROJECT_PAGE = parsedPageOf(
  { path: PROJECT_ROUTE, place: 'settings' },
  idRouteSchema,
  ({ id }) => <ProjectsPage id={id} />,
);
