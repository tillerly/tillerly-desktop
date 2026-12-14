import { SlidersHorizontalIcon, type LucideIcon } from 'lucide-react';
import type { ParseKeys } from 'i18next';
import type { Access } from '@/features/members';
import { TEAMS_PATH } from '@/lib/pages/paths/teams';
import { WORK_PATH } from '@/lib/pages/paths/delivery';
import { pagesIn, type NavBadge, type PageDescriptor } from '@/lib/pages/page';
import { ROOT_PATH, SETTINGS_PATH } from '@/lib/pages/paths/frame';
import { PAGES } from '../pages';

// The sidebar's navigation (D51, D138): its entries — the pages of the frame that have one, in the
// order of PAGES, then Settings —, what each access is offered and reaches, where the root opens, and
// when an entry is lit.
export interface NavItem {
  to: string;
  label: ParseKeys<'shell'>;
  icon: LucideIcon;
  badge: NavBadge | null;
}

const navItemsOf = ({ path, nav }: PageDescriptor): NavItem[] =>
  nav === undefined ? [] : [{ to: path, label: nav.label, icon: nav.icon, badge: nav.badge }];

// The one entry for what is set once: Settings, whose sections are pages of their features.
const SETTINGS_ITEM: NavItem = {
  to: SETTINGS_PATH,
  label: 'nav.settings',
  icon: SlidersHorizontalIcon,
  badge: null,
};

// The pages of the frame that have an entry, in the order of PAGES, then Settings (documents/plans/
// settings.md): Work, the Builder, the Plans, the Triage (D138).
export const NAV: readonly NavItem[] = pagesIn(PAGES, 'frame')
  .flatMap(navItemsOf)
  .concat(SETTINGS_ITEM);

export const HOME = WORK_PATH;

// Where the root opens, for each access (D51): the work from a team, the teams from none. A person
// of no organization sees no page of the frame.
export const HOME_OF: Record<Access, string> = {
  team: HOME,
  organization: TEAMS_PATH,
  none: HOME,
  personal: HOME,
};

// What the sidebar offers each access (D51): the work, from a team; the organization's people
// only, to a member of no team, who works from none; nothing to a person of no organization, who
// sees no sidebar.
export const NAV_OF: Record<Access, readonly NavItem[]> = {
  team: NAV,
  organization: [
    { to: TEAMS_PATH, label: SETTINGS_ITEM.label, icon: SETTINGS_ITEM.icon, badge: null },
  ],
  none: [],
  personal: NAV,
};

// An entry is active on its page and below it; the page is read without its tenant (pagePathOf).
export const isActive = (pathname: string, to: string): boolean =>
  pathname === to || pathname.startsWith(`${to}/`);

// The paths that only send on to a page: the root, and Settings, which opens on its first section.
const REDIRECTS: readonly string[] = [ROOT_PATH, SETTINGS_PATH];

// The pages each access reaches: a member of no team, only the teams, and the paths that send
// them there.
export const REACHES: Record<Access, (pathname: string) => boolean> = {
  team: () => true,
  organization: (pathname) => REDIRECTS.includes(pathname) || isActive(pathname, TEAMS_PATH),
  none: () => false,
  // Their own tenant has no teams: every page of the work, none of an organization's people.
  personal: (pathname) => !isActive(pathname, TEAMS_PATH),
};
