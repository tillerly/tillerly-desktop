import { ResumeButton } from '@/features/my-runner';
import { AlertList, type AlertActions, urgentAlertsOf, useAlerts } from '@/features/overview';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';

// The place of one alert's row while the alerts are first read: the page under it moves at most once,
// when there is none or more than one.
const AlertsLoading = () => (
  <div aria-hidden="true" className="flex items-center border-b px-6 py-2.5 text-sm">
    <Skeleton className="h-[1lh] w-96 max-w-full" />
  </div>
);

// What an alert's row does itself (D204): Resume, for the sessions the person's pause holds.
const ACTIONS: AlertActions = { resume: ResumeButton };

// What blocks the agents, above every page: its place kept while the alerts are first read; nothing
// when they cannot be.
export const AlertBanner = () => {
  const alerts = useAlerts();
  if (alerts.isPending) {
    return <AlertsLoading />;
  }
  if (!alerts.data) {
    return null;
  }
  const urgent = urgentAlertsOf(alerts.data);
  if (urgent.length === 0) {
    return null;
  }
  return <AlertList alerts={urgent} actions={ACTIONS} />;
};
