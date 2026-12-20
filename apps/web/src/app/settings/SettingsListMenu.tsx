import type { Alert } from '@tillerly/contracts/overview/overview.types';
import type { MeView } from '@tillerly/contracts/members/members.types';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useMe, type Access } from '@/features/members';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { Async } from '@tillerly/ui/organisms/Async';
import {
  ListMenuContent,
  ListMenuGroup,
  ListMenuRow,
  ListMenuSkeleton,
} from '@tillerly/ui/organisms/ListMenu';
import { settingsGroupLabelOf } from './labels';
import { useSectionAlerts } from './section-alerts';
import { sectionMarkOf } from './section-marks';
import { settingsGroupsOf } from './sections';
import { SectionMark } from './SettingsSectionList';

interface GroupsProps {
  access: Access;
  me: MeView;
  alerts: readonly Alert[] | undefined;
}

// Each group under its heading, each section a link that opens it, marked as in the list.
const Groups = ({ access, me, alerts }: GroupsProps) => {
  const { t } = useTranslation('shell');
  return settingsGroupsOf(access, me.entitlements).map(({ group, sections }) => (
    <ListMenuGroup key={group} title={settingsGroupLabelOf(group, me)}>
      {sections.map((section) => (
        <ListMenuRow key={section.to}>
          <NavLink to={inShownTenant(section.to)}>
            <span>{t(section.label)}</span>
            <SectionMark state={sectionMarkOf(alerts, section.to)} />
          </NavLink>
        </ListMenuRow>
      ))}
    </ListMenuGroup>
  ));
};

// Settings' list in a menu, the sidebar collapsed to its icons (D218): the sections the person reaches,
// **You**, then the organization's, named after it, each a link that opens it, one that holds what
// blocks the agents with its glyph. The list's own reads.
export const SettingsListMenu = ({ access }: { access: Access }) => {
  const { t } = useTranslation('shell');
  const me = useMe();
  const alerts = useSectionAlerts(access);
  return (
    <ListMenuContent title={t('settings.label')}>
      <Async query={me} loading={<ListMenuSkeleton />}>
        {(viewer) => <Groups access={access} me={viewer} alerts={alerts} />}
      </Async>
    </ListMenuContent>
  );
};
