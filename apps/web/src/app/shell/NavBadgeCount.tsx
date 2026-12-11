import { SidebarMenuBadge } from '@tillerly/ui/atoms/sidebar';
import { NAV_BADGE_COUNT } from './nav-badges';
import type { NavBadge } from '@/lib/pages/page';

// The count beside a sidebar entry, solid black: what waits for the member (D139); nothing at zero.
export const NavBadgeCount = ({ badge }: { badge: NavBadge }) => {
  const useCount = NAV_BADGE_COUNT[badge];
  const count = useCount();
  if (count === 0) {
    return null;
  }
  return (
    <SidebarMenuBadge className="rounded-full bg-primary font-mono text-2xs text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground">
      {count}
    </SidebarMenuBadge>
  );
};
