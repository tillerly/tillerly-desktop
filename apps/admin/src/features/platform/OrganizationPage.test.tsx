import type { PlatformOrganizationRegistry } from '@tillerly/contracts/platform/platform.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { platformInvitationFor } from '@/mocks/fixtures/invitations';
import { superAdminView } from '@/mocks/fixtures/members';
import { acmeRegistry, globexRegistry, registryWithInvitations } from '@/mocks/fixtures/platform';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { OrganizationPage } from './OrganizationPage';

// An organization's registry in the control panel, through the DOM with MSW typed by the contract:
// its title the way to it, its people, teams and open invitations counted, a new one's empty lists;
// an organization not there, the API's refusal under its title and no Invite; Invite (an admin by
// default on a new organization, the contract's body, the link shown, a refusal in the dialog);
// Copy link and the revocation on the platform's own invitation only; a password link for a person
// still there, made once, and its refusal.
const ACME = '/platform/organizations/org-acme';
const GLOBEX = '/platform/organizations/org-globex';

// The page as the app renders it: its expiry tooltips need the app's provider.
const openPage = (organizationId = 'org-acme') =>
  renderPage(
    <TooltipProvider>
      <OrganizationPage organizationId={organizationId} />
    </TooltipProvider>,
    { route: `/organizations/${organizationId}`, me: superAdminView },
  );

// The row of the table that holds a text.
const rowOf = async (text: string) => (await screen.findByText(text)).closest('tr') as HTMLElement;

