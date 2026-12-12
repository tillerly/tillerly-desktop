import type {
  UpdateTenantSettingsBody,
  TenantSettingsView,
} from '@tillerly/contracts/tenant-settings/tenant-settings.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { actorView } from '@/mocks/fixtures/delivery';
import { meView } from '@/mocks/fixtures/members';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { OrganizationSettingsPage } from './OrganizationSettingsPage';

// Settings › Organization through the DOM (D119), with MSW typed by the contract: an admin's two
// setting rows, the retention and the limit of resolvers, a member's retention alone with no
// select; a longer retention saved at once, a shorter one asked first; one outside the choices
// shown in its place; the API's refusals; Personal settings in a person's own tenant.
const ROUTE = '/settings/organization';

// The settings as the API answers them, and every change it is sent, which it keeps.
const answers = (settings: TenantSettingsView = { logRetentionDays: 30 }) => {
  const sent: UpdateTenantSettingsBody[] = [];
  let current = settings;
  server.use(
    http.get(apiUrl('/settings'), () => HttpResponse.json(current)),
    http.patch(apiUrl('/settings'), async ({ request }) => {
      const body = (await request.json()) as UpdateTenantSettingsBody;
      sent.push(body);
      current = body;
      return HttpResponse.json(current);
    }),
  );
  return sent;
};

const openAs = (me = meView()) => {
  server.use(get('/me', me));
  return renderPage(<OrganizationSettingsPage />, { route: ROUTE, me });
};

const retentionSelect = () => screen.findByRole('combobox', { name: 'Keep the logs for' });

describe('Settings › Organization (D119)', () => {
  test("Given an organization admin, when the page opens, then the log retention shows the organization's, among the choices", async () => {
    answers();
    openAs();

    expect(
      await screen.findByRole('heading', { name: 'Organization settings', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByText('What holds for everyone in Acme.')).toBeTruthy();
    const select = (await retentionSelect()) as HTMLSelectElement;
    expect(select.value).toBe('30');
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      '1 day',
      '7 days',
      '14 days',
      '30 days',
      '60 days',
      '90 days',
      '180 days',
      '365 days',
    ]);
  });

  test('Given a longer retention chosen, then it is saved at once, without asking', async () => {
    const sent = answers();
    openAs();

    await userEvent.selectOptions(await retentionSelect(), '90');

    await waitFor(() => expect(sent).toEqual([{ logRetentionDays: 90 }]));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('Given a shorter retention chosen, then it asks first: Cancel sends nothing, Keep 7 days saves it', async () => {
    const sent = answers();
    openAs();

    await userEvent.selectOptions(await retentionSelect(), '7');
    expect(
      await screen.findByRole('alertdialog', { name: 'Delete the logs older than 7 days?' }),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(sent).toEqual([]);
    expect(((await retentionSelect()) as HTMLSelectElement).value).toBe('30');

    await userEvent.selectOptions(await retentionSelect(), '7');
    await userEvent.click(await screen.findByRole('button', { name: 'Keep 7 days' }));

    await waitFor(() => expect(sent).toEqual([{ logRetentionDays: 7 }]));
    await waitFor(async () =>
      expect(((await retentionSelect()) as HTMLSelectElement).value).toBe('7'),
    );
  });

  test('Given a retention set through the API outside the choices, then the select shows it in its place', async () => {
    answers({ logRetentionDays: 45 });
    openAs();

    const select = (await retentionSelect()) as HTMLSelectElement;
    expect(select.value).toBe('45');
    expect(screen.getByRole('option', { name: '45 days' })).toBeTruthy();
  });

  test('Given a member who is not an admin, when the page opens, then they read the retention, with no select', async () => {
    answers({ logRetentionDays: 1 });
    openAs(meView({ role: 'member' }));

    expect(
      await screen.findByText(
        'The logs are kept for 1 day after their session finishes. An organization admin changes it.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  test('Given a change the API refuses, then its refusal is said under the select', async () => {
    answers();
    server.use(
      http.patch(apiUrl('/settings'), () =>
        refusal(403, { code: 'NOT_AN_ORGANIZATION_ADMIN', message: 'Only an admin may.' }),
      ),
    );
    openAs();

    await userEvent.selectOptions(await retentionSelect(), '90');

    expect(await screen.findByText('Only an admin may.')).toBeTruthy();
  });

  test('Given settings the API cannot read, then its row says why', async () => {
    server.use(
      http.get(apiUrl('/settings'), () =>
        refusal(404, {
          code: 'ORGANIZATION_SETTINGS_NOT_FOUND',
          message: 'This organization has no settings.',
        }),
      ),
    );
    openAs();

    expect(await screen.findByText('This organization has no settings.')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  test('Given an organization admin, when the page opens, then the retention and the most tickets a member works at once are two setting rows, theirs to change; a member reads the retention alone', async () => {
    answers();
    server.use(get('/actors', [actorView('resolver', 3)]));
    const { unmount } = openAs();

    const retention = await screen.findByRole('region', { name: 'Log retention' });
    expect(
      await within(retention).findByRole('combobox', { name: 'Keep the logs for' }),
    ).toBeTruthy();
    const limit = screen.getByRole('region', { name: 'Tickets worked at once' });
    const stepper = await within(limit).findByRole('group', {
      name: 'Most tickets a member works at once',
    });
    expect(within(stepper).getByRole('status').textContent).toBe('3');
    unmount();

    openAs(meView({ role: 'member' }));
    const read = await screen.findByRole('region', { name: 'Log retention' });
    await within(read).findByText(/^The logs are kept for/);
    expect(screen.queryByRole('region', { name: 'Tickets worked at once' })).toBeNull();
  });

  test("Given a person's own tenant, when the page opens, then it says Personal settings, for their own work, naming no organization", async () => {
    answers();
    const me = meView();
    server.use(get('/me', me));
    renderPage(<OrganizationSettingsPage />, {
      route: '/t/tenant-ada/settings/organization',
      path: '/t/:tenantId/settings/organization',
      me,
    });

    expect(
      await screen.findByRole('heading', { name: 'Personal settings', level: 1 }),
    ).toBeTruthy();
    expect(
      screen.getByText('What holds for your own work, outside any organization.'),
    ).toBeTruthy();
    expect(screen.queryByText(/everyone in/)).toBeNull();
  });

  test("Given an organization's tenant in the URL, when the page opens, then it keeps the organization's words", async () => {
    answers();
    const me = meView();
    server.use(get('/me', me));
    renderPage(<OrganizationSettingsPage />, {
      route: '/t/org-acme/settings/organization',
      path: '/t/:tenantId/settings/organization',
      me,
    });

    expect(
      await screen.findByRole('heading', { name: 'Organization settings', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByText('What holds for everyone in Acme.')).toBeTruthy();
  });
});
