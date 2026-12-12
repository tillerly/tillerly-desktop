import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { PLATFORM_ANY_PATH } from '@/features/platform';
import { pagesIn, type PageDescriptor } from '@/lib/pages/page';
import { PANEL_BASENAME } from '@/lib/pages/paths';
import { PAGES } from './pages';
import { PageRoute, PanelNotFound } from './routes/PageRoute';
import { PanelShell } from './shell/PanelShell';

const routeOf = (page: PageDescriptor): RouteObject => ({
  path: page.path,
  element: <PageRoute page={page} />,
});

const routesIn = (place: PageDescriptor['place']): RouteObject[] =>
  pagesIn(PAGES, place).map(routeOf);

// The panel's frame: its pages, then its Page not found, once who is asking is known to be a
// super admin (PanelShell).
const panelFrame: RouteObject = {
  element: <PanelShell />,
  children: routesIn('panel').concat({ path: PLATFORM_ANY_PATH, element: <PanelNotFound /> }),
};

// Every page of the control panel at its path under /admin (D178), the sign-in outside the frame. The
// panel is served at the dashboard's origin, so the sign-in's cookie and the API's local access
// policy are the dashboard's.
const router = createBrowserRouter(routesIn('outside').concat(panelFrame), {
  basename: PANEL_BASENAME,
});

// The control panel's router: every page under /admin, the sign-in outside the frame, the others
// in it once who is asking is a super admin.
export const Router = () => <RouterProvider router={router} />;
