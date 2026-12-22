import { NO_GUIDANCE } from '@tillerly/contracts/connectors/connectors.constants';
import type {
  CredentialInputBody,
  CredentialSummary,
} from '@tillerly/contracts/credentials/credentials.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';
import { date } from '@tillerly/ui/lib/format/format';
import { CODEX_GUIDANCE, harnessInUse } from '@/mocks/fixtures/harness';
import { connectorView, ROLE_CONNECTORS } from '@/mocks/fixtures/workspace';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { inAWideWindow } from '@/test/window';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { FirstConnectorRedirect } from './components/FirstConnectorRedirect';
import { ConnectorsPage } from './ConnectorsPage';
import { CONNECTOR_ROUTE, CONNECTORS_PATH } from '@/lib/pages/paths/connectors';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// Proves the Connectors page against MSW typed by the contract, at its two routes: where it goes
// with none chosen, the groups and each row's state, a harness other than Claude Code, no
// connector, the API failing, a credential refused, every write of the detail and its refusals in
// the detail, the edits asked before they are left, and Add a connector with its refusals.
type User = ReturnType<typeof userEvent.setup>;

const REFUSED_MESSAGE = 'Bitbucket refused the credential (401): check it, or create a new one';

// A credential as the API answers it: Bitbucket's, refused by its last test six days before it
// expires, unless told.
const credentialOf = ({
  id = 'cred-bitbucket',
  label = 'Bitbucket token',
  username = 'you@acme.com' as string | null,
  hint = '••••9f2a',
  expiresAt = '2026-10-07T23:59:59.999Z' as string | null,
  expiry = { state: 'expiring', daysLeft: 6 } as CredentialSummary['expiry'],
  status = 'error' as CredentialSummary['status'],
  statusMessage = REFUSED_MESSAGE as string | null,
}: Partial<CredentialSummary> = {}): CredentialSummary => ({
  id,
  label,
  username,
  hint,
  expiresAt,
  expiry,
  status,
  statusMessage,
  validatedAt: '2026-10-01T07:40:00Z',
  updatedAt: '2026-09-12T09:15:00Z',
});

// Authorized in the harness, its server named in it.
const atlassianOf = (
  authMode: ConnectorView['authMode'] = 'harness',
  harnessServerName: string | null = 'Atlassian',
): ConnectorView =>
  connectorView({
    id: 'conn-atlassian',
    key: 'atlassian',
    name: 'Atlassian',
    description: 'ADRs and the domain model, for the agents.',
    kind: 'mcp',
    authMode,
    authScheme: 'basic',
    url: 'https://mcp.atlassian.com/v2/mcp',
    harnessServerName,
    status: 'ok',
    statusMessage: 'Connected in the run of 2026-10-01 08:12 UTC',
    checkedAt: '2026-10-01T08:12:00Z',
    serverName: 'Atlassian',
    usedBy: ['acme-loan-checkout-web', 'acme-instalments-api'],
    roles: ['documentation'],
    group: 'documentation',
    guidance: {
      credentialHelp: 'atlassian',
      harnessHelp: 'atlassian',
      apiUrlExample: null,
      ticketsKey: null,
    },
  });

const ATLASSIAN = atlassianOf();

// The code host, its credential stored here.
const bitbucketOf = (credential: CredentialSummary | null = credentialOf()): ConnectorView =>
  connectorView({
    id: 'conn-bitbucket',
    key: 'bitbucket',
    name: 'Bitbucket',
    description: 'Pull requests, comments, builds of a commit.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    url: 'https://api.bitbucket.org/2.0',
    status: 'error',
    statusMessage: REFUSED_MESSAGE,
    checkedAt: '2026-10-01T07:40:00Z',
    credential,
    usedBy: ['acme-loan-checkout-web'],
    group: 'code_host',
    guidance: {
      credentialHelp: 'bitbucket',
      harnessHelp: null,
      apiUrlExample: null,
      ticketsKey: null,
    },
  });

