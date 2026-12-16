import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { worktreeRouteSchema } from '@/lib/pages/route-params';
import { WORKTREE_ROUTE, WORKTREES_PATH } from '@/lib/pages/paths/worktrees';
import { WorktreesPage } from './WorktreesPage';

// The pages of Settings › Worktrees as the router declares them: the list, no worktree chosen — they come
// from the machine, late or never —, and the same page with one chosen in its URL, so that the main pane
// keeps its scroll.
export const WORKTREES_PAGE = pageOf(
  { path: WORKTREES_PATH, place: 'settings', section: 'settings.worktrees' },
  () => <WorktreesPage worktreeId={null} />,
);

export const WORKTREE_PAGE = parsedPageOf(
  { path: WORKTREE_ROUTE, place: 'settings' },
  worktreeRouteSchema,
  ({ id }) => <WorktreesPage worktreeId={id} />,
);
