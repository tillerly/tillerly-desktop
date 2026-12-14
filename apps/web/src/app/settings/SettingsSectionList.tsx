import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { organizationNameOf, useMe, type Access } from '@/features/members';
import { urgentAlertsOf, useAlerts } from '@/features/overview';
import { SETTINGS_PATH } from '@/lib/pages/paths/frame';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@tillerly/ui/atoms/sidebar';
import { Async } from '@tillerly/ui/organisms/Async';
import { StatusGlyph, type GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { isActive } from '../shell/nav';
import { sectionMarkOf } from './section-marks';
import { settingsGroupsOf, type SettingsGroup } from './sections';
import type { Alert } from '@tillerly/contracts/overview/overview.types';
import type { MeView } from '@tillerly/contracts/members/members.types';
import { inShownTenant, pagePathOf } from '@/lib/pages/tenant-paths';

// What blocks the agents, read only by a member of a team (D51): one of no team runs none.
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

// The glyph of a section that holds an alert, with the words a screen reader says instead of it.
const SectionMark = ({ state }: { state: GlyphState | null }) => {
  const { t } = useTranslation('shell');
  if (state === null) {
    return null;
  }
  return (
    <>
      <StatusGlyph state={state} /> <span className="sr-only">{t('settings.marked')}</span>
    </>
  );
};

interface GroupsProps {
  access: Access;
  me: MeView;
  alerts: readonly Alert[] | undefined;
  pathname: string;
}

const Groups = ({ access, me, alerts, pathname }: GroupsProps) => {
  const { t } = useTranslation('shell');
  const labelOf: Record<SettingsGroup, string> = {
    you: t('settings.you'),
    organization: organizationNameOf(me),
  };
  return (
    <nav aria-label={t('settings.label')} className="group-data-[collapsible=icon]:hidden">
      {settingsGroupsOf(access, me.entitlements).map(({ group, sections }) => (
        <SidebarGroup key={group}>
          <SidebarGroupLabel>{labelOf[group]}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {sections.map((section) => (
                <SidebarMenuItem key={section.to}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, section.to)}
                    className={SELECTED_ENTRY}
                  >
                    <NavLink to={inShownTenant(section.to)}>
                      <span>{t(section.label)}</span>
                      <SectionMark state={sectionMarkOf(alerts, section.to)} />
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </nav>
  );
};

// The list of Settings in the sidebar, under the navigation, while a section is open (D138):
// **You** — the member's own settings —, then the organization's, named after it. A section that
// holds what blocks the agents carries its glyph. Each section is a route of its own, so a reload, a
// link or Back keeps it.
export const SettingsSectionList = ({ access }: { access: Access }) => {
  const pathname = pagePathOf(useLocation().pathname);
  const me = useMe();
  const alerts = ALERTS_OF[access]();
  if (!isActive(pathname, SETTINGS_PATH)) {
    return null;
  }
  return (
    <Async query={me}>
      {(viewer) => <Groups access={access} me={viewer} alerts={alerts} pathname={pathname} />}
    </Async>
  );
};
