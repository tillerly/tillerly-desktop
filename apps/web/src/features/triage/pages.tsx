import { ScanSearchIcon } from 'lucide-react';
import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { TRIAGE_PATH, TRIAGE_RUN_ROUTE } from '@/lib/pages/paths/triage';
import { TriagePage } from './TriagePage';

// The Triage page, in the sidebar: the triage finds the bugs the Builder starts. It shows the newest
// triage beside the projects.
export const TRIAGE_PAGE = pageOf(
  {
    path: TRIAGE_PATH,
    place: 'frame',
    nav: { label: 'nav.triage', icon: ScanSearchIcon, badge: null },
  },
  () => <TriagePage id={null} />,
);

// A triage chosen on Triage, in the URL: drawn again for each, so that a narrow window
// opens its sheet.
export const TRIAGE_RUN_PAGE = parsedPageOf(
  { path: TRIAGE_RUN_ROUTE, place: 'frame' },
  idRouteSchema,
  ({ id }) => <TriagePage key={id} id={id} />,
);
