import type { Alert } from '@tillerly/contracts/overview/overview.types';
import type { Access } from '@/features/members';
import { urgentAlertsOf, useAlerts } from '@/features/overview';

const useUrgentAlerts = (): readonly Alert[] | undefined => {
  const alerts = useAlerts();
  return alerts.data === undefined ? undefined : urgentAlertsOf(alerts.data);
};

const useNoAlerts = (): readonly Alert[] | undefined => undefined;

const ALERTS_OF: Record<Access, () => readonly Alert[] | undefined> = {
  team: useUrgentAlerts,
  organization: useNoAlerts,
  none: useNoAlerts,
  personal: useUrgentAlerts,
};

// What blocks the agents, which marks the sections of Settings in the sidebar and in its menu (D218):
// read only by a member of a team (D51), one of no team runs none.
export const useSectionAlerts = (access: Access): readonly Alert[] | undefined =>
  ALERTS_OF[access]();
