import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { ResolverLimitRow } from './ResolverLimitRow';
import { resolverWrites } from './test-resolvers';

// The organization's limit of resolvers, a row of Settings › Organization, through the DOM with MSW
// typed by the contract: an admin's limit with what it limits, one up and one down offered; raised,
// sent at once; lowered, asked first, saying the members above it are brought down — Cancel sends
// nothing —; a refusal said under the stepper; a member sees no row.
const LOWER = { name: 'Lower the limit' };
const RAISE = { name: 'Raise the limit' };

// The row as an admin of the organization reads it, once the actors are read.
const openAsAdmin = async () => {
  const me = meView();
  server.use(get('/me', me));
  renderPage(<ResolverLimitRow />, { me });
  const row = await screen.findByRole('region', { name: 'Tickets worked at once' });
  await within(row).findByRole('group', { name: 'Most tickets a member works at once' });
  return row;
};

describe("The organization's limit, a row of Settings › Organization (D72)", () => {
  test('Given an admin and a limit of 3, when the row is drawn, then it shows 3 of the 5 the API allows, what it limits, and can go one up or down', async () => {
    resolverWrites();

    const row = await openAsAdmin();

    expect(within(row).getByRole('status').textContent).toBe('3');
    expect(within(row).getByText('Up to 3 tickets per member.')).toBeTruthy();
    expect(
      within(row).getByText(
        'Each member chooses how many tickets they work at once, on Settings › Harness, up to this limit. One who never chose works the limit itself, so raising it raises theirs.',
      ),
    ).toBeTruthy();
    expect(within(row).getByRole('button', LOWER)).toHaveProperty('disabled', false);
    expect(within(row).getByRole('button', RAISE)).toHaveProperty('disabled', false);
  });

  test('Given an admin, when they raise the limit, then it is sent at once', async () => {
    const user = userEvent.setup();
    const { limits } = resolverWrites();
    const row = await openAsAdmin();

    await user.click(within(row).getByRole('button', RAISE));

    await waitFor(() => expect(limits).toEqual([{ instances: 4 }]));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('Given an admin, when they lower the limit, then it asks first, saying the members above it are brought down: Cancel sends nothing, Lower to 2 sends it', async () => {
    const user = userEvent.setup();
    const { limits } = resolverWrites();
    const row = await openAsAdmin();

    await user.click(within(row).getByRole('button', LOWER));
    expect(await screen.findByText('Lower the limit to 2?')).toBeTruthy();
    expect(
      screen.getByText(/Members working more than 2 tickets at once are brought down to 2\./),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(limits).toEqual([]);

    await user.click(within(row).getByRole('button', LOWER));
    await user.click(await screen.findByRole('button', { name: 'Lower to 2' }));

    await waitFor(() => expect(limits).toEqual([{ instances: 2 }]));
  });

  test('Given a change the API refuses, then its refusal is said under the stepper', async () => {
    const user = userEvent.setup();
    resolverWrites();
    server.use(
      http.patch(apiUrl('/actors/actor-resolver/configuration'), () =>
        refusal(403, { code: 'NOT_AN_ORGANIZATION_ADMIN', message: 'Only an admin may.' }),
      ),
    );
    const row = await openAsAdmin();

    await user.click(within(row).getByRole('button', RAISE));

    expect(await within(row).findByText('Only an admin may.')).toBeTruthy();
  });

  test('Given a member who is not an admin, when the page draws the row, then there is none', async () => {
    resolverWrites();
    const me = meView({ role: 'member' });
    server.use(get('/me', me));
    renderPage(<ResolverLimitRow />, { me });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('region', { name: 'Tickets worked at once' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Most tickets a member works at once' })).toBeNull();
  });

  test("Given a person's own tenant, when the row is drawn and the limit lowered, then its words are theirs: no organization, no member (D174)", async () => {
    const user = userEvent.setup();
    resolverWrites();
    const me = meView();
    server.use(get('/me', me));
    renderPage(<ResolverLimitRow />, {
      route: '/t/tenant-ada/settings/organization',
      path: '/t/:tenantId/settings/organization',
      me,
    });
    const row = await screen.findByRole('region', { name: 'Tickets worked at once' });

    await within(row).findByRole('group', { name: 'Most tickets you work at once' });
    expect(within(row).getByText('Up to 3 tickets at once.')).toBeTruthy();
    expect(
      within(row).getByText(
        'You choose how many tickets you work at once on Settings › Harness, up to this limit. Until you choose, you work the limit itself, so raising it raises yours.',
      ),
    ).toBeTruthy();
    await user.click(within(row).getByRole('button', LOWER));
    expect(
      await screen.findByText(
        /^If you work more than 2 tickets at once, you are brought down to 2\./,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/[Mm]ember|organization/)).toBeNull();
  });
});
