import { ChevronRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import type { Access } from '@/features/members';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { DropdownMenu, DropdownMenuTrigger } from '@tillerly/ui/atoms/dropdown-menu';
import { SidebarMenuButton, SidebarMenuItem } from '@tillerly/ui/atoms/sidebar';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { type ListMenu, useListMenu } from './list-menus';
import type { SidebarPlace } from './lit-place';
import { isActive, type NavItem } from './nav';
import { NavBadgeCount } from './NavBadgeCount';

interface EntryProps {
  item: NavItem;
  access: Access;
  place: SidebarPlace;
}

// An entry that goes to its page in one click, lit on it — and on a session's page whose work it
// holds (D218); its label a tooltip when the sidebar is collapsed to its icons.
const PageLink = ({ item, place }: Omit<EntryProps, 'access'>) => {
  const { t } = useTranslation('shell');
  return (
    <SidebarMenuButton
      asChild
      isActive={isActive(place.lit, item.to)}
      className={SELECTED_ENTRY}
      tooltip={t(item.label)}
    >
      <NavLink to={inShownTenant(item.to)}>
        <item.icon />
        <span>{t(item.label)}</span>
      </NavLink>
    </SidebarMenuButton>
  );
};

// The entry lit, the sidebar collapsed to its icons, whose list the open sidebar shows (D218): its icon, marked by a chevron, a button named "‹Page› list" that opens the list in a menu on
// its right; Escape closes it and gives the focus back to it. The menu is not modal, so that another
// entry is one click away while it is open.
const ListMenuEntry = ({ item, access, menu: Menu }: EntryProps & { menu: ListMenu }) => {
  const { t } = useTranslation('shell');
  const page = t(item.label);
  return (
    <DropdownMenu modal={false}>
      <SidebarMenuButton asChild isActive className={SELECTED_ENTRY} tooltip={page}>
        <DropdownMenuTrigger aria-label={t('listMenu.open', { page })} className="relative">
          <item.icon aria-hidden="true" />
          <ChevronRightIcon
            aria-hidden="true"
            className="absolute top-1/2 right-0 size-2.5! -translate-y-1/2 text-text-3"
          />
        </DropdownMenuTrigger>
      </SidebarMenuButton>
      <Menu access={access} />
    </DropdownMenu>
  );
};

// The button of an entry: its page's list in a menu when it has one now, else the way to its page.
const EntryButton = ({ item, access, place }: EntryProps) => {
  const menu = useListMenu(item.to, place);
  if (menu === null) {
    return <PageLink item={item} place={place} />;
  }
  return <ListMenuEntry item={item} access={access} place={place} menu={menu} />;
};

// An entry of the sidebar's navigation (D138): its button, and its count beside it when it has one.
export const NavEntry = ({ item, access, place }: EntryProps) => (
  <SidebarMenuItem>
    <EntryButton item={item} access={access} place={place} />
    {item.badge && <NavBadgeCount badge={item.badge} />}
  </SidebarMenuItem>
);
