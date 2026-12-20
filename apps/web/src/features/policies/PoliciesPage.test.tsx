import type {
  AddPolicyRuleBody,
  PolicyConnectorView,
  PolicyView,
} from '@tillerly/contracts/policies/policies.types';
import { ALL_TOOLS } from '@tillerly/contracts/policies/policies.constants';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { meView } from '@/mocks/fixtures/members';
import {
  commandRule,
  commandSecret,
  connectorToolsView,
  policyView,
  refusalsView,
  refusedHost,
  refusedTool,
  toolRule,
} from '@/mocks/fixtures/policies';
import { connectorView } from '@/mocks/fixtures/workspace';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { PoliciesPage } from './PoliciesPage';
import { agentTabOf, agentTabsOf } from './agent-tabs';
import { parseToolPick, toolPickOf } from './form';
import { POLICIES_PATH } from '@/lib/pages/paths/policies';
import { pickerLinesOf } from './picker';
import { refusalSeedOf } from './refusals';
import { serversOf } from './servers';

// Proves the Policies page against MSW (D155): a tab per agent with its tools by server, its lines
// and its refusals; a refused host allowed; tools picked from a server, or from the code's list
// when it cannot be read; a refusal said and the Policy read again; the removals; a command
// written as a line refused before it is sent; and the page's rules — the tabs, the servers, the
// picker, a refused tool's Allow.
const CUSTOM_SERVER = connectorView({
  id: 'connector-acme',
  key: 'acme-tools',
  name: 'Acme tools',
});

const ACME: PolicyConnectorView = {
  id: CUSTOM_SERVER.id,
  key: CUSTOM_SERVER.key,
  name: CUSTOM_SERVER.name,
};

