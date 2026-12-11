import { useTranslation } from 'react-i18next';
import { useManagesTenant } from '@/features/members';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { Async } from '@tillerly/ui/organisms/Async';
import { useOrganizationSettings } from '../queries';
import { LogRetentionField } from './LogRetentionField';
import type { TenantSettingsView } from '@tillerly/contracts/tenant-settings/tenant-settings.types';

// The retention as the viewer may act on it: an organization admin chooses it, a member reads it.
const Retention = ({ settings }: { settings: TenantSettingsView }) => {
  const { t } = useTranslation('organizationSettings');
  const admin = useManagesTenant();
  if (!admin) {
    return <p className="text-sm">{t('retention.kept', { count: settings.logRetentionDays })}</p>;
  }
  return <LogRetentionField days={settings.logRetentionDays} />;
};

// The log retention (D119), a setting row of Settings › Organization: what goes, what stays,
// and for how long.
export const LogRetentionRow = () => {
  const { t } = useTranslation('organizationSettings');
  const settings = useOrganizationSettings();
  return (
    <SettingRow title={t('retention.title')} hint={t('retention.description')}>
      <Async query={settings}>{(read) => <Retention settings={read} />}</Async>
    </SettingRow>
  );
};
