import { expect, test } from './support/answers';
import { seedConfinedSession } from './support/runs';
import { signIn } from './support/stack-api';
// The sandbox of a session in its page's details pane (D133), on a confined session seeded in the
// database with its destinations (the stack runs no Runner): Confined, the harness's version, hosts
// logged and content never, the refused destination first with its rule, the table open and its
// rule read whole inside the pane; one refused nothing, its destinations behind a button that opens
// them.

const SESSION_ID = 'e2e-sandbox-session';
const CLOSED_SESSION_ID = 'e2e-sandbox-closed-session';
// The rule of a host the network's closure refused (D202), as the run page says it.
const NOT_ALLOWED = 'not a registry nor a destination of your Policy';

// The sandbox of a session (D133), in its page's details: what its Runner reported of where its
// commands went.
test.describe('The run page: the sandbox a session ran in (D133)', () => {
  test('Given a confined session whose proxy refused the loopback, when the member opens its page, then its details say it was confined on its harness’s version, hosts logged and content never, and list its destinations open, the refused first with its rule', async ({
    page,
  }) => {
    await signIn(page);
    await seedConfinedSession({
      id: SESSION_ID,
      harnessVersion: '2.1.280 (Claude Code)',
      destinations: [
        { host: 'registry.npmjs.org', port: 443, connections: 184, refused: null },
        { host: '127.0.0.1', port: 5432, connections: 2, refused: 'loopback' },
      ],
      otherDestinations: 0,
    });

    await page.goto(`/runs/${SESSION_ID}`);

    const details = page.getByRole('complementary', { name: 'Session' });
    await expect(details.getByText('Confined')).toBeVisible();
    await expect(details.getByText('2.1.280 (Claude Code)')).toBeVisible();
    await expect(details.getByText('Hosts logged. Content never.')).toBeVisible();
    const rows = details.getByRole('row');
    await expect(rows.nth(1)).toContainText('127.0.0.1:5432');
    await expect(rows.nth(1)).toContainText('the loopback is out of reach');
    await expect(rows.nth(2)).toContainText('registry.npmjs.org:443');
    // Open, its button says what it does; the refusal is read whole inside the pane, never cut at
    // its edge.
    await expect(details.getByRole('button', { name: 'Hide the destinations' })).toBeVisible();
    const pane = await details.boundingBox();
    const refusal = await details.getByText('the loopback is out of reach').boundingBox();
    expect(refusal).not.toBeNull();
    expect(pane).not.toBeNull();
    expect((refusal?.x ?? 0) + (refusal?.width ?? 0)).toBeLessThanOrEqual(
      (pane?.x ?? 0) + (pane?.width ?? 0),
    );
  });

  test('Given a confined session whose proxy refused a host by the network’s closure, when the member opens its page, then that host is listed first with its rule, read whole inside the pane, and a registry passed (D202)', async ({
    page,
  }) => {
    await signIn(page);
    await seedConfinedSession({
      id: CLOSED_SESSION_ID,
      harnessVersion: '2.1.280 (Claude Code)',
      destinations: [
        { host: 'registry.npmjs.org', port: 443, connections: 40, refused: null },
        { host: 'nexus.acme.test', port: 443, connections: 1, refused: 'not_allowed' },
      ],
      otherDestinations: 0,
    });

    await page.goto(`/runs/${CLOSED_SESSION_ID}`);

    const details = page.getByRole('complementary', { name: 'Session' });
    const rows = details.getByRole('row');
    await expect(rows.nth(1)).toContainText('nexus.acme.test:443');
    await expect(rows.nth(1)).toContainText(NOT_ALLOWED);
    await expect(rows.nth(2)).toContainText('registry.npmjs.org:443');
    const pane = await details.boundingBox();
    const refusal = await details.getByText(NOT_ALLOWED).boundingBox();
    expect(refusal).not.toBeNull();
    expect(pane).not.toBeNull();
    expect((refusal?.x ?? 0) + (refusal?.width ?? 0)).toBeLessThanOrEqual(
      (pane?.x ?? 0) + (pane?.width ?? 0),
    );
  });

  test('Given a confined session that was refused nothing, when the member opens its page, then its destinations wait behind a button, which opens them', async ({
    page,
  }) => {
    await signIn(page);
    await seedConfinedSession({
      id: SESSION_ID,
      harnessVersion: '2.1.280 (Claude Code)',
      destinations: [{ host: 'pypi.org', port: 443, connections: 12, refused: null }],
      otherDestinations: 4,
    });

    await page.goto(`/runs/${SESSION_ID}`);
    await expect(page.getByText('and 4 more not kept')).toBeVisible();
    await expect(page.getByText('pypi.org:443')).toBeHidden();
    await page.getByRole('button', { name: 'Show the destination' }).click();

    await expect(page.getByText('pypi.org:443')).toBeVisible();
  });
});
