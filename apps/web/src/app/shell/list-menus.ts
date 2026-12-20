import type { ComponentType } from 'react';
import { matchPath } from 'react-router';
import { BuilderListMenu } from '@/features/builder';
import { AgentListMenu } from '@/features/delivery';
import type { Access } from '@/features/members';
import { PlansListMenu } from '@/features/plans';
import { PromptsListMenu } from '@/features/prompts';
import { RunsListMenu } from '@/features/runs';
import { TriageListMenu } from '@/features/triage';
import { BUILDER_PATH, BUILDER_START_PATH } from '@/lib/pages/paths/builder';
import { WORK_PATH } from '@/lib/pages/paths/delivery';
import { SETTINGS_PATH } from '@/lib/pages/paths/frame';
import { PLANS_PATH } from '@/lib/pages/paths/plans';
import { PROMPTS_PATH } from '@/lib/pages/paths/prompts';
import { RUN_ROUTE } from '@/lib/pages/paths/runs';
import { TEAMS_PATH } from '@/lib/pages/paths/teams';
import { TRIAGE_PATH } from '@/lib/pages/paths/triage';
import { useSidebar } from '@tillerly/ui/atoms/sidebar';
import { SettingsListMenu } from '../settings/SettingsListMenu';
import type { SidebarPlace } from './lit-place';
import { isActive } from './nav';

// The sidebar collapsed to its icons (D218): the entry lit, when the open sidebar shows a list on the
// page open, opens that list in a menu beside it; every other entry goes to its page in one click. On
// a session's page the entry lit is the one its work belongs to (lit-place.ts), and its list the
// sessions beside it.
//
// The menu of a page's list, rendered inside the menu's root: it is told what the person reaches.
export type ListMenu = ComponentType<{ access: Access }>;

interface ListMenuEntry {
  menu: ListMenu;
  // The pages where the open sidebar shows the list: the Builder's but Start Workflow's, whose
  // filters stay out of the menu.
  shows: (pathname: string) => boolean;
}

const onPagesOf =
  (to: string) =>
  (pathname: string): boolean =>
    isActive(pathname, to);

const isSessionPage = (pathname: string): boolean => matchPath(RUN_ROUTE, pathname) !== null;

// Each entry whose page has a list, by the path it goes to. A member of no team reaches only the
// teams, under Settings' entry (NAV_OF).
const LIST_MENUS: ReadonlyMap<string, ListMenuEntry> = new Map([
  [WORK_PATH, { menu: AgentListMenu, shows: onPagesOf(WORK_PATH) }],
  [
    BUILDER_PATH,
    {
      menu: BuilderListMenu,
      shows: (pathname: string) =>
        isActive(pathname, BUILDER_PATH) && !isActive(pathname, BUILDER_START_PATH),
    },
  ],
  [PLANS_PATH, { menu: PlansListMenu, shows: onPagesOf(PLANS_PATH) }],
  [TRIAGE_PATH, { menu: TriageListMenu, shows: onPagesOf(TRIAGE_PATH) }],
  [PROMPTS_PATH, { menu: PromptsListMenu, shows: onPagesOf(PROMPTS_PATH) }],
  [SETTINGS_PATH, { menu: SettingsListMenu, shows: onPagesOf(SETTINGS_PATH) }],
  [TEAMS_PATH, { menu: SettingsListMenu, shows: onPagesOf(TEAMS_PATH) }],
]);

const SESSIONS: ListMenuEntry = { menu: RunsListMenu, shows: isSessionPage };

// On a session's page, the entries it may light that have its list: its plan's, its Builder ticket's
// or its triage's. One lit on Work is a session of none of them, which has no list.
const SESSION_MENUS: ReadonlyMap<string, ListMenuEntry> = new Map([
  [BUILDER_PATH, SESSIONS],
  [PLANS_PATH, SESSIONS],
  [TRIAGE_PATH, SESSIONS],
]);

const entryOf = (to: string, pathname: string): ListMenuEntry | undefined =>
  (isSessionPage(pathname) ? SESSION_MENUS : LIST_MENUS).get(to);

// The menu an entry opens: its list's while it is lit, the open sidebar shows that list on the page
// open, and the sidebar is collapsed to its icons; none otherwise, and the entry goes to its page.
export const listMenuOf = (
  to: string,
  place: SidebarPlace,
  collapsed: boolean,
): ListMenu | null => {
  const entry = entryOf(to, place.pathname);
  if (
    !collapsed ||
    entry === undefined ||
    !entry.shows(place.pathname) ||
    !isActive(place.lit, to)
  ) {
    return null;
  }
  return entry.menu;
};

// The same, with the sidebar as it is now: collapsed to its icons on a wide window; under 768 px it is a
// sheet, open whole.
export const useListMenu = (to: string, place: SidebarPlace): ListMenu | null => {
  const { state, isMobile } = useSidebar();
  return listMenuOf(to, place, state === 'collapsed' && !isMobile);
};
