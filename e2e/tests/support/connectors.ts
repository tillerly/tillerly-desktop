import { expect, type Locator, type Page } from '@playwright/test';
import type { Client } from 'pg';
import { onE2eDatabase } from '../../stack/database';
import { DEVELOPER } from '../../stack/stack.constants';
import type { ReportedServer } from './support.interface';

// Settings › Connectors, as the member drives it on a wide window: the rows in their groups
// in the main pane, the connector chosen configured in the detail pane beside them.
//
// A connector's row, its link by its name.
export const connectorRowOf = (page: Page, name: string): Locator =>
  page.getByRole('link', { name: new RegExp(`^${name}`) });

// The detail pane: the connector chosen, and its form.
export const connectorDetailOf = (page: Page): Locator =>
  page.getByRole('complementary', { name: 'Connector' });

// A connector chosen by its row's link, once its detail shows it.
export const chooseConnector = async (page: Page, name: string): Promise<Locator> => {
  await connectorRowOf(page, name).click();
  const detail = connectorDetailOf(page);
  await expect(detail.getByRole('heading', { name, exact: true })).toBeVisible();
  return detail;
};

// What the member's Runner last reported of Claude Code, as if it had checked it a minute ago: ready,
// with the MCP servers it authorizes itself — the stack runs no Runner (D179). The report before
// it is gone.
export const seedHarnessReport = (servers: readonly ReportedServer[]): Promise<void> =>
  onE2eDatabase(async (client) => {
    await forgetHarnessReportOf(client);
    await client.query(
      `INSERT INTO user_harnesses (id, harness_id, user_id, resolved_binary_path, version, status, status_message, checked_at, checked_on, reported_at, updated_at)
       SELECT 'e2e-user-harness', h.id, u.id, '/usr/local/bin/claude', '2.1.280', 'ok', 'Ready: logged in as developer@acme.test', now() - interval '1 minute', 'e2e-machine', now() - interval '1 minute', now()
       FROM harnesses h CROSS JOIN users u WHERE h.key = 'claude' AND u.email = $1`,
      [DEVELOPER.email],
    );
    for (const [position, server] of servers.entries()) {
      await client.query(
        `INSERT INTO harness_report_servers (user_harness_id, position, name, status) VALUES ('e2e-user-harness', $1, $2, $3)`,
        [position, server.name, server.status],
      );
    }
  });

// Claude Code never checked: what the other specs expect.
export const forgetHarnessReport = (): Promise<void> => onE2eDatabase(forgetHarnessReportOf);

const forgetHarnessReportOf = async (client: Client): Promise<void> => {
  await client.query(
    `DELETE FROM user_harnesses WHERE user_id IN (SELECT u.id FROM users u WHERE u.email = $1)`,
    [DEVELOPER.email],
  );
};
