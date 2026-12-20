import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { addMember, developer, migratedDatabase, type TestDatabase } from './database';

// A member's credential reaches their own sessions only (D32): the connectors a job is built with
// are read by the run's owner, so two members holding a connector of the same key each get theirs.

let db: TestDatabase;
let connectors: PrismaConnectorRepository;
let credentials: PrismaCredentialRepository;
let lucia: OwnerRef;
let paolo: OwnerRef;

beforeAll(async () => {
  db = await migratedDatabase();
  const credentialMapper = new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils()));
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
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
  credentials = new PrismaCredentialRepository(
    db.prisma,
    credentialMapper,
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
  lucia = { ...developer, memberId: await addMember(db.prisma, 'run-credentials-lucia') };
  paolo = { ...developer, memberId: await addMember(db.prisma, 'run-credentials-paolo') };
}, 60_000);

afterAll(() => db.close());

// A connector of the owner's with a credential whose stored ciphertext is `secret`.
const datadogOf = async (owner: OwnerRef, secret: string) => {
  const id = await connectors.create(
    {
      key: 'datadog',
      name: 'Datadog',
      description: '',
      url: 'https://mcp.datadoghq.com/api/mcp',
      authScheme: 'bearer',
    },
    owner,
  );
  await credentials.saveForConnector(
    id ?? '',
    { label: 'Datadog', username: null, secret, hint: '…1234', expiresAt: null },
    owner,
  );
};

const secretsFor = async (owner: OwnerRef) =>
  (await connectors.findManyForUse(owner, ['datadog'])).map(
    (connector) => connector.credential?.encryptedSecret,
  );

describe("A job's credentials are its run's owner's (D32), on a migrated PostgreSQL database", () => {
  test('Given two members each holding a Datadog connector, when the connectors of a run are read for each owner, then each gets their own credential, and a member holding none gets none of theirs', async () => {
    await datadogOf(developer, 'v1:developer');
    await datadogOf(lucia, 'v1:lucia');

    expect(await secretsFor(developer)).toEqual(['v1:developer']);
    expect(await secretsFor(lucia)).toEqual(['v1:lucia']);
    expect(await secretsFor(paolo)).toEqual([]);
  });
});
