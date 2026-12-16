import { pageOf } from '@/lib/pages/page';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { RunnerPage } from './RunnerPage';

// Settings › This machine as the router declares it (D206): before the harness, which is checked through
// it.
export const RUNNER_PAGE = pageOf(
  { path: RUNNER_PATH, place: 'settings', section: 'settings.runner' },
  () => <RunnerPage />,
);