// The API answers the Policy and the refusals given, the custom server's tools; every rule's body
// sent is kept, and every path a removal asked for.
const answering = (view: PolicyView = policyView(), refused = refusalsView()) => {
  const sent: AddPolicyRuleBody[] = [];
  const removed: string[] = [];
  server.use(
    get('/policies', view),
    get('/policies/refusals', refused),
    get('/connectors', [CUSTOM_SERVER]),
    get(
      `/policies/connectors/${CUSTOM_SERVER.id}/tools`,
      connectorToolsView(ACME, ['search', 'fetch_page']),
    ),
    http.post(apiUrl('/policies/rules'), async ({ request }) => {
      sent.push((await request.json()) as AddPolicyRuleBody);
      return HttpResponse.json(commandRule('rule-new', 'aws sts get-caller-identity'));
    }),
    http.delete(apiUrl('/policies/rules/:id'), ({ params }) => {
      removed.push(`rules/${String(params.id)}`);
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl('/policies/command-secrets/:id'), ({ params }) => {
      removed.push(`command-secrets/${String(params.id)}`);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { sent, removed };
};

const openPage = (route = POLICIES_PATH) => renderPage(<PoliciesPage />, { route, me: meView() });

describe('Policies by agent (D155)', () => {
  test("Given a member's rules and command secrets, when the page opens, then the Resolver's tab shows its tools by server — the code's and the member's —, its commands, its network and its secrets, and what the code always refuses in a sentence", async () => {
    answering(
      policyView(
        [
          commandRule('rule-1', 'gcloud auth print-access-token'),
          toolRule('rule-2', ACME, 'search', ['resolver']),
        ],
        [commandSecret('secret-1', 'GCP_TOKEN', 'gcloud auth print-access-token')],
      ),
    );
    openPage();
    const user = userEvent.setup();

    expect(await screen.findByRole('tab', { name: /Resolver/, selected: true })).toBeTruthy();
    const tools = screen.getByRole('region', { name: 'Tools' });
    expect(within(tools).getByRole('button', { name: 'Show the tools of Tillerly' })).toBeTruthy();
    expect(within(tools).getByRole('button', { name: 'Show the tools of Machine' })).toBeTruthy();
    await user.click(within(tools).getByRole('button', { name: 'Show the tools of Acme tools' }));
    expect(within(tools).getByText('search')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Commands outside the sandbox' })).getByText(
        'gcloud auth print-access-token',
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Command secrets' })).getByText(
        '$GCP_TOKEN ← gcloud auth print-access-token',
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Network' })).getByText(
        'None: only what the code allows.',
      ),
    ).toBeTruthy();
    const always = screen.getByRole('region', { name: 'Always refused' });
    expect(within(always).queryByText(/git, bash/)).toBeNull();
    await user.click(within(always).getByRole('button', { name: 'See the programs' }));
    expect(within(always).getByText(/^git,? (and )?bash$/)).toBeTruthy();
  });

  test('Given an agent that runs no command and was refused nothing, when its tab opens, then it says so and shows its tools only, and Refused recently says nothing was', async () => {
    answering();
    openPage(`${POLICIES_PATH}?agent=planner`);

    expect(await screen.findByText('Runs no command: tools only.')).toBeTruthy();
    const refused = screen.getByRole('region', { name: 'Refused recently' });
    expect(await within(refused).findByText('Nothing refused recently.')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Tools' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Commands outside the sandbox' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Network' })).toBeNull();
  });

  test('Given a host its sessions were refused, when the member allows it from Refused recently, then the rule sent is that host and port, for the tab’s agent', async () => {
    const { sent } = answering(
      policyView(),
      refusalsView([refusedHost('localhost', 5432), refusedTool(ACME, 'fetch_page')]),
    );
    openPage();
    const user = userEvent.setup();

    const refused = await screen.findByRole('region', { name: 'Refused recently' });
    // The section is there at once; its lines once they are read.
    expect(await within(refused).findByText('Acme tools · fetch_page')).toBeTruthy();
    const line = within(refused).getByText('localhost:5432').closest('li');
    await user.click(within(line as HTMLElement).getByRole('button', { name: 'Allow a host' }));
    const dialog = await screen.findByRole('dialog');
    expect((within(dialog).getByLabelText('Host') as HTMLInputElement).value).toBe('localhost');
    await user.click(within(dialog).getByRole('button', { name: 'Allow' }));

    await vi.waitFor(() =>
      expect(sent).toEqual([
        { kind: 'destination', host: 'localhost', port: 5432, agents: ['resolver'] },
      ]),
    );
  });

  test("Given a custom server, when the member allows a tool, then its tools are read from the server, the agent's own locked, and a rule is sent per tool ticked", async () => {
    const { sent } = answering(policyView([toolRule('rule-2', ACME, 'search', ['resolver'])]));
    openPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Allow a tool' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Connector'), CUSTOM_SERVER.id);
    const held = await within(dialog).findByRole('checkbox', { name: /^search/ });
    expect(held).toHaveProperty('disabled', true);
    await user.click(within(dialog).getByRole('checkbox', { name: 'fetch_page' }));
    await user.click(within(dialog).getByRole('button', { name: 'Allow' }));

    await vi.waitFor(() =>
      expect(sent).toEqual([
        { kind: 'tool', connectorId: CUSTOM_SERVER.id, tool: 'fetch_page', agents: ['resolver'] },
      ]),
    );
  });

  test("Given a server its tools cannot be read from, when the member allows a tool, then the picker says why, offers the code's list, and takes one typed by its name", async () => {
    const { sent } = answering();
    server.use(
      get(`/policies/connectors/${CUSTOM_SERVER.id}/tools`, {
        connector: ACME,
        tools: ['search'],
        source: 'integration',
        miss: 'harness_login',
        message: null,
        allToolsAllowed: false,
      }),
    );
    openPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Allow a tool' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Connector'), CUSTOM_SERVER.id);
    expect(
      await within(dialog).findByText(
        "Its server is reached through your harness's login: its tools can't be read here.",
      ),
    ).toBeTruthy();
    expect(within(dialog).getByRole('checkbox', { name: 'search' })).toBeTruthy();
    expect(
      within(dialog).queryByRole('checkbox', { name: 'Every tool of this server' }),
    ).toBeNull();
    await user.type(within(dialog).getByLabelText('Another tool, by its name'), 'fetch_page');
    await user.click(within(dialog).getByRole('button', { name: 'Allow' }));

    await vi.waitFor(() =>
      expect(sent).toEqual([
        { kind: 'tool', connectorId: CUSTOM_SERVER.id, tool: 'fetch_page', agents: ['resolver'] },
      ]),
    );
  });

  test('Given two tools ticked and the second refused, when the member allows them, then the refusal is said and the Policy is read again, the first kept', async () => {
    answering();
    let reads = 0;
    let posts = 0;
    server.use(
      http.get(apiUrl('/policies'), () => {
        reads += 1;
        return HttpResponse.json(policyView());
      }),
      http.post(apiUrl('/policies/rules'), () => {
        posts += 1;
        return posts === 1
          ? HttpResponse.json(toolRule('rule-3', ACME, 'search', ['resolver']))
          : refusal(409, {
              code: 'POLICY_RULE_EXISTS',
              message: 'Your Policy already has this rule.',
            });
      }),
    );
    openPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Allow a tool' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Connector'), CUSTOM_SERVER.id);
    await user.click(await within(dialog).findByRole('checkbox', { name: 'search' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'fetch_page' }));
    const before = reads;
    await user.click(within(dialog).getByRole('button', { name: 'Allow' }));

    expect(await within(dialog).findByText('Your Policy already has this rule.')).toBeTruthy();
    await vi.waitFor(() => expect(reads).toBeGreaterThan(before));
  });

  test('Given a rule and a command secret, when the member removes each and confirms, then each is removed by its own path, the command secret asked for by its name', async () => {
    const { removed } = answering(
      policyView(
        [commandRule('rule-1', 'gcloud auth print-access-token')],
        [commandSecret('secret-1', 'GCP_TOKEN', 'gcloud auth print-access-token')],
      ),
    );
    openPage();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Remove gcloud auth print-access-token' }),
    );
    let ask = await screen.findByRole('alertdialog', { name: 'Remove this rule?' });
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));
    await user.click(
      screen.getByRole('button', { name: 'Remove $GCP_TOKEN ← gcloud auth print-access-token' }),
    );
    ask = await screen.findByRole('alertdialog', { name: 'Remove this command secret?' });
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));

    await vi.waitFor(() => expect(removed).toEqual(['rules/rule-1', 'command-secrets/secret-1']));
  });

  test('Given a removal the API refuses, when the member confirms it, then the row says why', async () => {
    answering(policyView([commandRule('rule-1', 'gcloud auth print-access-token')]));
    server.use(
      http.delete(apiUrl('/policies/rules/:id'), () =>
        refusal(404, { code: 'POLICY_RULE_NOT_FOUND', message: 'This rule is gone already.' }),
      ),
    );
    openPage();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Remove gcloud auth print-access-token' }),
    );
    const ask = await screen.findByRole('alertdialog', { name: 'Remove this rule?' });
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));

    const commands = screen.getByRole('region', { name: 'Commands outside the sandbox' });
    expect(await within(commands).findByText('This rule is gone already.')).toBeTruthy();
  });

  test('Given a command written as a line, when it is allowed, then the form refuses it before anything is sent, its bounds the protocol’s', async () => {
    const { sent } = answering();
    openPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Allow a command' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Command'), 'gcloud auth && curl x');
    await user.click(within(dialog).getByRole('button', { name: 'Allow' }));

    expect(
      await within(dialog).findByText(
        'At most 8 words and 200 characters, one space apart, of letters, digits and . _ / @ : + = , % - only: no ; | & $ quotes nor redirection.',
      ),
    ).toBeTruthy();
    expect(sent).toEqual([]);
  });
});

