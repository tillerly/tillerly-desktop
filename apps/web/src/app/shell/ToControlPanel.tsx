import { useEffect } from 'react';
import { CONTROL_PANEL_PATH } from '@/lib/pages/control-panel';
import { replaceWholePage } from '@/lib/pages/whole-page';
import { Loading } from '@tillerly/ui/molecules/Loading';

// A super admin is never a member (D116): the dashboard has nothing of theirs, and their place is the
// control panel (D116), an application of its own under /admin at this origin (D178) — so the whole
// page goes there, not the dashboard's router.
export const ToControlPanel = () => {
  useEffect(() => {
    replaceWholePage(CONTROL_PANEL_PATH);
  }, []);
  return <Loading />;
};