const BITBUCKET = bitbucketOf();

// A custom MCP server a human added, with no credential yet, unless given one.
const sentryOf = (
  credential: CredentialSummary | null = null,
  url = 'https://mcp.sentry.dev/mcp',
): ConnectorView =>
  connectorView({
    id: 'conn-sentry',
    key: 'sentry',
    name: 'Sentry',
    description: 'Its errors, for the agents.',
    kind: 'mcp',
    authMode: 'credential',
    authScheme: 'bearer',
    url,
    builtIn: false,
    serverName: 'sentry',
    credential,
    guidance: NO_GUIDANCE,
  });

const SENTRY = sentryOf();

const CONNECTORS = [ATLASSIAN, BITBUCKET, SENTRY];

// The built-in connector of a tracker the API's catalogue brings: what a site can be of.
const [jira] = ROLE_CONNECTORS;

// The connector of the URL, as the router gives it to the page.
const ConnectorRoute = () => {
  const { id = null } = useParams();
  return <ConnectorsPage id={id} />;
};

const openPage = (
  connectors: readonly ConnectorView[] = CONNECTORS,
  route: string = '/settings/connectors/conn-bitbucket',
) => {
  server.use(get('/connectors', connectors));
  return renderRoutes(
    [
      {
        path: CONNECTORS_PATH,
        element: (
          <>
            <FirstConnectorRedirect />
            <Toaster />
          </>
        ),
      },
      {
        path: CONNECTOR_ROUTE,
        element: (
          <>
            <ConnectorRoute />
            <Toaster />
          </>
        ),
      },
    ],
    route,
  );
};

// The row of a connector, its link by its name; hidden behind the detail's sheet once it is open.
const rowOf = (name: string): Promise<HTMLElement> =>
  screen.findByRole('link', { name: new RegExp(`^${name}`), hidden: true });

// The detail of a connector: its row chosen, which opens the sheet of a narrow window (jsdom's).
const detailOf = async (user: User, name: string): Promise<HTMLElement> => {
  await user.click(await rowOf(name));
  const sheet = await screen.findByRole('dialog', { name: 'Connector' });
  await within(sheet).findByRole('heading', { name });
  return sheet;
};

const closeSheet = async (user: User) => {
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Connector' })).toBeNull());
};