describe('The rules of the page', () => {
  test('Given the agents, when the tabs are listed, then those that run commands come first', () => {
    expect(agentTabsOf(policyView())).toStrictEqual(['resolver', 'triage', 'planner', 'publisher']);
  });

  test('Given the URL, when the tab is read, then it is the agent it names, else the first that runs commands', () => {
    expect(agentTabOf(policyView(), 'planner')).toBe('planner');
    expect(agentTabOf(policyView(), null)).toBe('resolver');
    expect(agentTabOf(policyView(), 'nobody')).toBe('resolver');
  });

  test("Given the code's servers and the member's tool rules, when an agent's servers are listed, then a rule joins its server after the code's tools, and a server only a rule names follows", () => {
    const lines = serversOf(policyView([toolRule('rule-2', ACME, ALL_TOOLS)]), 'planner');
    expect(lines.map(({ name, code }) => ({ name, code }))).toStrictEqual([
      { name: 'Tillerly', code: true },
      { name: 'Atlassian', code: true },
      { name: 'Acme tools', code: false },
    ]);
    expect(lines[2]?.tools.map(({ name }) => name)).toStrictEqual(['every tool']);
  });

  test('Given a picker with no tool ticked and none typed, when it is read, then it is refused; a tool held is checked and locked', () => {
    expect(parseToolPick(toolPickOf(['resolver'], 'connector-acme', []))).toMatchObject({
      ok: false,
    });
    const lines = pickerLinesOf(connectorToolsView(ACME, ['search', 'fetch']), ['search'], []);
    expect(lines.map(({ name, held }) => ({ name, held }))).toStrictEqual([
      { name: ALL_TOOLS, held: false },
      { name: 'search', held: true },
      { name: 'fetch', held: false },
    ]);
  });

  test("Given a refused tool, when its Allow is filled, then the connector and the tool are the refused ones, for the tab's agent", () => {
    expect(refusalSeedOf(refusedTool(ACME, 'fetch_page'), 'planner')).toMatchObject({
      connectorId: 'connector-acme',
      tool: 'fetch_page',
      agents: ['planner'],
    });
  });
});
