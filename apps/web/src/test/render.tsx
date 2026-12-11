import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ErrorSentenceContext } from '@tillerly/ui/molecules/error-sentence';
import { createQueryClient } from '@/app/query-client';
import { errorSentence } from '@/lib/http/error-sentence';
import { membersKeys } from '@/features/members';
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

// A screen as the app renders it: the app's query client (one default changed: a failed read is not
// retried, so an error test does not wait for the retry), its sentence of a failure, a router at the
// given URL.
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
  const router = createMemoryRouter(routes, { initialEntries: [route] });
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
