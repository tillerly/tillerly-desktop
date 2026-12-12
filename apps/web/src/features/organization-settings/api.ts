import type {
  UpdateTenantSettingsBody,
  TenantSettingsView,
} from '@tillerly/contracts/tenant-settings/tenant-settings.types';
import { http } from '@/lib/http/client';

// The two endpoints of Settings › Organization (D119), typed by the API's contract: the tenant's
// settings, and their change.
export const getOrganizationSettings = () => http.get<TenantSettingsView>('/settings');

// An organization admin's (D119): any other member is refused.
export const updateOrganizationSettings = (body: UpdateTenantSettingsBody) =>
  http.patch<TenantSettingsView>('/settings', body);