describe('An organization’s registry in the control panel', () => {
  test('Given an organization, when its page opens, then its title is the way to it, and its people, teams and open invitations show, each counted', async () => {
    server.use(get(ACME, acmeRegistry));
    openPage();

    const title = await screen.findByRole('heading', { name: /Acme$/, level: 1 });
    expect(within(title).getByRole('link', { name: 'Organizations' }).getAttribute('href')).toBe(
      '/',
    );
    expect(screen.getByText(/Created on 01 Oct 2026/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'People 3', level: 2 })).toBeTruthy();
    const dan = await rowOf('dan@acme.com');
    expect(within(dan).getByText('Deactivated')).toBeTruthy();
    expect(within(dan).getByText('Admin')).toBeTruthy();
    expect(within(await rowOf('Development')).getByText('2')).toBeTruthy();
    expect(within(await rowOf('hank@acme.com')).getByText('A super admin')).toBeTruthy();
    expect(within(await rowOf('ezra@acme.com')).getByText('Ada')).toBeTruthy();
  });

  test('Given a new organization, when its page opens, then each list says it is empty, and who fills it', async () => {
    server.use(get(GLOBEX, globexRegistry));
    openPage('org-globex');

    expect(
      await screen.findByText('No one yet. Invite the first admin of the organization.'),
    ).toBeTruthy();
    expect(
      screen.getByText('No teams yet: the admins of the organization make them.'),
    ).toBeTruthy();
    expect(screen.getByText('No open invitations.')).toBeTruthy();
  });

  test('Given an organization that is not there, when its page opens, then the API’s refusal is said under its title, which still leads back, and nothing offers to invite', async () => {
    server.use(
      http.get(apiUrl('/platform/organizations/org-gone'), () =>
        refusal(404, { code: 'ORGANIZATION_NOT_FOUND', message: 'No organization org-gone.' }),
      ),
    );
    openPage('org-gone');

    expect(await screen.findByText('No organization org-gone.')).toBeTruthy();
    expect(
      within(screen.getByRole('heading', { level: 1 })).getByRole('link', {
        name: 'Organizations',
      }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull();
  });

  test('Given a new organization, when the super admin invites a person, then its first admin is invited by default, the contract body is sent and the link is shown to copy', async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    server.use(
      get(GLOBEX, globexRegistry),
      http.post(apiUrl(`${GLOBEX}/invitations`), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          invitation: platformInvitationFor('irene@globex.example'),
          url: 'http://127.0.0.1:5173/join#tok-irene',
        });
      }),
    );
    openPage('org-globex');

    await user.click(await screen.findByRole('button', { name: 'Invite' }));
    const dialog = await screen.findByRole('dialog', { name: 'Invite a person' });
    expect(
      (within(dialog).getByLabelText('Role in the organization') as HTMLSelectElement).value,
    ).toBe('admin');
    await user.type(within(dialog).getByLabelText('Email'), 'Irene@Globex.example');
    await user.click(within(dialog).getByRole('button', { name: 'Create invitation' }));

    expect(
      await within(dialog).findByDisplayValue('http://127.0.0.1:5173/join#tok-irene'),
    ).toBeTruthy();
    expect(within(dialog).getByText(/Send this link to irene@globex.example/)).toBeTruthy();
    expect(sent).toEqual({ email: 'irene@globex.example', organizationRole: 'admin' });
  });

  test('Given an invitation the API refuses, when it is created, then its sentence is said in the dialog', async () => {
    const user = userEvent.setup();
    server.use(
      get(ACME, acmeRegistry),
      http.post(apiUrl(`${ACME}/invitations`), () =>
        refusal(409, {
          code: 'ALREADY_INVITED',
          message:
            'hank@acme.com has an open invitation already: copy its link, or revoke it first.',
        }),
      ),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Invite' }));
    const dialog = await screen.findByRole('dialog', { name: 'Invite a person' });
    expect(
      (within(dialog).getByLabelText('Role in the organization') as HTMLSelectElement).value,
    ).toBe('member');
    await user.type(within(dialog).getByLabelText('Email'), 'hank@acme.com');
    await user.click(within(dialog).getByRole('button', { name: 'Create invitation' }));

    expect(await within(dialog).findByText(/has an open invitation already/)).toBeTruthy();
  });

  test('Given the open invitations, when the panel lists them, then only the platform’s own has Copy link and its menu; a member’s has neither', async () => {
    server.use(get(ACME, acmeRegistry));
    openPage();

    const hank = await rowOf('hank@acme.com');
    expect(within(hank).getByRole('button', { name: 'Copy link' })).toBeTruthy();
    expect(
      within(hank).getByRole('button', { name: 'Actions for the invitation of hank@acme.com' }),
    ).toBeTruthy();
    const ezra = await rowOf('ezra@acme.com');
    expect(within(ezra).queryByRole('button')).toBeNull();
  });

  test('Given the platform’s invitation, when its link is copied, then it is read from the platform’s route and the clipboard holds it', async () => {
    const user = userEvent.setup();
    server.use(
      get(ACME, acmeRegistry),
      get(`${ACME}/invitations/inv-hank/link`, { url: 'http://127.0.0.1:5173/join#tok-hank' }),
    );
    openPage();

    await user.click(
      within(await rowOf('hank@acme.com')).getByRole('button', { name: 'Copy link' }),
    );

    await waitFor(async () =>
      expect(await navigator.clipboard.readText()).toBe('http://127.0.0.1:5173/join#tok-hank'),
    );
  });

  test('Given the platform’s invitation, when it is revoked, then it asks first, and only once confirmed is it revoked and the registry read again', async () => {
    const user = userEvent.setup();
    let registry: PlatformOrganizationRegistry = acmeRegistry;
    let revoked = false;
    server.use(
      http.get(apiUrl(ACME), () => HttpResponse.json(registry)),
      http.delete(apiUrl(`${ACME}/invitations/inv-hank`), () => {
        revoked = true;
        registry = registryWithInvitations(acmeRegistry, acmeRegistry.invitations.slice(0, 1));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    const hank = await rowOf('hank@acme.com');
    await user.click(
      within(hank).getByRole('button', { name: 'Actions for the invitation of hank@acme.com' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Revoke' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Revoke the invitation of hank@acme.com?')).toBeTruthy();
    expect(revoked).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(screen.queryByText('hank@acme.com')).toBeNull());
    expect(revoked).toBe(true);
  });

  test('Given the people, when the panel offers password links, then a member still there has one as an admin has, none deactivated, and it is made and shown once to copy', async () => {
    const user = userEvent.setup();
    let made = 0;
    server.use(
      get(ACME, acmeRegistry),
      http.post(apiUrl(`${ACME}/members/member-bea/password-link`), () => {
        made += 1;
        return HttpResponse.json({ url: 'http://127.0.0.1:5173/password#tok-bea' });
      }),
    );
    openPage();

    expect(within(await rowOf('dan@acme.com')).queryByRole('button')).toBeNull();
    expect(
      within(await rowOf('ada@acme.com')).getByRole('button', { name: 'Actions for Ada' }),
    ).toBeTruthy();
    await user.click(
      within(await rowOf('bea@acme.com')).getByRole('button', { name: 'Actions for Bea' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Password link' }));

    const dialog = await screen.findByRole('dialog', { name: 'Password link for Bea' });
    expect(
      ((await within(dialog).findByLabelText('Password link')) as HTMLInputElement).value,
    ).toBe('http://127.0.0.1:5173/password#tok-bea');
    expect(made).toBe(1);
  });

  test('Given a person the API will not make a link for, when Password link is chosen, then its sentence is said in the dialog', async () => {
    const user = userEvent.setup();
    server.use(
      get(ACME, acmeRegistry),
      http.post(apiUrl(`${ACME}/members/member-ada/password-link`), () =>
        refusal(409, {
          code: 'PASSWORD_LINK_FOR_DEACTIVATED',
          message: 'Ada is deactivated: invite them again first.',
        }),
      ),
    );
    openPage();

    await user.click(
      within(await rowOf('ada@acme.com')).getByRole('button', { name: 'Actions for Ada' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Password link' }));

    const dialog = await screen.findByRole('dialog', { name: 'Password link for Ada' });
    expect(await within(dialog).findByText(/Ada is deactivated/)).toBeTruthy();
  });
});
