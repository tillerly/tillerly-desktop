import { ShieldIcon } from 'lucide-react';
import { pageOf } from '@/lib/pages/page';
import { PoliciesPage } from './PoliciesPage';
import { POLICIES_PATH } from '@/lib/pages/paths/policies';

// Policies, in the sidebar after Outcomes (D153, D156).
export const POLICIES_PAGE = pageOf(
  {
    path: POLICIES_PATH,
    place: 'frame',
    nav: { label: 'nav.policies', icon: ShieldIcon, badge: null },
  },
  () => <PoliciesPage />,
);
