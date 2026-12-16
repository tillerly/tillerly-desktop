import type { ChangePasswordBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useQuery } from '@tanstack/react-query';
import { http as mock, HttpResponse } from 'msw';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';
import { http } from '@/lib/http/client';
import { describe, expect, test, vi } from 'vitest';
import { TEAMS_PATH } from '@/lib/pages/paths/teams';
import { localMeView, meView, superAdminView } from '@/mocks/fixtures/members';
import { myRunnerView, runnerView } from '@/mocks/fixtures/runner';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, outsideEveryTenant } from '@/test/render';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { FirstSectionRedirect } from '../settings/FirstSectionRedirect';
import { CONTROL_PANEL_PATH } from '@/lib/pages/control-panel';
import { SETTINGS_PATH } from '@/lib/pages/paths/frame';
import { replaceWholePage } from '@/lib/pages/whole-page';
import { TENANT_ROUTE, tenantPathOf } from '@/lib/pages/tenant-paths';
import type { MeView } from '@tillerly/contracts/members/members.types';
import { IntoTenant } from '../routes/IntoTenant';
import { SettingsLayout } from '../settings/SettingsLayout';
import { AppShell } from './AppShell';
import { HomeRedirect } from './HomeRedirect';
import { HOME } from './nav';

// The shell and the routes that only send on, as the router nests them: the frame under the tenant
// its URL names, any other path opened in the person's default tenant (their organization's, else
// their own); each page a heading that says which it is.
const Page = ({ name }: { name: string }) => <h1>{name}</h1>;

const openAt = (route: string) =>
  renderRoutes(
    [
      { path: SIGN_IN_PATH, element: <Page name="Sign in page" /> },
      {
        path: TENANT_ROUTE,
        // The sidebar's tooltips need the app's provider.
        element: (
          <TooltipProvider>
            <AppShell />
          </TooltipProvider>
        ),
        children: [
          { index: true, element: <HomeRedirect /> },
          { path: HOME.slice(1), element: <Page name="Work" /> },
          { path: 'probe', element: <ProbePage /> },
          {
            path: SETTINGS_PATH.slice(1),
            element: <SettingsLayout />,
            children: [
              { index: true, element: <FirstSectionRedirect /> },
              {
                path: TEAMS_PATH.slice(SETTINGS_PATH.length + 1),
                element: <Page name="Teams page" />,
              },
            ],
          },
        ],
      },
      { path: '*', element: <IntoTenant /> },
    ],
    route,
  );

const memberOfNoTeam = meView({ role: 'admin', teams: [] });

// Acme's pages, Ada's default tenant.
const inAcme = (path: string): string => tenantPathOf('org-acme', path);

// A person with no tenant at all, who exists in no data (D174 gives each their own) but whom the
// frame still answers: what to do, and the way out.
const withNoTenant = (): MeView => {
  const alone = meView({ member: false });
  return {
    user: alone.user,
    superAdmin: false,
    member: null,
    tenants: [],
    entitlements: alone.entitlements,
  };
};

// The whole page sent elsewhere, which jsdom cannot do: the address asked for is what is read.
vi.mock('@/lib/pages/whole-page', () => ({ replaceWholePage: vi.fn() }));

// A page whose read is refused once its sign-in ended (D115).
const ProbePage = () => {
  useQuery({ queryKey: ['probe'], queryFn: () => http.get('/probe') });
  return <h1>Probe</h1>;
};

const notSignedIn = () =>
  refusal(401, { code: 'NOT_SIGNED_IN', message: 'Sign in to use the service.' });

outsideEveryTenant();

describe('A super admin in the dashboard (D116, D178)', () => {
  test.each(['/', HOME])(
    'Given a super admin, when they open %s, then the whole page is sent to the control panel under /admin, and no members’ frame is drawn',
    async (route) => {
      vi.mocked(replaceWholePage).mockClear();
      server.use(get('/me', superAdminView));
      openAt(route);

      await waitFor(() => expect(replaceWholePage).toHaveBeenCalledWith(CONTROL_PANEL_PATH));
      expect(screen.queryByRole('navigation')).toBeNull();
      expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();
    },
  );
});

