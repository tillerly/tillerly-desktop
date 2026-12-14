import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { pagesIn, type PageDescriptor } from '@/lib/pages/page';
import { ROOT_PATH, SETTINGS_PATH } from '@/lib/pages/paths/frame';
import { TENANT_ROUTE } from '@/lib/pages/tenant-paths';
import { PAGES } from './pages';
import { FirstSectionRedirect } from './settings/FirstSectionRedirect';
import { SettingsLayout } from './settings/SettingsLayout';
import { AppShell } from './shell/AppShell';
import { HomeRedirect } from './shell/HomeRedirect';
import { IntoTenant } from './routes/IntoTenant';
import { MembersNotFound, PageRoute } from './routes/PageRoute';
import { pathUnder } from './routes/route-paths';

const routeOf = (page: PageDescriptor, parent: string): RouteObject => ({
  path: pathUnder(parent, page.path),
  element: <PageRoute page={page} />,
});

const routesIn = (place: PageDescriptor['place'], parent: string): RouteObject[] =>
  pagesIn(PAGES, place).map((page) => routeOf(page, parent));

const firstSection: RouteObject[] = [{ index: true, element: <FirstSectionRedirect /> }];

// Settings, in the tenant: its first section the person reaches, then its sections.
const settings: RouteObject = {
  path: pathUnder(ROOT_PATH, SETTINGS_PATH),
  element: <SettingsLayout />,
  children: firstSection.concat(routesIn('settings', SETTINGS_PATH)),
};

// The members' frame, in the tenant its URL names (D174): its home, the pages of the frame, Settings,
// then Page not found. Each page keeps the path its feature owns, under /t/:tenantId.
const membersFrame: RouteObject = {
  path: TENANT_ROUTE,
  element: <AppShell />,
  children: [
    [{ index: true, element: <HomeRedirect /> }],
    routesIn('frame', ROOT_PATH),
    [settings, { path: '*', element: <MembersNotFound /> }],
  ].flat(),
};

// Any other path, the root among them, opens in the person's default tenant (their organization's,
// else their own), at the same page (D174).
const intoTenant: RouteObject[] = [
  { path: ROOT_PATH, element: <IntoTenant /> },
  { path: '*', element: <IntoTenant /> },
];

// Every page, at the path its feature owns; a route with parameters parses them before the page.
// The home is Work; what is set once is a section of Settings. An invitation's link, the sign-in, a
// registration and a password reset open outside every tenant. The control panel is an application
// of its own, under /admin at the same origin (D178): a super admin who opens the dashboard is sent
// there.
const router = createBrowserRouter(
  routesIn('outside', ROOT_PATH).concat(membersFrame).concat(intoTenant),
);

// The dashboard's router, built once: the pages outside every tenant, the members' frame under
// /t/:tenantId with its pages, Settings and Page not found, and any other path opened in a tenant.
export const Router = () => <RouterProvider router={router} />;
