import { pageOf } from '@/lib/pages/page';
import { OrganizationSettingsPage } from './OrganizationSettingsPage';
import { ORGANIZATION_SETTINGS_PATH } from '@/lib/pages/paths/organization-settings';

// Settings › Organization (D119): the organization's settings, after its people.
export const ORGANIZATION_SETTINGS_PAGE = pageOf(
  { path: ORGANIZATION_SETTINGS_PATH, place: 'settings', section: 'settings.organization' },
  () => <OrganizationSettingsPage />,
);
