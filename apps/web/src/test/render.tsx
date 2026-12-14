import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach } from 'vitest';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ErrorSentenceContext } from '@tillerly/ui/molecules/error-sentence';
import { createQueryClient } from '@/app/query-client';
import { errorSentence } from '@/lib/http/error-sentence';
import { showTenant } from '@/lib/http/tenant';
import { membersKeys } from '@/lib/query/keys/members';
import { inShownTenant, patternInShownTenant, tenantPathOf } from '@/lib/pages/tenant-paths';
import { TENANT_OF_THE_TESTS } from '@/mocks/handlers';
import { DASHBOARD_TENANT_PREFIX } from '@tillerly/contracts/tenants/tenants.constants';
import type { MeView } from '@tillerly/contracts/members/members.types';

interface RenderOptions {
  // The URL the page is rendered at.
  route?: string;
  // The route pattern, when the page reads parameters.
  path?: string;
  // Who is asking, already read: the shell renders no page before it is (AppShell), so a page that
  // tells the viewer's work from a colleague's is rendered as the app renders it.
  me?: MeView;
}

// A page as the app renders it, for the dashboard's tests: the app's query client, a router at the
// URL in the tenant of the tests (D174) or outside every tenant, one page or nested routes, and who
// is asking already read.
//
// The cases of a file outside every tenant (D174), as the pages outside the frame are — the
// sign-in, a password's reset — and as the shell starts: no tenant shown, where test/setup.ts shows
// the tenant of the tests before each case.
export const outsideEveryTenant = (): void => {
  beforeEach(() => showTenant(null));
};

// A page of the frame where a test reads it, in the tenant of the tests: /t/<tenant><path>.
export const pageInTenant = (path: string): string => tenantPathOf(TENANT_OF_THE_TESTS, path);

// A URL already in a tenant: under /t/.
const IN_A_TENANT = `${DASHBOARD_TENANT_PREFIX}/`;

// A pattern of a page of the frame, where the app matches it (D174): under the tenant shown —
// test/setup.ts shows the tenant of the tests —, so a link, a redirect and a match read as they do
// in the app. A pattern already in a tenant, a relative one, '*', and every pattern while no tenant
// is shown, are kept.
const patternInTheFrame = (pattern: string | undefined): string | undefined =>
  pattern === undefined || !pattern.startsWith('/') || pattern.startsWith(IN_A_TENANT)
    ? pattern
    : patternInShownTenant(pattern);

// A route of a test, at its pattern in the frame, its page and its children kept.
const routeInTheFrame = (route: RouteObject): RouteObject => ({
  path: patternInTheFrame(route.path),
  element: route.element,
  children: route.children,
});

// A screen as the app renders it: the app's query client (one default changed: a failed read is not
// retried, so an error test does not wait for the retry), its sentence of a failure, a router at the
// given URL — in the tenant shown, as the frame shows its pages.
export const renderPage = (page: ReactNode, { route = '/', path = '*', me }: RenderOptions = {}) =>
  renderRoutes([{ path, element: page }], route, me);

// Several routes as the app nests them — the shell and the pages under it — at the given URL; the
// router is answered, so a test reads where a redirect led (router.state.location).
export const renderRoutes = (routes: RouteObject[], route = '/', me?: MeView) => {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  if (me) {
    client.setQueryData(membersKeys.me, me);
  }
  const router = createMemoryRouter(routes.map(routeInTheFrame), {
    initialEntries: [inShownTenant(route)],
  });
  return {
    router,
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ErrorSentenceContext value={errorSentence}>
          <RouterProvider router={router} />
        </ErrorSentenceContext>
      </QueryClientProvider>,
    ),
  };
};
