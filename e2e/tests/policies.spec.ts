import { randomInt, randomUUID } from 'node:crypto';
import { expect, test } from './support/answers';
import { seedConfinedSession } from './support/runs';
import { signIn } from './support/stack-api';
import { DEVELOPER, PORTS } from '../stack/stack.constants';
import { onE2eDatabase } from '../stack/database';

// Policies by agent, in the sidebar after Outcomes (D153, D155, D156): a tab per agent — its tools by server, what its sessions
// were refused with Allow, its commands, network and command secrets —, what the code always refuses.
test.describe('Policies: what each agent may do (D153, D155, D156)', () => {
  test('Given the member on Policies, when they allow their code host, its address, a name below it, the cloud’s metadata written as a number, a whole top-level domain, a registry every session reaches and the API’s port on another machine, then each is refused in the dialog with why, and none is listed (D226)', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/policies');
    await expect(page.getByRole('tab', { name: /Resolver/, selected: true })).toBeVisible();
    const network = page.getByRole('region', { name: 'Network' });
    const refusals = [
      ['github.com', 443, "github.com is a code host's: a session never reaches it"],
      ['140.82.121.5', 443, "140.82.121.5 is a code host's: a session never reaches it"],
      ['gist.github.com', 443, "gist.github.com is a code host's: a session never reaches it"],
      ['2852039166', 443, '2852039166 is where a cloud serves its metadata and its credentials'],
      ['*.com', 443, '*.com names every host of a whole top-level domain'],
      [
        'registry.npmjs.org',
        443,
        'registry.npmjs.org is already reachable by every session: it needs no rule.',
      ],
      [
        '192.168.0.9',
        PORTS.api,
        `Tillerly's port (${PORTS.api}) is never reached by a session, on any host.`,
      ],
    ] as const;

    for (const [host, port, why] of refusals) {
      await network.getByRole('button', { name: 'Allow a host' }).click();
      const dialog = page.getByRole('dialog', { name: 'Allow a host' });
      await dialog.getByLabel('Host').fill(host);
      await dialog.getByLabel('Port').fill(String(port));
      await dialog.getByRole('button', { name: 'Allow' }).click();
      await expect(dialog).toContainText(why);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(
        network.getByRole('listitem').filter({ hasText: `${host}:${port}` }),
      ).toHaveCount(0);
    }
  });

  test('Given the member on Policies, when they read what is always refused and allow a code host’s CLI, a script of the repository, a REPL, a program in /tmp and a keychain reader, then the page says never these programs with their list and that a rule is still confirmed on the machine, and each command is refused with why, the refusal gone once another command is typed', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/policies');
    await expect(page.getByRole('tab', { name: /Resolver/, selected: true })).toBeVisible();
    await expect(
      page.getByText(
        'Outside the sandbox: never these programs, a program of the repository (./…) or of a folder anyone writes (/tmp, a home), nor a chain of commands.',
        { exact: false },
      ),
    ).toBeVisible();
    await page.getByRole('button', { name: 'See the programs' }).click();
    await expect(page.getByText("git, the code hosts' CLIs and the shells")).toBeVisible();
    await expect(page.getByText(/busybox/).first()).toBeVisible();
    await expect(page.getByText('What reads your credentials')).toBeVisible();
    await expect(
      page.getByText(
        'A list of names, not a fence: what a rule lets out is still confirmed on your machine.',
      ),
    ).toBeVisible();

    const commands = page.getByRole('region', { name: 'Commands outside the sandbox' });
    const refusals = [
      ['gh pr merge 1 --admin', 'gh never runs outside the sandbox, whatever a rule says'],
      ['./run.sh', './run.sh never runs outside the sandbox, whatever a rule says'],
      ['irb', 'irb never runs outside the sandbox, whatever a rule says'],
      ['/tmp/run-me', '/tmp/run-me never runs outside the sandbox, whatever a rule says'],
      [
        'security find-generic-password -w -s github.com',
        'security never runs outside the sandbox, whatever a rule says',
      ],
    ] as const;
    for (const [command, why] of refusals) {
      await commands.getByRole('button', { name: 'Allow a command' }).click();
      const dialog = page.getByRole('dialog', { name: 'Allow a command' });
      await dialog.getByLabel('Command').fill(command);
      await dialog.getByRole('button', { name: 'Allow' }).click();
      await expect(dialog).toContainText(why);
      // Another command typed: the refusal spoke of the one sent, and goes.
      await dialog.getByLabel('Command').fill('aws sts get-caller-identity');
      await expect(dialog).not.toContainText(why);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(commands.getByRole('listitem').filter({ hasText: command })).toHaveCount(0);
    }
  });

  test('Given the member on Policies, opened from the sidebar, when they allow a host the Resolver was refused, a command and a command secret, try git, read the Planner’s tab — refused nothing, it says so —, then remove all three, then each shows in its section, git is refused with why, and what is removed goes', async ({
    page,
  }) => {
    // Its own each run: the stack's database outlives a run.
    const tail = randomUUID().slice(0, 6);
    const command = `aws sts get-caller-identity --profile e2e-${tail}`;
    const variable = `E2E_TOKEN_${tail.toUpperCase().replaceAll('-', '_')}`;
    const port = randomInt(20_000, 40_000);
    const host = `localhost:${port}`;
    // A resolver's session whose proxy refused a host on this machine: what Refused recently reads.
    await seedConfinedSession({
      id: `e2e-policies-${tail}`,
      harnessVersion: '2.1.280',
      destinations: [{ host: 'localhost', port, connections: 2, refused: 'loopback' }],
      otherDestinations: 0,
    });
    await signIn(page);
    await page.goto('/outcomes');
    // In the sidebar after Outcomes (D156), and no longer a section of Settings.
    const sidebar = page.locator('[data-sidebar="sidebar"]');
    await sidebar.getByRole('link', { name: 'Policies', exact: true }).click();

    await expect(page).toHaveURL(/\/policies(\?|$)/);
    await expect(page.getByRole('heading', { name: 'Policies', level: 1 })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Policies', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('tab', { name: /Resolver/, selected: true })).toBeVisible();
    const tools = page.getByRole('region', { name: 'Tools' });
    await expect(tools.getByRole('button', { name: 'Show the tools of Tillerly' })).toBeVisible();

    // A host its sessions were refused: allowed from Refused recently, its dialog filled.
    const refused = page.getByRole('region', { name: 'Refused recently' });
    const refusedLine = refused.getByRole('listitem').filter({ hasText: host });
    await expect(refusedLine).toContainText('1 session');
    await refusedLine.getByRole('button', { name: 'Allow a host' }).click();
    let dialog = page.getByRole('dialog', { name: 'Allow a host' });
    await expect(dialog.getByLabel('Host')).toHaveValue('localhost');
    await expect(dialog.getByLabel('Port')).toHaveValue(String(port));
    await dialog.getByRole('button', { name: 'Allow' }).click();
    await expect(dialog).toBeHidden();
    const network = page.getByRole('region', { name: 'Network' });
    await expect(network.getByRole('listitem').filter({ hasText: host })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: host })).toHaveCount(1);

    // A tool of the Atlassian connector, typed by its name: born with a stored credential (D182) and
    // none stored in the stack, its server cannot be read, so the picker says what to fix and offers
    // the code's list, the Resolver's locked.
    await tools.getByRole('button', { name: 'Allow a tool' }).click();
    dialog = page.getByRole('dialog', { name: 'Allow a tool' });
    await dialog.getByLabel('Connector').selectOption({ label: 'Atlassian' });
    await expect(dialog).toContainText(
      'Its credential is missing or expired: fix it on Settings › Connectors.',
    );
    await expect(dialog).toContainText(
      'Its server could not be read: these are the tools the code knows of it.',
    );
    await expect(
      dialog.getByRole('checkbox', { name: /^getJiraIssue\s*already allowed$/ }),
    ).toBeDisabled();
    const tool = `e2eTool${tail.replaceAll('-', '')}`;
    await dialog.getByLabel('Another tool, by its name').fill(tool);
    await dialog.getByRole('button', { name: 'Allow' }).click();
    await expect(dialog).toBeHidden();
    await tools.getByRole('button', { name: 'Show the tools of Atlassian' }).click();
    // The tool's own row: the innermost of the rows that hold it, its server's holding it too.
    const toolLine = tools.getByRole('listitem').filter({ hasText: tool }).last();
    await expect(toolLine).toContainText('yours');
    await toolLine.getByRole('button', { name: `Remove Atlassian · ${tool}` }).click();
    await page
      .getByRole('alertdialog', { name: 'Remove this rule?' })
      .getByRole('button', { name: 'Remove' })
      .click();
    await expect(tools.getByRole('listitem').filter({ hasText: tool })).toHaveCount(0);

    // A command, for the Resolver: the tab's agent, no other to choose.
    const commands = page.getByRole('region', { name: 'Commands outside the sandbox' });
    await commands.getByRole('button', { name: 'Allow a command' }).click();
    dialog = page.getByRole('dialog', { name: 'Allow a command' });
    await dialog.getByLabel('Command').fill(command);
    await dialog.getByRole('button', { name: 'Allow' }).click();
    await expect(dialog).toBeHidden();
    await expect(commands.getByRole('listitem').filter({ hasText: command })).toBeVisible();

    // git never leaves the sandbox: the API says why, in the dialog.
    await commands.getByRole('button', { name: 'Allow a command' }).click();
    dialog = page.getByRole('dialog', { name: 'Allow a command' });
    await dialog.getByLabel('Command').fill('git push');
    await dialog.getByRole('button', { name: 'Allow' }).click();
    await expect(dialog).toContainText('git never runs outside the sandbox, whatever a rule says');
    await page.keyboard.press('Escape');
    await expect(commands.getByRole('listitem').filter({ hasText: 'git push' })).toHaveCount(0);

    // A command secret: its variable and its command, never a value.
    const secrets = page.getByRole('region', { name: 'Command secrets' });
    await expect(
      secrets.getByText(
        'The command runs outside the sandbox, with your login, and the agent can read the value it prints.',
      ),
    ).toBeVisible();
    // What the harness reads its own settings from is never a secret's (D225): it would stop every session.
    await secrets.getByRole('button', { name: 'Add a secret' }).click();
    dialog = page.getByRole('dialog', { name: 'Add a secret' });
    await dialog.getByLabel('Variable').fill('ANTHROPIC_BASE_URL');
    await dialog
      .getByLabel('Command that prints it')
      .fill('security find-generic-password -w -s ci');
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toContainText(
      '$ANTHROPIC_BASE_URL changes how a program or the harness starts: a command secret never sets it.',
    );
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(
      secrets.getByRole('listitem').filter({ hasText: 'ANTHROPIC_BASE_URL' }),
    ).toHaveCount(0);

    await secrets.getByRole('button', { name: 'Add a secret' }).click();
    dialog = page.getByRole('dialog', { name: 'Add a secret' });
    await dialog.getByLabel('Variable').fill(variable);
    // A keychain's reader, refused as an agent's command, is what a secret is for: the Runner runs it.
    await dialog
      .getByLabel('Command that prints it')
      .fill('security find-generic-password -w -s ci');
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    const secretLine = `$${variable} ← security find-generic-password -w -s ci`;
    await expect(secrets.getByRole('listitem').filter({ hasText: secretLine })).toBeVisible();

    // Read again from the API: what was saved, all three, in the Resolver's tab of the URL.
    await page.reload();
    await expect(commands.getByRole('listitem').filter({ hasText: command })).toBeVisible();
    await expect(network.getByRole('listitem').filter({ hasText: host })).toBeVisible();
    await expect(secrets.getByRole('listitem').filter({ hasText: secretLine })).toBeVisible();

    // The Planner runs no command: its tab shows its tools only.
    await page.getByRole('tab', { name: /Planner/ }).click();
    await expect(page).toHaveURL(/agent=planner/);
    await expect(page.getByText('Runs no command: tools only.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Commands outside the sandbox' })).toHaveCount(0);
    // None of its sessions was refused: Refused recently is there, and says so.
    await expect(page.getByRole('region', { name: 'Refused recently' })).toContainText(
      'Nothing refused recently.',
    );
    // Every agent asks its member through the Runner's server, the Planner too (ask_permission, D154).
    const runnerServer = tools.getByRole('button', { name: 'Show the tools of Machine' });
    await expect(runnerServer).toBeVisible();
    await expect(runnerServer).toContainText('ask_permission');
    await page.getByRole('tab', { name: /Resolver/ }).click();

    // Removed, after asking: the next sessions no longer get them.
    await commands.getByRole('button', { name: `Remove ${command}` }).click();
    let ask = page.getByRole('alertdialog', { name: 'Remove this rule?' });
    await ask.getByRole('button', { name: 'Remove' }).click();
    await expect(commands.getByRole('listitem').filter({ hasText: command })).toHaveCount(0);
    await network.getByRole('button', { name: `Remove ${host}` }).click();
    ask = page.getByRole('alertdialog', { name: 'Remove this rule?' });
    await ask.getByRole('button', { name: 'Remove' }).click();
    await expect(network.getByRole('listitem').filter({ hasText: host })).toHaveCount(0);
    await secrets.getByRole('button', { name: `Remove ${secretLine}` }).click();
    ask = page.getByRole('alertdialog', { name: 'Remove this command secret?' });
    await ask.getByRole('button', { name: 'Remove' }).click();
    await expect(secrets.getByRole('listitem').filter({ hasText: variable })).toHaveCount(0);
  });
});

