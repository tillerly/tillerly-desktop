import { ChartColumnIcon } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { pageOf } from '@/lib/pages/page';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { OUTCOMES_PATH } from '@/lib/pages/paths/outcomes';

// The page is loaded when it is opened: its charts (recharts) and its calendar are its own (D152).
const OutcomesPage = lazy(() =>
  import('./OutcomesPage').then((module) => ({ default: module.OutcomesPage })),
);

// Outcomes, in the sidebar after the Triage (D149): any scope the viewer reads, any days, in the URL.
export const OUTCOMES_PAGE = pageOf(
  {
    path: OUTCOMES_PATH,
    place: 'frame',
    nav: { label: 'nav.outcomes', icon: ChartColumnIcon, badge: null },
  },
  () => (
    <Suspense fallback={<Loading />}>
      <OutcomesPage />
    </Suspense>
  ),
);
