import type { CreateInvitationBody } from '@tillerly/contracts/invitations/invitations.types';
import type { MemberRoleBody, MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamMemberBody } from '@tillerly/contracts/teams/teams.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { describe, expect, test } from 'vitest';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { ezraInvitation } from '@/mocks/fixtures/invitations';
import { activityViews } from '@/mocks/fixtures/member-activity';
import { deactivatedMember, meView, memberViews } from '@/mocks/fixtures/members';
import { developmentTeam, lendingTeam } from '@/mocks/fixtures/teams';
import { TEAM_MEMBER_ROUTE, TEAMS_PATH } from '@/lib/pages/paths/teams';
import { TeamsPage } from './TeamsPage';
import type {
  DeactivationView,
  LiveWorkView,
} from '@tillerly/contracts/deactivation/deactivation.types';

// Settings › Teams through the DOM (D53), one route component for both routes as the app's is, the
// window narrow so that the detail is a sheet, with MSW typed by the contract: the list and its
// filter by team; the member chosen and what they are doing; roles and teams, a demotion asked
// first; a new team; the invitations, their links and their form; a member's password link;
// Deactivate and the live work that keeps a member — each by role, an organization admin, a team
// admin, a plain member.
type User = ReturnType<typeof userEvent.setup>;

// The member of the URL, if any, as the router gives it to the page: one component for both routes,
// as the app's PageRoute is, so that choosing a member keeps the page mounted.
const TeamsRoute = () => {
  const { id = null } = useParams();
  return (
    <TooltipProvider>
      <TeamsPage memberId={id} />
    </TooltipProvider>
  );
};

const openPage = (route: string = TEAMS_PATH) =>
  renderRoutes(
    [
      { path: TEAMS_PATH, element: <TeamsRoute /> },
      { path: TEAM_MEMBER_ROUTE, element: <TeamsRoute /> },
      { path: '/builder/:id', element: <p>The Builder ticket</p> },
    ],
    route,
  );

// The organization as the API answers it, to the member given: Ada, Bea and Cleo, Development and
// Lending, Ezra's invitation and what each member is doing.
const answersAs = (me: MeView = meView(), members: MemberView[] = memberViews) =>
  server.use(
    get('/me', me),
    get('/teams', [developmentTeam, lendingTeam]),
    get('/members', members),
    get('/members/activity', activityViews),
    get('/invitations', [ezraInvitation]),
  );

const plainMember = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'member' }],
});

const teamAdmin = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
});

// A member's row of the list, by their name.
const rowOf = async (name: string) => screen.findByRole('listitem', { name });

// A member chosen from their row: the sheet that shows them, the window of jsdom being narrow.
const chooseMember = async (user: User, name: string) => {
  await user.click(within(await rowOf(name)).getByRole('link'));
  return screen.findByRole('dialog', { name: 'Member' });
};