describe('The shell, by who is asking (D51)', () => {
  test('Given who is asking not read yet, when the dashboard opens, then nothing of the frame shows and nothing is redirected', async () => {
    server.use(mock.get(apiUrl('/me'), () => new Promise<never>(() => {})));
    const { router } = openAt('/settings');

    expect(await screen.findByText('Loading…')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(router.state.location.pathname).toBe('/settings');
  });

  test('Given who is asking not readable, when the dashboard opens, then it says so beside the product, with no frame and no page, and reads it again on Try again', async () => {
    const user = userEvent.setup();
    let calls = 0;
    server.use(
      mock.get(apiUrl('/me'), () => {
        calls += 1;
        return refusal(500, { code: 'INTERNAL', message: 'Internal error' });
      }),
    );
    openAt(HOME);

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Who you are could not be read' },
        { timeout: 5000 },
      ),
    ).toBeTruthy();
    expect(screen.getByText('Internal error')).toBeTruthy();
    expect(screen.getByText('Keep the decisions.')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    const before = calls;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(calls).toBeGreaterThan(before));
  });

  test('Given a member of no team, when they open the root or Settings, then they land on the teams, not on a page they do not reach', async () => {
    server.use(get('/me', memberOfNoTeam));

    const root = openAt('/');
    expect(await screen.findByRole('heading', { name: 'Teams page' })).toBeTruthy();
    expect(root.router.state.location.pathname).toBe(inAcme(TEAMS_PATH));
    root.unmount();

    const settings = openAt(SETTINGS_PATH);
    expect(await screen.findByRole('heading', { name: 'Teams page' })).toBeTruthy();
    expect(settings.router.state.location.pathname).toBe(inAcme(TEAMS_PATH));
  });

  test('Given a member of no team, when they open a page of the work, then they are told to be put in a team, under a heading, with the way to the teams', async () => {
    server.use(get('/me', memberOfNoTeam));
    openAt(HOME);

    expect(await screen.findByRole('heading', { name: 'Not in a team yet' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See the teams' }).getAttribute('href')).toBe(
      inAcme(TEAMS_PATH),
    );
  });

  test('Given a person alone, of no organization, when the dashboard opens, then their own tenant’s Work opens, with its frame', async () => {
    server.use(get('/me', meView({ member: false })));
    const { router } = openAt('/');

    expect(await screen.findByRole('heading', { name: 'Work' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(tenantPathOf('tenant-ada', HOME));
    expect(screen.getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe(
      tenantPathOf('tenant-ada', '/builder'),
    );
  });

  test('Given a tenant in the URL that is not the person’s, when it opens, then Page not found, with no frame', async () => {
    server.use(get('/me', meView()));
    openAt(tenantPathOf('org-other', HOME));

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();
  });

  test('Given a person with no tenant at all, when the dashboard opens, then no frame shows, only what to do and the way out, beside the product', async () => {
    server.use(get('/me', withNoTenant()));
    openAt('/');

    expect(await screen.findByRole('heading', { name: 'Not in an organization yet' })).toBeTruthy();
    expect(screen.getByText('Keep the decisions.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull());
  });
});

describe('The shell and the sign-in (D115)', () => {
  test('Given nobody signed in, when a page of the dashboard opens, then the sign-in page opens instead, told to come back to that page', async () => {
    server.use(mock.get(apiUrl('/me'), notSignedIn));
    const { router } = openAt('/settings?tab=members');

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
    expect(router.state.location.state).toEqual({ next: '/settings?tab=members' });
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  test('Given a sign-in that ends while a page is open, when a read of the page is refused NOT_SIGNED_IN, then who is asking is read again at once and the sign-in page opens', async () => {
    let signedIn = true;
    server.use(
      mock.get(apiUrl('/me'), () => (signedIn ? HttpResponse.json(meView()) : notSignedIn())),
      mock.get(apiUrl('/probe'), () => {
        signedIn = false;
        return notSignedIn();
      }),
    );
    const { router } = openAt('/probe');

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
    expect(router.state.location.state).toEqual({ next: inAcme('/probe') });
  });

  test('Given a member signed in, when they open their menu at the head of the sidebar and sign out, then their sign-in is ended and the sign-in page opens', async () => {
    const user = userEvent.setup();
    let signedOut = false;
    server.use(
      get('/me', meView()),
      mock.delete(apiUrl('/sign-in'), () => {
        signedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = openAt(HOME);

    await user.click(await screen.findByRole('button', { name: 'Open the menu of Ada' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
    expect(signedOut).toBe(true);
    expect(router.state.location.pathname).toBe(SIGN_IN_PATH);
  });

  test('Given a person with no tenant, when they sign out, then the sign-in page opens', async () => {
    const user = userEvent.setup();
    server.use(
      get('/me', withNoTenant()),
      mock.delete(apiUrl('/sign-in'), () => new HttpResponse(null, { status: 204 })),
    );
    openAt('/');

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
  });

  test('Given a sign-out the API cannot end, when it fails, then it is said, and the person stays where they are', async () => {
    const user = userEvent.setup();
    server.use(
      get('/me', withNoTenant()),
      mock.delete(apiUrl('/sign-in'), () =>
        refusal(500, { code: 'INTERNAL', message: 'The service failed: see its log.' }),
      ),
    );
    const { router } = openAt('/');

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText(/The service failed/)).toBeTruthy();
    expect(router.state.location.pathname).not.toBe(SIGN_IN_PATH);
  });

  test('Given a sign-out from the account menu the API cannot end, when it fails, then it is said beside the menu, and the person stays in the frame', async () => {
    const user = userEvent.setup();
    server.use(
      get('/me', meView()),
      mock.delete(apiUrl('/sign-in'), () =>
        refusal(500, { code: 'INTERNAL', message: 'The service failed: see its log.' }),
      ),
    );
    const { router } = openAt(HOME);

    await user.click(await screen.findByRole('button', { name: 'Open the menu of Ada' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(await screen.findByText(/The service failed/)).toBeTruthy();
    expect(router.state.location.pathname).toBe(inAcme(HOME));
  });
});

describe('Change password, from the menu of the person signed in', () => {
  test('Given a member signed in, when they change their password with a wrong current one, then the refusal is said in the dialog; with the right one, it is sent, said done and the dialog closes', async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    server.use(
      get('/me', meView()),
      mock.post(apiUrl('/me/password'), async ({ request }) => {
        const body = (await request.json()) as ChangePasswordBody;
        sent.push(body);
        return body.current === 'the right one'
          ? new HttpResponse(null, { status: 204 })
          : refusal(401, {
              code: 'CURRENT_PASSWORD_WRONG',
              message: 'Your current password is wrong.',
            });
      }),
    );
    const { router } = openAt(HOME);

    await user.click(await screen.findByRole('button', { name: 'Open the menu of Ada' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change password' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change your password' });
    await user.type(within(dialog).getByLabelText('Current password'), 'a wrong one');
    await user.type(within(dialog).getByLabelText('New password'), 'a long new password');
    await user.click(within(dialog).getByRole('button', { name: 'Change password' }));

    expect(await within(dialog).findByText('Your current password is wrong.')).toBeTruthy();
    expect(router.state.location.pathname).toBe(inAcme(HOME));

    const current = within(dialog).getByLabelText('Current password');
    await user.clear(current);
    await user.type(current, 'the right one');
    await user.click(within(dialog).getByRole('button', { name: 'Change password' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent).toEqual([
      { current: 'a wrong one', password: 'a long new password' },
      { current: 'the right one', password: 'a long new password' },
    ]);
  });
});

describe('The sidebar (D138)', () => {
  const sectionGroups = () =>
    Array.from(
      screen
        .getByRole('navigation', { name: 'Settings' })
        .querySelectorAll('[data-sidebar="group"]'),
    ).map((group) => [
      group.querySelector('[data-sidebar="group-label"]')?.textContent,
      Array.from(group.querySelectorAll('a')).map((link) => link.getAttribute('href')),
    ]);

  test('Given a member of a team, when the sidebar shows, then its head names the tenant worked in and the person by their initials, and its menu offers Work in — their own tenant as Personal, the organization by its name, the one worked in checked — then the theme', async () => {
    const user = userEvent.setup();
    server.use(get('/me', meView()), get('/alerts', []), get('/runners/mine', myRunnerView()));
    openAt(HOME);

    const head = await screen.findByRole('button', { name: 'Open the menu of Ada' });
    expect(head.textContent).toContain('Acme');
    expect(head.textContent).toContain('A');
    await user.click(head);

    const choices = await screen.findAllByRole('menuitemradio');
    expect(choices.map((choice) => choice.textContent)).toEqual([
      'Personal',
      'Acme',
      'Light',
      'Dark',
      'System',
    ]);
    expect(screen.getByRole('menuitemradio', { name: 'Acme' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByText('Work in')).toBeTruthy();
  });

  test('Given the person of this machine, holding `local` alone, when their menu opens, then it names who they are and the theme, never Work in, Change password nor Sign out — the phase 2’s entries (D185)', async () => {
    const user = userEvent.setup();
    server.use(get('/me', localMeView), get('/alerts', []), get('/runners/mine', myRunnerView()));
    openAt(tenantPathOf('tenant-ada', HOME));

    await user.click(await screen.findByRole('button', { name: 'Open the menu of ada' }));

    expect(
      (await screen.findAllByRole('menuitemradio')).map((choice) => choice.textContent),
    ).toEqual(['Light', 'Dark', 'System']);
    expect(screen.getByText('ada@localhost')).toBeTruthy();
    expect(screen.queryByText('Work in')).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Change password' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Sign out' })).toBeNull();
  });

  test('Given a section of Settings open and an alert that leads to Connectors, when the sidebar shows, then the sections are listed under You and the organization, the open one current, Connectors marked', async () => {
    server.use(
      get('/me', meView()),
      get('/runners/mine', myRunnerView()),
      get('/alerts', [
        {
          level: 'error',
          title: 'Jira refused its token',
          message: 'Replace it on its card.',
          link: '/settings/connectors',
          action: null,
        },
      ]),
    );
    openAt(TEAMS_PATH);

    await screen.findByRole('heading', { name: 'Teams page' });
    expect(sectionGroups()).toEqual([
      [
        'You',
        [
          '/settings/projects',
          '/settings/connectors',
          '/settings/runner',
          '/settings/worktrees',
          '/settings/harness',
        ].map(inAcme),
      ],
      ['Acme', ['/settings/teams', '/settings/organization'].map(inAcme)],
    ]);
    const settings = screen.getByRole('navigation', { name: 'Settings' });
    expect(within(settings).getByRole('link', { name: 'Teams' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      await within(settings).findByRole('link', { name: 'Connectors Something to fix here' }),
    ).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Jira refused its token');
  });

  test("Given a member of no team, when Settings shows, then the sidebar lists only the organization's teams (D51)", async () => {
    server.use(get('/me', memberOfNoTeam));
    openAt(TEAMS_PATH);

    await screen.findByRole('heading', { name: 'Teams page' });
    expect(sectionGroups()).toEqual([['Acme', [inAcme('/settings/teams')]]]);
  });

  test('Given the Runner online with two sessions, when the sidebar shows, then its line shows the Runner’s bot with no glyph, says so and leads to Settings › This machine', async () => {
    server.use(
      get('/me', meView()),
      get('/alerts', []),
      get('/runners/mine', myRunnerView(runnerView({ runningSessions: 2 }))),
    );
    openAt(HOME);

    const line = await screen.findByRole('link', { name: /Machine online/ });
    expect(line.textContent).toContain('2 sessions');
    expect(line.getAttribute('href')).toBe(inAcme('/settings/runner'));
    expect(line.querySelector('svg.lucide-bot')).not.toBeNull();
    expect(line.querySelector('[data-glyph]')).toBeNull();
  });

  test('Given a session running, when the person pauses from the sidebar, then it is sent and the line says Paused; Stop now is asked first, and nothing is sent before the answer', async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    let mine = myRunnerView(runnerView({ runningSessions: 1 }));
    server.use(
      get('/me', meView()),
      get('/alerts', []),
      mock.get(apiUrl('/runners/mine'), () => HttpResponse.json(mine)),
      mock.put(apiUrl('/me/pause'), async ({ request }) => {
        sent.push(await request.json());
        mine = myRunnerView(runnerView({ runningSessions: 1 }), true);
        return HttpResponse.json(mine);
      }),
    );
    openAt(HOME);

    await user.click(await screen.findByRole('button', { name: 'Pause or resume your sessions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Pause' }));
    expect((await screen.findByRole('link', { name: /Paused/ })).textContent).toContain(
      '1 session',
    );
    expect(sent).toEqual([{ sessions: 'finish' }]);

    await user.click(screen.getByRole('button', { name: 'Pause or resume your sessions' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual([
      'Resume',
      'Stop now…',
    ]);
    await user.click(screen.getByRole('menuitem', { name: 'Stop now…' }));
    const asked = await screen.findByRole('alertdialog', { name: 'Stop your sessions now?' });
    expect(sent).toHaveLength(1);
    await user.click(within(asked).getByRole('button', { name: 'Stop now' }));
    await waitFor(() => expect(sent).toEqual([{ sessions: 'finish' }, { sessions: 'stop' }]));
  });

  test('Given a page of the frame, when the person presses ⌘K and chooses Teams, then the palette closes on the teams', async () => {
    const user = userEvent.setup();
    server.use(get('/me', meView()), get('/alerts', []), get('/runners/mine', myRunnerView()));
    const { router } = openAt(HOME);
    await screen.findByRole('heading', { name: 'Work' });

    await user.keyboard('{Meta>}k{/Meta}');
    const palette = await screen.findByRole('dialog');
    await user.click(within(palette).getByRole('option', { name: 'Teams' }));

    expect(await screen.findByRole('heading', { name: 'Teams page' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(inAcme(TEAMS_PATH));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
