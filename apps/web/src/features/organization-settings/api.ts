import type {
  UpdateTenantSettingsBody,
  TenantSettingsView,
} from '@tillerly/contracts/tenant-settings/tenant-settings.types';
import { http } from '@/lib/http/client';

export const getOrganizationSettings = () => http.get<TenantSettingsView>('/organization/settings');

// An organization admin's (D119): any other member is refused.
export const updateOrganizationSettings = (body: UpdateTenantSettingsBody) =>
  http.patch<TenantSettingsView>('/organization/settings', body);