describe('Settings › Teams (D53)', () => {
  test('Given an organization admin, when the page opens, then every member shows with their teams, the role their row says and their Runner, under the filter and New team', async () => {
    answersAs();
    openPage();

    const ada = await rowOf('Ada');
    expect(within(ada).getByText('Ada (you)')).toBeTruthy();
    expect(within(ada).getByText('Organization admin')).toBeTruthy();
    expect(await within(ada).findByText('Online')).toBeTruthy();
    const bea = await rowOf('Bea');
    expect(within(bea).getByText('Development')).toBeTruthy();
    expect(within(bea).getByText('Member')).toBeTruthy();
    expect(within(bea).getByText('Offline')).toBeTruthy();
    const cleo = await rowOf('Cleo');
    expect(within(cleo).getByText('No team')).toBeTruthy();
    expect(within(cleo).getByText('Not paired')).toBeTruthy();
    expect(await screen.findByText('Acme · 3 members · 2 teams')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'All 3' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Development 2' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Lending 0' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New team' })).toBeTruthy();
  });

  test('Given a team chosen in the filter, when the list shows, then only its members are there, the team in the URL, with Rename and Add a member; an empty team says so', async () => {
    const user = userEvent.setup();
    answersAs();
    const { router } = openPage();

    await user.click(await screen.findByRole('radio', { name: 'Development 2' }));

    await waitFor(() => expect(router.state.location.search).toBe('?team=team-dev'));
    expect(screen.queryByRole('listitem', { name: 'Cleo' })).toBeNull();
    expect(await rowOf('Bea')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rename Development' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a member' })).toBeTruthy();

    await user.click(screen.getByRole('radio', { name: 'Lending 0' }));
    expect(await screen.findAllByText('No one in this team yet.')).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'All 3' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  test('Given a team admin, when the role of a member is read in their team, then an admin of a team says Team admin, and New team and Rename are not offered', async () => {
    const user = userEvent.setup();
    const adaTeamAdmin: MemberView = {
      id: 'member-ada',
      name: 'Ada',
      email: 'ada@acme.com',
      role: 'member',
      deactivated: false,
      teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
    };
    answersAs(teamAdmin, [adaTeamAdmin].concat(memberViews.slice(1, 2)));
    openPage();

    expect(within(await rowOf('Ada')).getByText('Team admin')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New team' })).toBeNull();
    await user.click(await screen.findByRole('radio', { name: 'Development 2' }));
    expect(await screen.findByRole('button', { name: 'Add a member' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Rename Development' })).toBeNull();
  });

  test('Given a member chosen, when the detail opens, then it says who they are, their teams and what they are doing, and the member is in the URL', async () => {
    const user = userEvent.setup();
    answersAs();
    const { router } = openPage();

    const detail = await chooseMember(user, 'Bea');

    expect(router.state.location.pathname).toBe(pageInTenant('/settings/teams/members/member-bea'));
    expect(within(detail).getByRole('heading', { name: 'Bea' })).toBeTruthy();
    expect(within(detail).getByText('bea@acme.com')).toBeTruthy();
    expect(await within(detail).findByText('bea-laptop · offline')).toBeTruthy();
    expect(within(detail).getByText('Enabled projects')).toBeTruthy();
    expect(within(detail).getByText('Active tickets')).toBeTruthy();
    expect(within(detail).getByText('$3.50')).toBeTruthy();
    expect(within(detail).getByText('Last active')).toBeTruthy();
    expect(within(detail).getByText(/You see their work, not their secrets/)).toBeTruthy();
  });

  test('Given no member in the URL, when the detail is opened from Details, then it shows the first member of the list', async () => {
    const user = userEvent.setup();
    answersAs();
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Details' }));

    const detail = await screen.findByRole('dialog', { name: 'Member' });
    expect(within(detail).getByRole('heading', { name: 'Ada' })).toBeTruthy();
    expect(await within(detail).findByText('ada-mac · online')).toBeTruthy();
    expect(within(detail).getByText('Now')).toBeTruthy();
  });

  test('Given a member the organization does not have in the URL, when the page opens, then it goes back to the list', async () => {
    answersAs();
    const { router } = openPage('/settings/teams/members/member-zed');

    await waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant(TEAMS_PATH)));
  });

  test('Given what the members are doing refused, when the page shows, then the members are listed without their Runner, and the detail says the refusal', async () => {
    const user = userEvent.setup();
    answersAs();
    server.use(
      http.get(apiUrl('/members/activity'), () =>
        refusal(500, { code: 'INTERNAL', message: 'The activity could not be read.' }),
      ),
    );
    openPage();

    const bea = await rowOf('Bea');
    expect(within(bea).queryByText('Offline')).toBeNull();
    const detail = await chooseMember(user, 'Bea');
    expect(await within(detail).findByText('The activity could not be read.')).toBeTruthy();
    expect(within(detail).getByRole('heading', { name: 'Bea' })).toBeTruthy();
  });

  test('Given a plain member, when they choose a colleague, then they read the roles and teams and change nothing: no select, no Remove, no Password link, no Deactivate, no form (D50)', async () => {
    const user = userEvent.setup();
    answersAs(plainMember);
    openPage();

    const detail = await chooseMember(user, 'Bea');

    expect(within(detail).getByText('Role in the organization')).toBeTruthy();
    expect(within(detail).queryByRole('combobox')).toBeNull();
    expect(within(detail).queryByRole('button', { name: /Remove/ })).toBeNull();
    expect(within(detail).queryByRole('button', { name: 'Password link' })).toBeNull();
    expect(within(detail).queryByRole('button', { name: 'Deactivate' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New team' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create invitation' })).toBeNull();
  });
});

describe('Settings › Teams, the roles and the teams of a member (D50)', () => {
  test('Given the last admin, when they make themselves a member, then it asks first, saying only another admin gives it back, and the refusal of the API is said', async () => {
    const user = userEvent.setup();
    let asked = false;
    answersAs();
    server.use(
      http.patch(apiUrl('/members/member-ada/role'), () => {
        asked = true;
        return refusal(409, {
          code: 'LAST_ORGANIZATION_ADMIN',
          message: 'An organization always has an admin: make another member admin first.',
        });
      }),
    );
    openPage();

    const detail = await chooseMember(user, 'Ada');
    await user.selectOptions(within(detail).getByLabelText('Role in the organization'), 'member');
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/Only another admin of the organization/)).toBeTruthy();
    expect(asked).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Make member' }));

    expect(
      await within(detail).findByText(
        'An organization always has an admin: make another member admin first.',
      ),
    ).toBeTruthy();
  });

  test('Given a member, when an admin makes them admin, then it is sent at once: a promotion asks nothing', async () => {
    const user = userEvent.setup();
    let sent: MemberRoleBody | null = null;
    answersAs();
    server.use(
      http.patch(apiUrl('/members/member-bea/role'), async ({ request }) => {
        sent = (await request.json()) as MemberRoleBody;
        return HttpResponse.json(memberViews[1]);
      }),
    );
    openPage();

    const detail = await chooseMember(user, 'Bea');
    await user.selectOptions(within(detail).getByLabelText('Role in the organization'), 'admin');

    await waitFor(() => expect(sent).toEqual({ role: 'admin' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('Given a team admin, when they make themselves a member of their team, then it asks first, saying they lose what they manage', async () => {
    const user = userEvent.setup();
    let sent: TeamMemberBody | null = null;
    answersAs(teamAdmin);
    server.use(
      http.put(apiUrl('/teams/team-dev/members/member-ada'), async ({ request }) => {
        sent = (await request.json()) as TeamMemberBody;
        return HttpResponse.json(developmentTeam);
      }),
    );
    openPage();

    const detail = await chooseMember(user, 'Ada');
    await user.selectOptions(within(detail).getByLabelText('Role in Development'), 'member');
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText(/You will no longer manage the members of Development/),
    ).toBeTruthy();
    expect(sent).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Make member' }));

    await waitFor(() => expect(sent).toEqual({ role: 'member' }));
  });

  test('Given a team admin, when they take a member out of their team, then it asks first, and the member is taken out once confirmed', async () => {
    const user = userEvent.setup();
    let removed = '';
    answersAs(teamAdmin);
    server.use(
      http.delete(apiUrl('/teams/team-dev/members/member-bea'), ({ request }) => {
        removed = request.url;
        return HttpResponse.json(lendingTeam);
      }),
    );
    openPage();

    const detail = await chooseMember(user, 'Bea');
    await user.click(within(detail).getByRole('button', { name: 'Remove Bea from Development' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Remove Bea from Development?')).toBeTruthy();
    expect(removed).toBe('');
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(removed).toMatch(/\/teams\/team-dev\/members\/member-bea$/));
  });

  test('Given a member in no team, when an admin adds them to a team from their detail, then they are put in it as a member', async () => {
    const user = userEvent.setup();
    let sent = '';
    answersAs();
    server.use(
      http.put(apiUrl('/teams/team-lending/members/member-cleo'), async ({ request }) => {
        sent = JSON.stringify(await request.json());
        return HttpResponse.json(lendingTeam);
      }),
    );
    openPage();

    const detail = await chooseMember(user, 'Cleo');
    expect(within(detail).getByText(/In no team: they run nothing/)).toBeTruthy();
    await user.selectOptions(await within(detail).findByLabelText('Add to a team'), 'team-lending');

    await waitFor(() => expect(sent).toBe('{"role":"member"}'));
  });

  test('Given a team chosen, when its admin adds a member of the organization from the bar, then the one picked is put in it as a member', async () => {
    const user = userEvent.setup();
    let added = '';
    answersAs(teamAdmin);
    server.use(
      http.put(apiUrl('/teams/team-dev/members/member-cleo'), ({ request }) => {
        added = request.url;
        return HttpResponse.json(developmentTeam);
      }),
    );
    openPage(`${TEAMS_PATH}?team=team-dev`);

    await user.click(await screen.findByRole('button', { name: 'Add a member' }));
    await user.click(await screen.findByRole('option', { name: /Cleo/ }));

    await waitFor(() => expect(added).toMatch(/\/teams\/team-dev\/members\/member-cleo$/));
  });

  test('Given an organization admin, when they make a team with a name the organization has, then the refusal is said in the dialog until the name is edited; with a new name, it is made and the dialog closes', async () => {
    const user = userEvent.setup();
    answersAs();
    server.use(
      http.post(apiUrl('/teams'), async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        if (name === 'Lending') {
          return refusal(409, {
            code: 'TEAM_NAME_TAKEN',
            message: 'The organization has a team Lending.',
          });
        }
        return HttpResponse.json({ id: 'team-new', name, members: [] });
      }),
    );
    openPage();

    const newTeam = await screen.findByRole('button', { name: 'New team' });
    await user.click(newTeam);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Lending');
    await user.click(within(dialog).getByRole('button', { name: 'Create team' }));
    expect(await within(dialog).findByText('The organization has a team Lending.')).toBeTruthy();

    // The name edited: the refusal spoke of the one sent, and goes.
    await user.clear(within(dialog).getByLabelText('Name'));
    expect(within(dialog).queryByText('The organization has a team Lending.')).toBeNull();
    await user.type(within(dialog).getByLabelText('Name'), 'Payments');
    await user.click(within(dialog).getByRole('button', { name: 'Create team' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(newTeam));
  });
});

describe('Settings › Teams, the invitations (D42, D43)', () => {
  test('Given an open invitation, when the section shows, then it says whom, into what and by whom, with its link to copy and Revoke', async () => {
    answersAs();
    openPage();

    const ezra = await screen.findByRole('listitem', { name: 'ezra@acme.com' });
    expect(within(ezra).getByText(/Development · Member · invited by Ada · expires/)).toBeTruthy();
    expect(
      within(ezra).getByRole('button', { name: 'Copy the link of ezra@acme.com' }),
    ).toBeTruthy();
    expect(screen.getByText(/1 pending/)).toBeTruthy();
    expect(screen.getByText(/No email is sent/)).toBeTruthy();
  });

  test('Given an open invitation, when its link is copied, then it is read from the API into the clipboard; when it is revoked, it asks first', async () => {
    const user = userEvent.setup();
    let revoked = false;
    answersAs();
    server.use(
      get('/invitations/inv-ezra/link', { url: 'http://127.0.0.1:5173/join#tok-ezra' }),
      http.delete(apiUrl('/invitations/inv-ezra'), () => {
        revoked = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    const ezra = await screen.findByRole('listitem', { name: 'ezra@acme.com' });
    await user.click(within(ezra).getByRole('button', { name: 'Copy the link of ezra@acme.com' }));
    await waitFor(async () =>
      expect(await navigator.clipboard.readText()).toBe('http://127.0.0.1:5173/join#tok-ezra'),
    );

    await user.click(
      within(ezra).getByRole('button', { name: 'Revoke the invitation of ezra@acme.com' }),
    );
    expect(revoked).toBe(false);
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Revoke' }),
    );
    await waitFor(() => expect(revoked).toBe(true));
  });

  test('Given an organization admin, when they invite a person into a team, then the contract body is sent, the link is copied and the form is empty again', async () => {
    const user = userEvent.setup();
    let sent: CreateInvitationBody | null = null;
    answersAs();
    server.use(
      http.post(apiUrl('/invitations'), async ({ request }) => {
        sent = (await request.json()) as CreateInvitationBody;
        return HttpResponse.json({
          invitation: ezraInvitation,
          url: 'http://127.0.0.1:5173/join#tok-ezra',
        });
      }),
    );
    openPage();

    const form = await screen.findByRole('form', { name: 'Invite a person' });
    await user.type(within(form).getByLabelText('Email'), 'Ezra@acme.com');
    await user.click(within(form).getByRole('button', { name: 'Create invitation' }));

    await waitFor(async () =>
      expect(await navigator.clipboard.readText()).toBe('http://127.0.0.1:5173/join#tok-ezra'),
    );
    expect(sent).toEqual({
      email: 'ezra@acme.com',
      organizationRole: 'member',
      teamId: 'team-dev',
      teamRole: 'member',
    });
    await waitFor(() =>
      expect((within(form).getByLabelText('Email') as HTMLInputElement).value).toBe(''),
    );
  });

  test('Given an organization admin, when they invite into the organization only, then no team is sent; a team admin is offered neither that nor the organization role', async () => {
    const user = userEvent.setup();
    let sent: CreateInvitationBody | null = null;
    answersAs();
    server.use(
      http.post(apiUrl('/invitations'), async ({ request }) => {
        sent = (await request.json()) as CreateInvitationBody;
        return HttpResponse.json({ invitation: ezraInvitation, url: 'http://x/join#t' });
      }),
    );
    openPage();

    const form = await screen.findByRole('form', { name: 'Invite a person' });
    await user.type(within(form).getByLabelText('Email'), 'hank@acme.com');
    await user.selectOptions(within(form).getByLabelText('Team'), '');
    expect(within(form).queryByLabelText('Role in the team')).toBeNull();
    await user.selectOptions(within(form).getByLabelText('Role in the organization'), 'admin');
    await user.click(within(form).getByRole('button', { name: 'Create invitation' }));

    await waitFor(() =>
      expect(sent).toEqual({ email: 'hank@acme.com', organizationRole: 'admin' }),
    );
  });

  test('Given a team admin, when the form shows, then they invite members into their teams only', async () => {
    answersAs(teamAdmin);
    openPage();

    const form = await screen.findByRole('form', { name: 'Invite a person' });
    expect(within(form).queryByLabelText('Role in the organization')).toBeNull();
    const team = within(form).getByLabelText('Team');
    expect(within(team).queryByRole('option', { name: 'None: the organization only' })).toBeNull();
    expect(within(team).queryByRole('option', { name: 'Lending' })).toBeNull();
  });

  test('Given a wrong email, when the invitation is sent, then the form refuses it beside the field and nothing reaches the API', async () => {
    const user = userEvent.setup();
    let posted = false;
    answersAs();
    server.use(
      http.post(apiUrl('/invitations'), () => {
        posted = true;
        return HttpResponse.json({});
      }),
    );
    openPage();

    const form = await screen.findByRole('form', { name: 'Invite a person' });
    await user.type(within(form).getByLabelText('Email'), 'ezra');
    await user.click(within(form).getByRole('button', { name: 'Create invitation' }));

    expect(await within(form).findByText('Enter an email address.')).toBeTruthy();
    expect(posted).toBe(false);
  });
});

// Bea's work, as the dialog of Deactivate reads it: nothing, or one of each kind.
const NOTHING: LiveWorkView = {
  builderTickets: [],
  plans: [],
  sessions: [],
  openTickets: 0,
  openHumanActions: 0,
};

const deactivationOf = (blocked: boolean, liveWork: LiveWorkView): DeactivationView => ({
  member: { id: 'member-bea', name: 'Bea' },
  blocked,
  liveWork,
});

const NOTHING_LIVE = deactivationOf(false, NOTHING);

const BEA_AT_WORK = deactivationOf(true, {
  builderTickets: [{ id: 'bt-7', key: 'PAY-7', summary: 'Round the last instalment' }],
  plans: [{ id: 'plan-refunds', title: 'Refunds' }],
  sessions: [{ id: 'run-9', name: 'Resolver 2', ticketKey: 'PAY-7' }],
  openTickets: 2,
  openHumanActions: 1,
});

// Bea chosen, and Deactivate at the foot of her detail.
const openDeactivate = async (user: User, opened = false) => {
  const detail = opened
    ? await screen.findByRole('dialog', { name: 'Member' })
    : await chooseMember(user, 'Bea');
  await user.click(within(detail).getByRole('button', { name: 'Deactivate' }));
  return screen.findByRole('dialog', { name: 'Deactivate Bea?' });
};

describe('Settings › Teams, deactivating a member (D74)', () => {
  test('Given a member with live work, when an admin opens Deactivate, then it lists each kind with its links, and offers no Deactivate', async () => {
    const user = userEvent.setup();
    answersAs();
    server.use(get('/members/member-bea/deactivation', BEA_AT_WORK));
    openPage();

    const dialog = await openDeactivate(user);

    expect(
      await within(dialog).findByText(
        'Bea still has work in progress. Reassign or finish it first:',
      ),
    ).toBeTruthy();
    expect(within(dialog).getByText('1 Builder ticket:')).toBeTruthy();
    expect(within(dialog).getByRole('link', { name: 'PAY-7' }).getAttribute('href')).toBe(
      pageInTenant('/builder/bt-7'),
    );
    expect(within(dialog).getByRole('link', { name: 'Refunds' }).getAttribute('href')).toBe(
      pageInTenant('/plans/plan-refunds'),
    );
    expect(
      within(dialog).getByRole('link', { name: 'Resolver 2 · PAY-7' }).getAttribute('href'),
    ).toBe(pageInTenant('/runs/run-9'));
    expect(within(dialog).getByText('2 open tickets of the resolvers')).toBeTruthy();
    expect(within(dialog).getByText('1 open item waiting for them')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Deactivate Bea' })).toBeNull();
  });

  test('Given the dialog closed on work since finished, when it opens again, then the work is read again, the last answer not shown', async () => {
    const user = userEvent.setup();
    answersAs();
    server.use(get('/members/member-bea/deactivation', BEA_AT_WORK));
    openPage();
    const dialog = await openDeactivate(user);
    expect(await within(dialog).findByText(/still has work in progress/)).toBeTruthy();
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Deactivate Bea?' })).toBeNull(),
    );
    server.use(
      http.get(apiUrl('/members/member-bea/deactivation'), async () => {
        await delay(50);
        return HttpResponse.json(NOTHING_LIVE);
      }),
    );

    const reopened = await openDeactivate(user, true);

    expect(within(reopened).getByRole('status', { name: 'Reading the work of Bea' })).toBeTruthy();
    expect(within(reopened).queryByText(/still has work in progress/)).toBeNull();
    expect(
      await within(reopened).findByText(/Bea leaves the organization and is signed out/),
    ).toBeTruthy();
  });

  test('Given a member with no live work, when an admin confirms, then it is sent once and the dialog closes', async () => {
    const user = userEvent.setup();
    const sent: string[] = [];
    answersAs();
    server.use(
      get('/members/member-bea/deactivation', NOTHING_LIVE),
      http.post(apiUrl('/members/member-bea/deactivate'), ({ request }) => {
        sent.push(request.url);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    const dialog = await openDeactivate(user);
    expect(
      await within(dialog).findByText(/Bea leaves the organization and is signed out/),
    ).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate Bea' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Deactivate Bea?' })).toBeNull(),
    );
    expect(sent).toHaveLength(1);
  });

  test('Given work come since the dialog opened, when an admin confirms, then the refusal is said in the dialog', async () => {
    const user = userEvent.setup();
    answersAs();
    server.use(
      get('/members/member-bea/deactivation', NOTHING_LIVE),
      http.post(apiUrl('/members/member-bea/deactivate'), () =>
        refusal(409, {
          code: 'MEMBER_HAS_LIVE_WORK',
          message: 'Bea still has work in progress: reassign or finish it first.',
        }),
      ),
    );
    openPage();

    const dialog = await openDeactivate(user);
    await user.click(await within(dialog).findByRole('button', { name: 'Deactivate Bea' }));

    expect(
      await screen.findByText('Bea still has work in progress: reassign or finish it first.'),
    ).toBeTruthy();
  });

  test('Given a member deactivated and the admin themselves, when each is chosen, then the deactivated one is badged and changed by nothing, and the admin cannot deactivate themselves', async () => {
    const user = userEvent.setup();
    answersAs(meView(), memberViews.concat(deactivatedMember));
    openPage();

    const dan = await rowOf('Dan');
    expect(within(dan).getByText('Deactivated')).toBeTruthy();
    const danDetail = await chooseMember(user, 'Dan');
    expect(within(danDetail).queryByRole('combobox')).toBeNull();
    expect(within(danDetail).queryByRole('button', { name: 'Deactivate' })).toBeNull();
    await user.click(within(danDetail).getByRole('button', { name: 'Close' }));

    const adaDetail = await chooseMember(user, 'Ada');
    expect(within(adaDetail).getByLabelText('Role in the organization')).toBeTruthy();
    expect(within(adaDetail).queryByRole('button', { name: 'Deactivate' })).toBeNull();
    expect(within(adaDetail).queryByRole('button', { name: 'Password link' })).toBeNull();
  });
});

describe('Settings › Teams, a password link for a member (D115)', () => {
  test('Given another member, when an admin chooses Password link, then the link is made once and shown to copy, with what it does for them', async () => {
    const user = userEvent.setup();
    const made: string[] = [];
    answersAs();
    server.use(
      http.post(apiUrl('/members/member-bea/password-link'), ({ request }) => {
        made.push(request.url);
        return HttpResponse.json({ url: 'http://localhost:5173/password#tok-bea' });
      }),
    );
    openPage();

    const detail = await chooseMember(user, 'Bea');
    await user.click(within(detail).getByRole('button', { name: 'Password link' }));

    const dialog = await screen.findByRole('dialog', { name: 'Password link for Bea' });
    expect(
      within(dialog).getByText(
        /It sets their password once, within 24 hours, and ends their sign-ins/,
      ),
    ).toBeTruthy();
    expect(
      ((await within(dialog).findByLabelText('Password link')) as HTMLInputElement).value,
    ).toBe('http://localhost:5173/password#tok-bea');
    expect(made).toHaveLength(1);
  });

  test('Given a member deactivated meanwhile, when an admin chooses Password link, then the refusal of the API is said in the dialog', async () => {
    const user = userEvent.setup();
    answersAs();
    server.use(
      http.post(apiUrl('/members/member-bea/password-link'), () =>
        refusal(400, {
          code: 'PASSWORD_LINK_FOR_DEACTIVATED',
          message: 'Bea is deactivated: invite them again first.',
        }),
      ),
    );
    openPage();

    const detail = await chooseMember(user, 'Bea');
    await user.click(within(detail).getByRole('button', { name: 'Password link' }));

    const dialog = await screen.findByRole('dialog', { name: 'Password link for Bea' });
    expect(
      await within(dialog).findByText('Bea is deactivated: invite them again first.'),
    ).toBeTruthy();
  });
});
