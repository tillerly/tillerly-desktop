import type { ParseKeys } from 'i18next';
import type { LucideIcon } from 'lucide-react';
import { pagesIn, type PageDescriptor } from '@/lib/pages/page';
import { ROOT_PATH } from '@/lib/pages/paths';
import { PAGES } from '../pages';

// The entries of the panel's header (D116), read off its pages, and the one the address is under,
// which the header marks.
//
// An entry of the panel's header: where it leads, its words and its icon.
export interface NavItem {
  to: string;
  label: ParseKeys<'shell'>;
  icon: LucideIcon;
}

const navItemsOf = ({ path, nav }: PageDescriptor): NavItem[] =>
  nav === undefined ? [] : [{ to: path, label: nav.label, icon: nav.icon }];

// The panel's header (D116): its pages that have an entry, in the order of PAGES —
// Organizations, then Prompt blocks.
export const PANEL_NAV: readonly NavItem[] = pagesIn(PAGES, 'panel').flatMap(navItemsOf);

// Whether the address is the entry's page or under it; the root, the organizations, holds every
// address of the panel.
const isUnder = (pathname: string, to: string): boolean =>
  to === ROOT_PATH || pathname === to || pathname.startsWith(`${to}/`);

const deeper = (best: NavItem | null, item: NavItem): NavItem =>
  best !== null && best.to.length >= item.to.length ? best : item;

// The entry the address is under, the deepest one: an organization's registry is under the
// organizations, Prompt blocks takes its own.
export const activeEntryOf = (pathname: string, items: readonly NavItem[]): NavItem | null =>
  items.filter((item) => isUnder(pathname, item.to)).reduce<NavItem | null>(deeper, null);
