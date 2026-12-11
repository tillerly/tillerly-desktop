import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router';
import { PLATFORM_PATH } from '@/features/platform';
import { HeaderAccountMenu } from '@/features/sign-in';
import { ModeToggle } from './ModeToggle';
import { PanelNav } from './PanelNav';
import { ProductMark } from './ProductMark';

// The control panel's frame (D116): no sidebar — a header of 52 px, the page's own header's
// height, with the product's mark, which opens the organizations, the panel's pages
// (Organizations, Prompt blocks), the theme and the person's name, whose menu changes the
// password or signs out —, then the page, flush under it.
export const PanelFrame = () => {
  const { t } = useTranslation('platform');
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-13 shrink-0 items-center gap-4 border-b px-4 md:px-6">
        <Link to={PLATFORM_PATH} className="flex min-w-0 items-center gap-2 rounded-md">
          <ProductMark subtitle={t('frame.title')} />
        </Link>
        <PanelNav />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ModeToggle />
          <HeaderAccountMenu />
        </div>
      </header>
      {/* min-w-0: a wide table scrolls inside its own container instead of widening the page. */}
      <main className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
};
