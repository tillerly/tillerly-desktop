import { pageOf } from '@/lib/pages/page';
import { HarnessPage } from './HarnessPage';
import { HARNESS_PATH } from './paths';

// Settings › Harness.
export const HARNESS_PAGE = pageOf(
  { path: HARNESS_PATH, place: 'settings', section: 'settings.harness' },
  () => <HarnessPage />,
);
