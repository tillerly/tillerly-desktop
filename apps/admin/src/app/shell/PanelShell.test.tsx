import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PLATFORM_ANY_PATH, PLATFORM_PATH, PROMPT_BLOCKS_PATH } from '@/features/platform';
import { SIGN_IN_PATH } from '@/features/sign-in';
import { DASHBOARD_ROOT } from '@/lib/pages/paths';
import { replaceWholePage } from '@/lib/pages/whole-page';
import { meView, superAdminView } from '@/mocks/fixtures/members';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes } from '@/test/render';
import { PanelNotFound } from '../routes/PageRoute';
import { PanelShell } from './PanelShell';

// The control panel's frame by who is asking (D116): a super admin lands in it, on an address of
// nothing too; a member is sent to the dashboard, nobody to the sign-in page, and a failed read of
// who is asking draws no panel. And its header: its pages, and the menu under the person's name.

// The panel's frame and the sign-in outside it, as the router nests them; each page a heading that
// says which it is.
const Page = ({ name }: { name: string }) => <h1>{name}</h1>;

const openAt = (route: string) =>
  renderRoutes(
    [
      { path: SIGN_IN_PATH, element: <Page name="Sign in page" /> },
      {
        element: <PanelShell />,
        children: [
          { path: PLATFORM_PATH, element: <Page name="Organizations page" /> },
          { path: PROMPT_BLOCKS_PATH, element: <Page name="Prompt blocks page" /> },
          { path: PLATFORM_ANY_PATH, element: <PanelNotFound /> },
        ],
      },
    ],
    route,
  );

// The whole page sent elsewhere, which jsdom cannot do: the address asked for is what is read.
vi.mock('@/lib/pages/whole-page', () => ({ replaceWholePage: vi.fn() }));

afterEach(() => {
  vi.mocked(replaceWholePage).mockClear();
});

describe('The control panel’s frame, by who is asking (D116, D178)', () => {
  test('Given a super admin, when they open the panel, then they land on the organizations in its frame', async () => {
    server.use(get('/me', superAdminView));
    const { router } = openAt(PLATFORM_PATH);

    expect(await screen.findByRole('heading', { name: 'Organizations page' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(PLATFORM_PATH);
    expect(screen.getByText('Control panel')).toBeTruthy();
  });

  test('Given a super admin, when they open an address of nothing under the control panel, then it is not found in the panel’s frame, with the way back to the organizations', async () => {
    server.use(get('/me', superAdminView));
    const { router } = openAt('/oops');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/oops');
    expect(screen.getByText('Control panel')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to the organizations' }).getAttribute('href')).toBe(
      PLATFORM_PATH,
    );
  });

  test('Given a member, when they open the control panel, then the whole page is sent to the dashboard, and no panel is drawn', async () => {
    server.use(get('/me', meView));
    openAt(PLATFORM_PATH);

    await waitFor(() => expect(replaceWholePage).toHaveBeenCalledWith(DASHBOARD_ROOT));
    expect(screen.queryByRole('heading', { name: 'Organizations page' })).toBeNull();
    expect(screen.queryByText('Control panel')).toBeNull();
  });

  test('Given who is asking cannot be read, when the control panel opens, then that is said with a way to read it again, and no panel is drawn', async () => {
    const user = userEvent.setup();
    let calls = 0;
    server.use(
      http.get(apiUrl('/me'), () => {
        calls += 1;
        return refusal(500, { code: 'INTERNAL_ERROR', message: 'Internal error' });
      }),
    );
    openAt(PLATFORM_PATH);

    expect(
      await screen.findByRole('heading', { name: 'Who you are could not be read' }),
    ).toBeTruthy();
    expect(screen.getByText('Internal error')).toBeTruthy();
    expect(screen.queryByText('Control panel')).toBeNull();
    const before = calls;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(calls).toBeGreaterThan(before));
  });

  test('Given nobody signed in, when the control panel opens, then the sign-in page opens instead, told to come back to it', async () => {
    server.use(
      http.get(apiUrl('/me'), () =>
        refusal(401, { code: 'NOT_SIGNED_IN', message: 'Sign in to use the service.' }),
      ),
    );
    const { router } = openAt(PROMPT_BLOCKS_PATH);

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
    expect(router.state.location.state).toEqual({ next: PROMPT_BLOCKS_PATH });
  });
});

describe('The pages of the panel, in its header', () => {
  test('Given a super admin, when they open Prompt blocks from the header, then it opens, marked, and Organizations takes them back', async () => {
    const user = userEvent.setup();
    server.use(get('/me', superAdminView));
    const { router } = openAt(PLATFORM_PATH);

    const pages = await screen.findByRole('navigation', { name: 'Control panel pages' });
    const organizations = within(pages).getByRole('link', { name: 'Organizations' });
    expect(organizations.getAttribute('aria-current')).toBe('page');
    await user.click(within(pages).getByRole('link', { name: 'Prompt blocks' }));

    expect(await screen.findByRole('heading', { name: 'Prompt blocks page' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(PROMPT_BLOCKS_PATH);
    expect(
      within(pages).getByRole('link', { name: 'Prompt blocks' }).getAttribute('aria-current'),
    ).toBe('page');
    expect(organizations.getAttribute('aria-current')).toBeNull();
  });
});

describe('The menu of the super admin, in the panel’s header', () => {
  test('Given a super admin, when they open the menu under their name, then it offers Change password, whose dialog gives the focus back to the menu once closed', async () => {
    const user = userEvent.setup();
    server.use(get('/me', superAdminView));
    openAt(PLATFORM_PATH);

    const name = await screen.findByRole('button', { name: 'Rhea' });
    await user.click(name);
    await user.click(await screen.findByRole('menuitem', { name: 'Change password' }));

    const dialog = await screen.findByRole('dialog', { name: 'Change your password' });
    expect(within(dialog).getByLabelText('Current password')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(document.activeElement).toBe(name));
  });

  test('Given a super admin, when they sign out from the menu under their name, then their sign-in is ended and the sign-in page opens', async () => {
    const user = userEvent.setup();
    let signedOut = false;
    server.use(
      get('/me', superAdminView),
      http.delete(apiUrl('/sign-in'), () => {
        signedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = openAt(PLATFORM_PATH);

    await user.click(await screen.findByRole('button', { name: 'Rhea' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
    await waitFor(() => expect(signedOut).toBe(true));
    expect(router.state.location.pathname).toBe(SIGN_IN_PATH);
  });
});