describe('ConnectorsPage', () => {
  // The harness the member's agents run on: the account its connectors are authorized in (D105).
  beforeEach(() => {
    server.use(get('/harnesses', [harnessInUse()]));
  });

  test('Given the connectors, when the page opens on none, then it goes to the first that blocks runs, and each group lists its rows with their state', async () => {
    const { router } = openPage(CONNECTORS, CONNECTORS_PATH);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        pageInTenant('/settings/connectors/conn-bitbucket'),
      ),
    );
    await screen.findByRole('region', { name: 'Code host' });
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Code host', 'Documentation', 'Other']);
    const bitbucket = await rowOf('Bitbucket');
    expect(bitbucket.getAttribute('aria-current')).toBe('page');
    expect(bitbucket.textContent).toContain(`Refused on ${date('2026-10-01T07:40:00Z')}`);
    expect(bitbucket.querySelector('[data-glyph="failed"]')).not.toBeNull();
    expect((await rowOf('Atlassian')).textContent).toContain('Authorized in Claude');
    expect((await rowOf('Sentry')).textContent).toContain('Not connected');
    expect(
      screen.getByText('An expired or refused credential blocks the runs that need it.'),
    ).toBeTruthy();
  });

  test('Given a harness in use other than Claude Code, when the page opens, then a connector is authorized in its account, its server named in it', async () => {
    const user = userEvent.setup();
    server.use(get('/harnesses', [harnessInUse(CODEX_GUIDANCE)]));
    openPage();

    expect(await screen.findByText('Authorized in ChatGPT')).toBeTruthy();
    const detail = await detailOf(user, 'Atlassian');
    expect(within(detail).getByRole('radio', { name: 'Authorized in ChatGPT' })).toBeTruthy();
    expect(within(detail).getByLabelText('Server name in ChatGPT')).toBeTruthy();
  });

  test('Given the harness in use that cannot be read, when the page opens, then a connector is authorized in the harness', async () => {
    server.use(
      http.get(apiUrl('/harnesses'), () =>
        refusal(500, { code: 'INTERNAL', message: 'Internal error' }),
      ),
    );
    openPage();

    expect(await screen.findByText('Authorized in the harness')).toBeTruthy();
  });

  test('Given a credential with one day left, when its row shows, then the day is singular', async () => {
    openPage([
      bitbucketOf(credentialOf({ expiry: { state: 'expiring', daysLeft: 1 }, status: 'ok' })),
    ]);

    expect(await screen.findByText('Expires in 1 day')).toBeTruthy();
  });

  test('Given a credential on its last valid day, none whole left, when its row shows, then it expires today', async () => {
    openPage([
      bitbucketOf(credentialOf({ expiry: { state: 'expiring', daysLeft: 0 }, status: 'ok' })),
    ]);

    expect(await screen.findByText('Expires today')).toBeTruthy();
  });

  test('Given no connector, when the page opens, then a connector can still be added, and the detail says there is none', async () => {
    const user = userEvent.setup();
    openPage([], CONNECTORS_PATH);

    await user.click(await screen.findByRole('button', { name: 'Details' }));

    expect(
      within(await screen.findByRole('dialog', { name: 'Connector' })).getByText(
        'No connector yet.',
      ),
    ).toBeTruthy();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Add a connector' }));
    expect(await screen.findByRole('menuitem', { name: 'Your own MCP server' })).toBeTruthy();
  });

  test('Given the API failing, when the page opens, then it says what failed under the heading, and no row', async () => {
    server.use(
      http.get(apiUrl('/connectors'), () =>
        refusal(500, { code: 'INTERNAL', message: 'Internal error' }),
      ),
    );
    openPage(CONNECTORS, CONNECTORS_PATH);
    server.use(
      http.get(apiUrl('/connectors'), () =>
        refusal(500, { code: 'INTERNAL', message: 'Internal error' }),
      ),
    );

    expect(await screen.findByText('Internal error')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Connectors' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('Given a URL naming a connector that is not listed, when the page opens, then it goes to the first that blocks runs', async () => {
    const { router } = openPage(CONNECTORS, '/settings/connectors/conn-gone');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        pageInTenant('/settings/connectors/conn-bitbucket'),
      ),
    );
  });

  test('Given a credential refused, when it is chosen, then the black card says it blocks the runs of the projects that use it, the fields are empty with the secret’s last characters, and its facts are listed', async () => {
    const user = userEvent.setup();
    openPage();

    const detail = await detailOf(user, 'Bitbucket');

    const blocks = within(detail).getByRole('region', { name: 'Blocks your runs' });
    expect(blocks.textContent).toContain(
      `Bitbucket refused this credential on ${date('2026-10-01T07:40:00Z')}. acme-loan-checkout-web uses it: its runs wait until a new test passes.`,
    );
    const token = within(detail).getByLabelText('API token') as HTMLInputElement;
    expect(token.value).toBe('');
    expect(token.placeholder).toBe('••••9f2a');
    expect(
      within(detail).getByText('Stored encrypted. Never shown again: only its last characters.'),
    ).toBeTruthy();
    expect((within(detail).getByLabelText('Account email') as HTMLInputElement).value).toBe('');
    expect(within(detail).queryByLabelText('Label')).toBeNull();
    expect(within(detail).queryByLabelText('API URL')).toBeNull();
    expect(within(detail).queryByRole('radio')).toBeNull();
    expect(within(detail).getByText('Account').nextSibling?.textContent).toBe('you@acme.com');
    // The last check's words after when it ran: one made before a change reads as the old one.
    expect(
      within(detail).getByText(
        (text) => text.startsWith('Tested ') && text.endsWith(`ago: ${REFUSED_MESSAGE}`),
      ),
    ).toBeTruthy();
    expect(within(detail).getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  test('Given a code host whose help is a procedure, when it is chosen, then its steps are a numbered list, each one item, in the words of its vendor’s token page (D166), and its URL is the hosted service, read-only', async () => {
    const user = userEvent.setup();
    const gitlab = connectorView({
      id: 'conn-gitlab',
      key: 'gitlab',
      name: 'GitLab',
      description: 'Projects, pull requests, issues and pipelines.',
      kind: 'api',
      authMode: 'credential',
      authScheme: 'bearer',
      url: 'https://gitlab.com/api/v4',
      group: 'code_host',
      guidance: {
        credentialHelp: 'gitlab',
        harnessHelp: null,
        apiUrlExample: 'gitlab',
        ticketsKey: null,
      },
    });
    openPage([gitlab], '/settings/connectors/conn-gitlab');

    const detail = await detailOf(user, 'GitLab');

    const steps = within(within(detail).getByRole('list')).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[0].textContent).toContain('Fine-grained token, not a legacy one');
    expect(steps[2].textContent).toContain('Read, Create and Update on Work Item');
    expect(steps[3].textContent).toContain('Execute on MCP tool');
    expect(detail.textContent).toContain('MCP client access → Allow connection to GitLab');
    // gitlab.com only for now (D162): the field kept, read-only, saying so.
    const hosted = within(detail).getByLabelText('Hosted on') as HTMLInputElement;
    expect(hosted.value).toBe('gitlab.com');
    expect(hosted.readOnly).toBe(true);
    expect(
      within(detail).getByText(
        'Only gitlab.com for now: a self-managed GitLab is not supported yet.',
      ),
    ).toBeTruthy();
    expect(within(detail).queryByLabelText('Site URL')).toBeNull();
  });

  test('Given a connector with no credential, when a token is typed and Connect pressed, then the bearer body is sent with the connector’s label, the page says so, and the fields are empty again', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    const stored = sentryOf(
      credentialOf({
        id: 'cred-sentry',
        label: 'Sentry token',
        username: null,
        hint: '••••9c9a',
        expiry: { state: 'none', daysLeft: null },
        expiresAt: null,
        status: 'ok',
        statusMessage: null,
      }),
    );
    openPage();
    const detail = await detailOf(user, 'Sentry');
    server.use(
      http.put(apiUrl('/connectors/conn-sentry/credential'), async ({ request }) => {
        sent = await request.json();
        server.use(get('/connectors', [ATLASSIAN, BITBUCKET, stored]));
        return HttpResponse.json(stored);
      }),
    );

    // when
    await user.type(within(detail).getByLabelText('Token'), 'sntryu_4f1c9c9a');
    await user.click(within(detail).getByRole('button', { name: 'Test and connect' }));

    // then
    expect(await screen.findByText('Sentry saved')).toBeTruthy();
    expect(sent).toEqual({
      label: 'Sentry token',
      token: 'sntryu_4f1c9c9a',
      expiresAt: null,
    } satisfies CredentialInputBody);
    await waitFor(() =>
      expect((within(detail).getByLabelText('Token') as HTMLInputElement).placeholder).toBe(
        '••••9c9a',
      ),
    );
    expect((within(detail).getByLabelText('Token') as HTMLInputElement).value).toBe('');
  });

  test('Given a token of spaces, when it is sent, then the API refuses it and the detail says so, what was typed kept', async () => {
    const user = userEvent.setup();
    openPage();
    const detail = await detailOf(user, 'Sentry');
    server.use(
      http.put(apiUrl('/connectors/conn-sentry/credential'), () =>
        refusal(400, { code: 'TOKEN_REQUIRED', message: 'The token is required' }),
      ),
    );

    await user.type(within(detail).getByLabelText('Token'), '   ');
    await user.click(within(detail).getByRole('button', { name: 'Test and connect' }));

    expect(await within(detail).findByText('The token is required')).toBeTruthy();
    expect((within(detail).getByLabelText('Token') as HTMLInputElement).value).toBe('   ');
  });

  test('Given a stored credential, when a new secret is typed, then the button replaces the credential; Discard empties the fields again', async () => {
    const user = userEvent.setup();
    openPage();
    const detail = await detailOf(user, 'Bitbucket');

    await user.type(within(detail).getByLabelText('API token'), 'ATATT3x');

    expect(within(detail).getByRole('button', { name: 'Test and replace' })).toBeTruthy();
    await user.click(within(detail).getByRole('button', { name: 'Discard' }));
    expect((within(detail).getByLabelText('API token') as HTMLInputElement).value).toBe('');
    expect(within(detail).getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  test('Given a stored credential, when it is removed, then the dialog names it first and the projects that use it, and a refusal is said in the detail', async () => {
    const user = userEvent.setup();
    openPage();
    const detail = await detailOf(user, 'Bitbucket');
    server.use(
      http.delete(apiUrl('/connectors/conn-bitbucket/credential'), () =>
        refusal(404, {
          code: 'CONNECTOR_NOT_FOUND',
          message: 'Connector conn-bitbucket not found',
        }),
      ),
    );

    await user.click(within(detail).getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Remove Bitbucket token?')).toBeTruthy();
    expect(
      within(dialog).getByText(
        'The agents that need it stop until you add a new one: acme-loan-checkout-web uses it.',
      ),
    ).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(await within(detail).findByText('Connector conn-bitbucket not found')).toBeTruthy();
  });

  test('Given a new expiry day and no secret, when it is saved, then only the day is sent, and a refusal is said in the detail', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    const detail = await detailOf(user, 'Bitbucket');
    server.use(
      http.patch(apiUrl('/connectors/conn-bitbucket/credential'), async ({ request }) => {
        sent = await request.json();
        return refusal(404, {
          code: 'CONNECTOR_HAS_NO_CREDENTIAL',
          message: 'Bitbucket has no credential',
        });
      }),
    );

    const day = within(detail).getByLabelText('Expires on');
    await user.clear(day);
    await user.type(day, '2027-04-30');
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    expect(await within(detail).findByText('Bitbucket has no credential')).toBeTruthy();
    expect(sent).toEqual({ expiresAt: '2027-04-30' });
  });

  test('Given an MCP server authorized in Claude, when it is switched to a stored credential, then only its mode is sent, at once', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    const detail = await detailOf(user, 'Atlassian');
    server.use(
      http.patch(apiUrl('/connectors/conn-atlassian'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(atlassianOf('credential'));
      }),
    );

    await user.click(within(detail).getByRole('radio', { name: 'Credential stored here' }));

    await expect.poll(() => sent).toEqual({ authMode: 'credential' });
  });

  test('Given an emptied server name, when it is saved, then null is sent: the name of the connector', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    const detail = await detailOf(user, 'Atlassian');
    server.use(
      http.patch(apiUrl('/connectors/conn-atlassian'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(atlassianOf('harness', null));
      }),
    );

    await user.clear(within(detail).getByLabelText('Server name in Claude'));
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    await expect.poll(() => sent).toEqual({ harnessServerName: null });
  });

  test('Given an MCP server URL that is not one, when it is saved, then nothing is sent and the field says what it needs', async () => {
    const user = userEvent.setup();
    let calls = 0;
    openPage();
    const detail = await detailOf(user, 'Sentry');
    server.use(
      http.patch(apiUrl('/connectors/conn-sentry'), () => {
        calls += 1;
        return HttpResponse.json(SENTRY);
      }),
    );

    const url = within(detail).getByLabelText('MCP server URL');
    await user.clear(url);
    await user.type(url, 'mcp.sentry.dev/mcp');
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    expect(
      await within(detail).findByText(
        'Write a full URL starting with https:// — http:// only for an address on this machine.',
      ),
    ).toBeTruthy();
    expect(calls).toBe(0);
  });

  test('Given a new URL and a token, when they are sent, then the connector is changed first, then its credential stored, so that it is tested on its new address', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    openPage();
    const detail = await detailOf(user, 'Sentry');
    server.use(
      http.patch(apiUrl('/connectors/conn-sentry'), async ({ request }) => {
        calls.push(`PATCH ${JSON.stringify(await request.json())}`);
        return HttpResponse.json(sentryOf(null, 'https://sentry.example.com/mcp'));
      }),
      http.put(apiUrl('/connectors/conn-sentry/credential'), () => {
        calls.push('PUT');
        return HttpResponse.json(SENTRY);
      }),
    );

    const url = within(detail).getByLabelText('MCP server URL');
    await user.clear(url);
    await user.type(url, 'https://sentry.example.com/mcp');
    await user.type(within(detail).getByLabelText('Token'), 'sntryu_4f1c9c9a');
    await user.click(within(detail).getByRole('button', { name: 'Test and connect' }));

    await expect
      .poll(() => calls)
      .toEqual(['PATCH {"url":"https://sentry.example.com/mcp"}', 'PUT']);
  });

  test('Given a change not saved, when another connector is chosen, then it asks first: Keep editing stays with the change, Discard goes, the change gone', async () => {
    const user = userEvent.setup();
    const { router } = openPage();
    let detail = await detailOf(user, 'Sentry');
    await user.type(within(detail).getByLabelText('Token'), 'sntryu');
    await closeSheet(user);

    await user.click(await rowOf('Atlassian'));
    const ask = await screen.findByRole('alertdialog', {
      name: 'Discard your changes to Sentry?',
    });
    await user.click(within(ask).getByRole('button', { name: 'Keep editing' }));
    expect(router.state.location.pathname).toBe(pageInTenant('/settings/connectors/conn-sentry'));
    detail = await screen.findByRole('dialog', { name: 'Connector' });
    expect((within(detail).getByLabelText('Token') as HTMLInputElement).value).toBe('sntryu');

    await closeSheet(user);
    await user.click(await rowOf('Atlassian'));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }),
    );

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        pageInTenant('/settings/connectors/conn-atlassian'),
      ),
    );
  });

  test('Given a test whose refresh fails, when it settles, then the rows stay with one line saying they may not be current', async () => {
    const user = userEvent.setup();
    openPage();
    const detail = await detailOf(user, 'Atlassian');
    server.use(
      http.post(apiUrl('/connectors/conn-atlassian/check'), () => HttpResponse.json(ATLASSIAN)),
      http.get(apiUrl('/connectors'), () =>
        refusal(500, { code: 'INTERNAL', message: 'Internal error' }),
      ),
    );

    await user.click(within(detail).getByRole('button', { name: 'Test' }));

    expect(
      (await screen.findAllByText('Could not refresh: what is shown may not be current.')).length,
    ).toBeGreaterThan(0);
    expect(await rowOf('Atlassian')).toBeTruthy();
  });

  test('Given no harness selected, when a connector authorized in Claude is tested, then its detail says what to do', async () => {
    const user = userEvent.setup();
    openPage();
    const detail = await detailOf(user, 'Atlassian');
    server.use(
      http.post(apiUrl('/connectors/conn-atlassian/check'), () =>
        refusal(404, {
          code: 'NO_HARNESS_SELECTED',
          message: 'No harness is selected: choose one on the Harness page',
        }),
      ),
    );

    await user.click(within(detail).getByRole('button', { name: 'Test' }));

    expect(
      await within(detail).findByText('No harness is selected: choose one on the Harness page'),
    ).toBeTruthy();
  });

  test('Given a custom MCP server, when it is deleted, then the dialog names what is lost — its credential and its Policy rules —, and a refusal is said in the detail; a built-in one offers no delete', async () => {
    const user = userEvent.setup();
    openPage();
    let detail = await detailOf(user, 'Atlassian');
    expect(within(detail).queryByRole('button', { name: 'Delete connector' })).toBeNull();
    await closeSheet(user);
    detail = await detailOf(user, 'Sentry');
    server.use(
      http.delete(apiUrl('/connectors/conn-sentry'), () =>
        refusal(404, { code: 'CONNECTOR_NOT_FOUND', message: 'Connector conn-sentry not found' }),
      ),
    );

    await user.click(within(detail).getByRole('button', { name: 'Delete connector' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Delete Sentry?')).toBeTruthy();
    expect(
      within(dialog).getByText(
        'Its credential is deleted too, and so are the rules of your Policy that allow its tools. A project that uses it keeps it from being deleted: choose another connector in its configuration on Settings › Projects first.',
      ),
    ).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await within(detail).findByText('Connector conn-sentry not found')).toBeTruthy();
  });
});