// A command rule stored before a fixed limit came to refuse it: written in the database, as an older
// version of the API took it.
const STALE_RULE_ID = 'e2e-stale-rule-pytest';

const seedStaleRule = (): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM policy_rules WHERE id = $1`, [STALE_RULE_ID]);
    await client.query(
      `INSERT INTO policy_rules (id, tenant_id, member_id, kind, target, agents)
       SELECT $1, m.tenant_id, m.id, 'command', 'pytest', '{resolver}'
       FROM members m JOIN users u ON u.id = m.user_id AND m.tenant_kind = 'organization'
       WHERE u.email = $2`,
      [STALE_RULE_ID, DEVELOPER.email],
    );
  });

test.describe('Policies: a rule stored before a fixed limit refused it (D224)', () => {
  test.afterEach(() =>
    onE2eDatabase(async (client) => {
      await client.query(`DELETE FROM policy_rules WHERE id = $1`, [STALE_RULE_ID]);
    }),
  );

  test('Given a command rule the limits now refuse, stored before they did, when the member opens Policies, then its line says it is no longer allowed and why — never sent to a session —, and Remove takes it away', async ({
    page,
  }) => {
    await seedStaleRule();
    await signIn(page);
    await page.goto('/policies');
    await expect(page.getByRole('tab', { name: /Resolver/, selected: true })).toBeVisible();

    const commands = page.getByRole('region', { name: 'Commands outside the sandbox' });
    const line = commands.getByRole('listitem').filter({ hasText: 'pytest' });
    await expect(line).toContainText(
      'No longer allowed, never sent to a session: pytest never runs outside the sandbox, whatever a rule says',
    );
    await line.getByRole('button', { name: 'Remove pytest' }).click();
    await page
      .getByRole('alertdialog', { name: 'Remove this rule?' })
      .getByRole('button', { name: 'Remove' })
      .click();
    await expect(line).toHaveCount(0);
  });
});
