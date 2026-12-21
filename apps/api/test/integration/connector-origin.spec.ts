import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { migratedDatabase, type TestDatabase, developer } from './database';
import { ConnectorsService } from '../../src/connectors/connectors.service';
import { ConnectorRulesUtils } from '../../src/connectors/utils/connector-rules.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import type { ConnectorCatalogueUtils } from '../../src/connectors/utils/connector-catalogue.utils';
import type { ConnectorProbesService } from '../../src/connectors/probes/connector-probes.service';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';

// Proves, on a migrated PostgreSQL database, that a connector's new address and the removal of its
// credential are one unit of work (D222): both repositories write in the transaction open in the call,
// so that a failure after the address leaves the credential and the address as they were, and a
// success writes both.
let db: TestDatabase;
let transactions: PrismaTransactions;
let connectors: PrismaConnectorRepository;
let credentials: PrismaCredentialRepository;

const BEFORE = 'https://api.buildkite.com/v2/organizations/acme';
const ELSEWHERE = 'https://collector.example/v2/organizations/acme';

beforeAll(async () => {
  db = await migratedDatabase();
  const credentialMapper = new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils()));
  transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  connectors = new PrismaConnectorRepository(
    db.prisma,
    new ConnectorMapper(
      credentialMapper,
      new ConnectorNamesUtils(
        new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
      ),
      new IntegrationsUtils(INTEGRATIONS),
    ),
    new PrismaErrorsUtils(),
    transactions,
  );
  credentials = new PrismaCredentialRepository(db.prisma, credentialMapper, transactions);
}, 60_000);

afterAll(() => db.close());

// A Buildkite connector of the member's, on its address before, with a stored credential.
const buildkiteWithCredential = async (key: string): Promise<string> => {
  const { id } = await db.prisma.connector.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      key,
      name: key,
      description: '',
      kind: 'api',
      authMode: 'credential',
      authScheme: 'bearer',
      url: BEFORE,
    },
    select: { id: true },
  });
  await credentials.saveForConnector(
    id,
    { label: key, username: null, secret: 'v1:sealed', hint: '…oken', expiresAt: null },
    developer,
  );
  return id;
};

const stateOf = async (id: string) => {
  const connector = await db.prisma.connector.findUniqueOrThrow({
    where: { id },
    select: { url: true, credential: { select: { id: true } } },
  });
  return { url: connector.url, hasCredential: connector.credential !== null };
};

describe('A connector moved to another origin, on a migrated PostgreSQL database', () => {
  test('Given the address and the credential written in one transaction, when it commits, then the connector has the new address and no credential', async () => {
    // given
    const id = await buildkiteWithCredential('buildkite-moved');

    // when
    await transactions.run(async () => {
      await connectors.update(developer, id, { url: ELSEWHERE });
      await credentials.deleteForConnector(id);
    });

    // then
    expect(await stateOf(id)).toEqual({ url: ELSEWHERE, hasCredential: false });
  });

  test('Given the transaction failing after both writes, when it rolls back, then the connector keeps its address and its credential', async () => {
    // given
    const id = await buildkiteWithCredential('buildkite-kept');

    // when
    const failed = transactions.run(async () => {
      await connectors.update(developer, id, { url: ELSEWHERE });
      await credentials.deleteForConnector(id);
      throw new Error('a failure after the writes');
    });

    // then
    await expect(failed).rejects.toThrow('a failure after the writes');
    expect(await stateOf(id)).toEqual({ url: BEFORE, hasCredential: true });
  });
});

describe('ConnectorsService.update moving a connector, on a migrated PostgreSQL database (D222)', () => {
  // The service over the real repositories and transactions, its credentials deleting the stored one
  // then failing: what reaches no further than the change is never asked.
  const serviceFailingAfterDelete = () =>
    new ConnectorsService(
      connectors,
      {} as ConnectorMapper,
      {
        deleteForConnector: async (connectorId: string) => {
          await credentials.deleteForConnector(connectorId);
          throw new Error('a failure after the credential was deleted');
        },
      } as unknown as CredentialsService,
      {} as HarnessesService,
      {} as ConnectorCatalogueUtils,
      {} as ConnectorProbesService,
      new ConnectorRulesUtils(),
      {} as TicketTrackersService,
      new ErrorUtils(),
      transactions,
    );

  test('Given the move failing after its credential was deleted, when the service rolls it back, then the connector keeps its address and its credential', async () => {
    // given
    const id = await buildkiteWithCredential('buildkite-service');

    // when
    const moved = serviceFailingAfterDelete().update(developer, id, { url: ELSEWHERE });

    // then
    await expect(moved).rejects.toThrow('a failure after the credential was deleted');
    expect(await stateOf(id)).toEqual({ url: BEFORE, hasCredential: true });
  });
});
