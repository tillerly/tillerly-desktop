import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { worktreeRouteSchema } from '@/lib/pages/route-params';
import { RUNNER_PATH, RUNNER_WORKTREE_ROUTE } from '@/lib/pages/paths/runner';
import { RunnerPage } from './RunnerPage';

// The pages of Settings › Runner as the router declares them: the Runner's own, and the same page
// with a worktree chosen in its URL.
//
// Settings › Runner: before the harness, which is checked through it. No worktree is chosen: they
// come from the Runner, late or never.
export const RUNNER_PAGE = pageOf(
  { path: RUNNER_PATH, place: 'settings', section: 'settings.runner' },
  () => <RunnerPage worktreeId={null} />,
);

// A worktree chosen on Settings › Runner, in the URL, shown beside the others: the same
// page for each, so that the main pane keeps its scroll.
export const RUNNER_WORKTREE_PAGE = parsedPageOf(
  { path: RUNNER_WORKTREE_ROUTE, place: 'settings' },
  worktreeRouteSchema,
  ({ id }) => <RunnerPage worktreeId={id} />,
);
