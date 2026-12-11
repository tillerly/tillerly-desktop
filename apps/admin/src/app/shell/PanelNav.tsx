import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { activeEntryOf, PANEL_NAV } from './nav';

// The control panel's pages, in its header (D116): a link each, its icon and its words; the one
// the address is under is marked for the eye and for a screen reader (aria-current).
export const PanelNav = () => {
  const { t } = useTranslation('platform');
  const { t: shellWord } = useTranslation('shell');
  const { pathname } = useLocation();
  const active = activeEntryOf(pathname, PANEL_NAV);
  // On a narrow window the pages scroll inside the header rather than run under the theme and the
  // person's name (found by D178's browser check at 390 px).
  return (
    <nav
      aria-label={t('frame.navigation')}
      className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto"
    >
      {PANEL_NAV.map((item) => (
        <Button
          key={item.to}
          asChild
          variant="ghost"
          size="sm"
          className="shrink-0 aria-[current=page]:bg-secondary aria-[current=page]:text-foreground text-muted-foreground"
        >
          <Link to={item.to} aria-current={item === active ? 'page' : undefined}>
            <item.icon data-icon="inline-start" />
            {shellWord(item.label)}
          </Link>
        </Button>
      ))}
    </nav>
  );
};
