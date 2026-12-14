import { pageOf } from '@/lib/pages/page';
import { HarnessPage } from './HarnessPage';
import { HARNESS_PATH } from '@/lib/pages/paths/harness';

// The Harness page as the frame mounts it: a section of Settings, Settings › Harness, at its path.
export const HARNESS_PAGE = pageOf(
  { path: HARNESS_PATH, place: 'settings', section: 'settings.harness' },
  () => <HarnessPage />,
);
