import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { resolverWrites } from './test-resolvers';
import { TicketsAtOnceRow } from './TicketsAtOnceRow';

// A member's own resolvers, a row of Settings › Harness, through the DOM with MSW typed by the
// contract: their number with the limit said, one up and one down offered; one more sent at once;
// one fewer asked first, naming the resolver whose tickets wait, nothing sent on Cancel;
// `RESOLVERS_BUSY` said under the stepper.
const FEWER = { name: 'Work fewer tickets at once' };
const MORE = { name: 'Work more tickets at once' };

const openRow = async () => {
  renderPage(<TicketsAtOnceRow />);
  return screen.findByRole('region', { name: 'Tickets worked at once' });
};

describe("A member's own resolvers, a row of Settings › Harness (D58)", () => {
  test("Given a member working 2 of the organization's 3, when the row is drawn, then it shows 2 with its resolvers, says the limit, and can go one up or down", async () => {
    resolverWrites();

    const row = await openRow();

    expect(within(row).getByRole('status').textContent).toBe('2');
    expect(
      within(row).getByText('Resolver 1 to Resolver 2. A ticket stays on its resolver.'),
    ).toBeTruthy();
    expect(
      within(row).getByText(
        'How many resolvers run on your machine, one ticket each. Your organization allows up to 3.',
      ),
    ).toBeTruthy();
    expect(within(row).getByRole('button', FEWER)).toHaveProperty('disabled', false);
    expect(within(row).getByRole('button', MORE)).toHaveProperty('disabled', false);
  });

  test("Given a person's own tenant, when the row is drawn, then the limit is theirs, set in Personal settings: no organization named (D174)", async () => {
    resolverWrites();
    const me = meView();
    server.use(get('/me', me));
    renderPage(<TicketsAtOnceRow />, {
      route: '/t/tenant-ada/settings/harness',
      path: '/t/:tenantId/settings/harness',
      me,
    });
    const row = await screen.findByRole('region', { name: 'Tickets worked at once' });

    expect(
      within(row).getByText(
        'How many resolvers run on your machine, one ticket each. Up to 3: the most you set in Personal settings.',
      ),
    ).toBeTruthy();
    expect(within(row).queryByText(/organization/)).toBeNull();
  });

  test('Given one more chosen, when the stepper goes up, then it is sent at once', async () => {
    const user = userEvent.setup();
    const { slots } = resolverWrites();
    const row = await openRow();

    await user.click(within(row).getByRole('button', MORE));

    await waitFor(() => expect(slots).toEqual([{ slots: 3 }]));
  });

  test('Given one fewer chosen, when the stepper goes down, then it asks first, naming the resolver whose tickets wait, and sends nothing on Cancel', async () => {
    const user = userEvent.setup();
    const { slots } = resolverWrites();
    const row = await openRow();

    await user.click(within(row).getByRole('button', FEWER));
    expect(await screen.findByText('Lower your resolvers to 1?')).toBeTruthy();
    expect(
      screen.getByText('The tickets of your resolver 2 wait until you raise it again.'),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(slots).toEqual([]);

    await user.click(within(row).getByRole('button', FEWER));
    await user.click(await screen.findByRole('button', { name: 'Lower to 1' }));
    await waitFor(() => expect(slots).toEqual([{ slots: 1 }]));
  });

  test('Given a session queued on a resolver the lowering turns off, when the API refuses it, then its reason is shown under the stepper', async () => {
    const user = userEvent.setup();
    resolverWrites();
    server.use(
      http.put(apiUrl('/actors/actor-resolver/slots'), () =>
        refusal(409, {
          code: 'RESOLVERS_BUSY',
          message:
            'Your resolver 2 still has a session queued or running: lower your resolvers once it ends',
        }),
      ),
    );
    const row = await openRow();

    await user.click(within(row).getByRole('button', FEWER));
    await user.click(await screen.findByRole('button', { name: 'Lower to 1' }));

    expect(await within(row).findByText(/Your resolver 2 still has a session queued/)).toBeTruthy();
  });
});
