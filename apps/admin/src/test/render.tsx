import type { MeView } from '@tillerly/contracts/members/members.types';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ErrorSentenceContext } from '@tillerly/ui/molecules/error-sentence';
import { createQueryClient } from '@/app/query-client';
import { meKeys } from '@/features/members';
import { errorSentence } from '@/lib/http/error-sentence';

interface RenderOptions {
  // The URL the page is rendered at, under the panel's base.
  route?: string;
  // The route pattern, when the page reads parameters.
  path?: string;
  // Who is asking, already read: the shell renders no page before it is.
  me?: MeView;
}

// A screen as the panel renders it: its query client (one default changed: a failed read is not
// retried, so an error test does not wait for the retry), its sentence of a failure, a router at the
// given URL.
export const renderPage = (page: ReactNode, { route = '/', path = '*', me }: RenderOptions = {}) =>
  renderRoutes([{ path, element: page }], route, me);

// Several routes as the panel nests them — the shell and the pages under it — at the given URL; the
// router is answered, so a test reads where a redirect led (router.state.location).
export const renderRoutes = (routes: RouteObject[], route = '/', me?: MeView) => {
  const client = createQueryClient();
  client.setDefaultOptions({
    queries: {
      retry: false,
      refetchOnWindowFocus: true,
      staleTime: client.getDefaultOptions().queries?.staleTime,
    },
  });
  if (me) {
    client.setQueryData(meKeys.all, me);
  }
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const rendered = render(
    <QueryClientProvider client={client}>
      <ErrorSentenceContext value={errorSentence}>
        <RouterProvider router={router} />
      </ErrorSentenceContext>
    </QueryClientProvider>,
  );
  return { router, client, rendered };
};