// Add a connector, from the header's menu.
const addFrom = async (user: User, item: string): Promise<HTMLElement> => {
  await user.click(await screen.findByRole('button', { name: 'Add a connector' }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
  return screen.findByRole('dialog');
};

describe('ConnectorsPage: the detail beside the list, in a wide window', () => {
  inAWideWindow();
  beforeEach(() => {
    server.use(get('/harnesses', [harnessInUse()]));
  });

  test('Given a connector whose test was refused, when another connector is chosen, then its panel says nothing of that refusal', async () => {
    const user = userEvent.setup();
    openPage(CONNECTORS, '/settings/connectors/conn-atlassian');
    const detail = await screen.findByRole('complementary', { name: 'Connector' });
    await within(detail).findByRole('heading', { name: 'Atlassian' });
    server.use(
      http.post(apiUrl('/connectors/conn-atlassian/check'), () =>
        refusal(400, { code: 'CHECK_REFUSED', message: 'Atlassian refused the test' }),
      ),
    );
    await user.click(within(detail).getByRole('button', { name: 'Test' }));
    expect(await within(detail).findByText('Atlassian refused the test')).toBeTruthy();

    await user.click(await rowOf('Sentry'));

    const next = screen.getByRole('complementary', { name: 'Connector' });
    await within(next).findByRole('heading', { name: 'Sentry' });
    expect(within(next).queryByText('Atlassian refused the test')).toBeNull();
  });
});

describe('ConnectorsPage: Add a connector', () => {
  beforeEach(() => {
    server.use(get('/harnesses', [harnessInUse()]));
  });

  test('Given a key already taken, when the MCP server is added, then the body is sent and the refusal is said in its dialog', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    server.use(
      http.post(apiUrl('/connectors'), async ({ request }) => {
        sent = await request.json();
        return refusal(409, {
          code: 'CONNECTOR_KEY_TAKEN',
          message: 'A connector with the key sentry already exists',
        });
      }),
    );
    const dialog = await addFrom(user, 'Your own MCP server');

    // when
    await user.type(within(dialog).getByLabelText('Key'), 'sentry');
    await user.type(within(dialog).getByLabelText('Name'), 'Sentry');
    await user.type(within(dialog).getByLabelText('URL'), 'https://mcp.sentry.dev/mcp');
    await user.selectOptions(
      within(dialog).getByLabelText('Authentication'),
      'API key + application key',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    // then
    expect(
      await within(dialog).findByText('A connector with the key sentry already exists'),
    ).toBeTruthy();
    expect(sent).toEqual({
      key: 'sentry',
      name: 'Sentry',
      description: '',
      url: 'https://mcp.sentry.dev/mcp',
      authScheme: 'key_pair',
    });
  });

  test('Given another Jira site, when it is added, then a Jira site with Basic auth is sent, the dialog closes and the new site is shown', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    const site = connectorView({
      id: 'conn-jira-acme',
      key: 'jira-acme',
      name: 'Jira Acme',
      kind: 'api',
      authMode: 'credential',
      authScheme: 'basic',
      tracker: 'jira',
      roles: ['tickets'],
      group: 'tickets',
      builtIn: false,
    });
    const { router } = openPage(CONNECTORS.concat([jira]));
    server.use(
      http.post(apiUrl('/connectors'), async ({ request }) => {
        sent = await request.json();
        server.use(get('/connectors', CONNECTORS.concat([jira, site])));
        return HttpResponse.json(site);
      }),
    );
    const dialog = await addFrom(user, 'A tracker site');
    // Jira is the only tracker the API brings: nothing to choose.
    expect(within(dialog).queryByLabelText('Tracker')).toBeNull();

    // when
    await user.type(within(dialog).getByLabelText('Key'), 'jira-acme');
    await user.type(within(dialog).getByLabelText('Name'), 'Jira Acme');
    await user.type(within(dialog).getByLabelText('Site URL'), 'https://acme.atlassian.net');
    await user.click(within(dialog).getByRole('button', { name: 'Add the site' }));

    // then
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        pageInTenant('/settings/connectors/conn-jira-acme'),
      ),
    );
    expect(sent).toEqual({
      key: 'jira-acme',
      name: 'Jira Acme',
      description: '',
      url: 'https://acme.atlassian.net',
      authScheme: 'basic',
      tracker: 'jira',
    });
  });

  test('Given two trackers the API brings, when a site is added, then its tracker is chosen among them by the names the API gives', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    const issues = connectorView({
      id: 'connector-issues',
      key: 'issues',
      name: 'Issues',
      kind: 'api',
      tracker: 'issues',
      roles: ['tickets'],
      group: 'tickets',
    });
    openPage(CONNECTORS.concat([jira, issues]));
    server.use(
      http.post(apiUrl('/connectors'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(ATLASSIAN);
      }),
    );
    const dialog = await addFrom(user, 'A tracker site');
    const tracker = within(dialog).getByLabelText('Tracker');
    expect(
      within(tracker)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Jira', 'Issues']);

    // when
    await user.selectOptions(tracker, 'Issues');
    await user.type(within(dialog).getByLabelText('Key'), 'issues-acme');
    await user.type(within(dialog).getByLabelText('Name'), 'Issues Acme');
    await user.type(within(dialog).getByLabelText('Site URL'), 'https://issues.acme.test');
    await user.click(within(dialog).getByRole('button', { name: 'Add the site' }));

    // then
    await waitFor(() => expect(sent).toMatchObject({ key: 'issues-acme', tracker: 'issues' }));
  });

  test('Given a key in capitals, when the MCP server is added, then nothing is sent and the key says what it needs, focused', async () => {
    const user = userEvent.setup();
    let calls = 0;
    openPage();
    server.use(
      http.post(apiUrl('/connectors'), () => {
        calls += 1;
        return HttpResponse.json(SENTRY);
      }),
    );
    const dialog = await addFrom(user, 'Your own MCP server');

    await user.type(within(dialog).getByLabelText('Key'), 'Sentry');
    await user.type(within(dialog).getByLabelText('Name'), 'Sentry');
    await user.type(within(dialog).getByLabelText('URL'), 'https://mcp.sentry.dev/mcp');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(
      await within(dialog).findByText(
        'Use lowercase letters, digits and dashes, starting with a letter: never workflow or runner, the names of Tillerly’s own servers.',
      ),
    ).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Key'));
    expect(calls).toBe(0);
  });
});
