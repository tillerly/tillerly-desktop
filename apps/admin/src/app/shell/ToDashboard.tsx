import { useEffect } from 'react';
import { DASHBOARD_ROOT } from '@/lib/pages/paths';
import { replaceWholePage } from '@/lib/pages/whole-page';
import { Loading } from '@tillerly/ui/molecules/Loading';

// Someone signed in who is no super admin (D116): the panel is not theirs, and the API would refuse
// them NOT_A_SUPER_ADMIN. They are sent to the dashboard's root, which opens on what they reach (D51)
// — another application at the same origin, so the whole page goes, not the panel's router.
export const ToDashboard = () => {
  useEffect(() => {
    replaceWholePage(DASHBOARD_ROOT);
  }, []);
  return <Loading />;
};
