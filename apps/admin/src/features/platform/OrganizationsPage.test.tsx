import type { PlatformOrganizationSummary } from '@tillerly/contracts/platform/platform.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { superAdminView } from '@/mocks/fixtures/members';
import { acmeSummary, globexSummary } from '@/mocks/fixtures/platform';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { OrganizationsPage } from './OrganizationsPage';

// The organizations of the control panel, through the DOM with MSW typed by the contract: each
// listed with its counts, its date and a link to its registry; none, the empty state naming its
// action; a caller who is no super admin, the API's refusal; New organization sent trimmed and the
// list read again, or refused by the form with nothing sent.
const ORGANIZATIONS = '/platform/organizations';

const openPage = () => renderPage(<OrganizationsPage />, { route: '/', me: superAdminView });

describe('The organizations of the control panel (/admin)', () => {
  test('Given organizations, when the panel opens, then each is listed with its people, teams and open invitations counted, its creation date, and a link to its registry', async () => {
    server.use(get(ORGANIZATIONS, [acmeSummary, globexSummary]));
    openPage();

    const acme = (await screen.findByRole('link', { name: 'Acme' })).closest('tr') as HTMLElement;
    expect(within(acme).getByRole('link', { name: 'Acme' }).getAttribute('href')).toBe(
      '/organizations/org-acme',
    );
    expect(
      within(acme)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Acme', '1', '3', '2', '2', '01 Oct 2026']);
    expect(screen.getByRole('link', { name: 'Globex Logistics' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New organization' })).toBeTruthy();
  });

  test('Given no organization yet, when the panel opens, then it says so and names the action that fills it', async () => {
    server.use(get(ORGANIZATIONS, []));
    openPage();

    expect(await screen.findByText('No organizations yet. Create the first one.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New organization' })).toBeTruthy();
  });

  test('Given a caller who is no super admin, when the list is read, then the API’s refusal is said', async () => {
    server.use(
      http.get(apiUrl(ORGANIZATIONS), () =>
        refusal(403, {
          code: 'NOT_A_SUPER_ADMIN',
          message: 'Only a super admin opens the control panel.',
        }),
      ),
    );
    openPage();

    expect(await screen.findByText('Only a super admin opens the control panel.')).toBeTruthy();
  });

  test('Given New organization, when a name is given, then it is sent trimmed, the dialog closes and the list is read again with it', async () => {
    const user = userEvent.setup();
    let listed: PlatformOrganizationSummary[] = [acmeSummary];
    let sent: unknown = null;
    server.use(
      http.get(apiUrl(ORGANIZATIONS), () => HttpResponse.json(listed)),
      http.post(apiUrl(ORGANIZATIONS), async ({ request }) => {
        sent = await request.json();
        listed = [acmeSummary, globexSummary];
        return HttpResponse.json({
          id: globexSummary.id,
          name: globexSummary.name,
          createdAt: globexSummary.createdAt,
        });
      }),
    );
    openPage();

    await screen.findByRole('link', { name: 'Acme' });
    await user.click(screen.getByRole('button', { name: 'New organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'New organization' });
    await user.type(within(dialog).getByLabelText('Name'), '  Globex Logistics ');
    await user.click(within(dialog).getByRole('button', { name: 'Create organization' }));

    expect(await screen.findByRole('link', { name: 'Globex Logistics' })).toBeTruthy();
    expect(sent).toEqual({ name: 'Globex Logistics' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('Given New organization with no name, when it is created, then the form says why and nothing reaches the API', async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      get(ORGANIZATIONS, []),
      http.post(apiUrl(ORGANIZATIONS), () => {
        posted = true;
        return HttpResponse.json({});
      }),
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: 'New organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'New organization' });
    await user.click(within(dialog).getByRole('button', { name: 'Create organization' }));

    expect(await within(dialog).findByText('Enter a name of at most 100 characters.')).toBeTruthy();
    expect(posted).toBe(false);
  });
});
