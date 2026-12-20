import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { migratedDatabase, type TestDatabase, developer } from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// Proves, on a migrated PostgreSQL database, that a Jira site added is an `api` connector of Jira,
// read by `findTrackersForUse('jira')` and not by `findMcp`, while a connector added without a
// tracker is an MCP server.
let db: TestDatabase;
let connectors: PrismaConnectorRepository;

beforeAll(async () => {
  db = await migratedDatabase();
  connectors = new PrismaConnectorRepository(
    db.prisma,
    new ConnectorMapper(
      new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
      new ConnectorNamesUtils(
        new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
      ),
      new IntegrationsUtils(INTEGRATIONS),
    ),
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
}, 60_000);

afterAll(() => db.close());

describe('The sites of a ticket tracker, on a migrated PostgreSQL database', () => {
  test('Given a Jira site a human adds, when it is stored, then it is an API connector of Jira, read among the sites of Jira and not among the MCP servers', async () => {
    // given
    await connectors.create(
      {
        key: 'sentry',
        name: 'Sentry',
        description: '',
        url: 'https://mcp.sentry.dev/mcp',
        authScheme: 'bearer',
      },
      developer,
    );

    // when
    await connectors.create(
      {
        key: 'jira-acme',
        name: 'Jira Acme',
        description: '',
        url: 'https://acme.atlassian.net',
        authScheme: 'basic',
        tracker: 'jira',
      },
      developer,
    );

    // then
    const sites = await connectors.findTrackersForUse(developer, 'jira');
    expect(
      sites.map(({ key, kind, tracker, builtIn }) => ({ key, kind, tracker, builtIn })),
    ).toEqual([{ key: 'jira-acme', kind: 'api', tracker: 'jira', builtIn: false }]);
    expect((await connectors.findMcp(developer)).map((connector) => connector.key)).toEqual([
      'sentry',
    ]);
  });
});
