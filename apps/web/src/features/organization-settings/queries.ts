import { useQuery } from '@tanstack/react-query';
import { useWrite } from '@/lib/query/use-write';
import { getOrganizationSettings, updateOrganizationSettings } from './api';
import { organizationSettingsKeys } from './keys';

// The settings of the tenant shown (D119): read when Settings › Organization opens, and a new log
// retention written.
//
// Read when the page opens, never polled: only an admin changes them, and rarely.
export const useOrganizationSettings = () =>
  useQuery({ queryKey: organizationSettingsKeys.all, queryFn: getOrganizationSettings });

// A new log retention changes the settings alone: the logs it deletes go within the hour, with the
// loop (D119), and a session's page reads its own when it opens.
export const useUpdateOrganizationSettings = () =>
  useWrite(updateOrganizationSettings, [organizationSettingsKeys.all]);
