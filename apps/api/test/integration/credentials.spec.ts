import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { migratedDatabase, type TestDatabase, developer } from './database';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// Proves, on a migrated PostgreSQL database, that `PrismaCredentialRepository.recordValidation`
// stores a test's outcome while the credential holds the secret tested, and leaves a credential
// saved again meanwhile as it was.
let db: TestDatabase;
let credentials: PrismaCredentialRepository;

beforeAll(async () => {
  db = await migratedDatabase();
  credentials = new PrismaCredentialRepository(
    db.prisma,
    new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils())),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );
}, 60_000);

afterAll(() => db.close());

// A connector with a credential whose stored ciphertext is `secret`.
const connectorWith = async (key: string, secret: string) => {
  const { id } = await db.prisma.connector.create({
    data: {
      ...developer,
      key,
      name: key,
      description: '',
      kind: 'api',
      authMode: 'credential',
      authScheme: 'basic',
    },
    select: { id: true },
  });
  await credentials.saveForConnector(
    id,
    {
      label: key,
      username: 'dev@acme.example',
      secret,
      hint: '…1234',
      expiresAt: null,
    },
    developer,
  );
  return db.prisma.credential.findUniqueOrThrow({
    where: { connectorId: id },
    select: { id: true, connectorId: true },
  });
};

const statusOf = (id: string) =>
  db.prisma.credential.findUniqueOrThrow({
    where: { id },
    select: { status: true, statusMessage: true },
  });

describe('Recording a test of a credential, on a migrated PostgreSQL database', () => {
  test('Given the credential still holds the secret the test read, when its outcome is recorded, then it is stored', async () => {
    // given
    const credential = await connectorWith('bitbucket-a', 'v1:old');

    // when
    await credentials.recordValidation(
      {
        credential: { id: credential.id, encryptedSecret: 'v1:old' },
        status: 'error',
        message: 'Bitbucket refused the credential (401)',
      },
      new Date(),
    );

    // then
    expect(await statusOf(credential.id)).toEqual({
      status: 'error',
      statusMessage: 'Bitbucket refused the credential (401)',
    });
  });

  test('Given a credential saved again while its test ran, when the old test records its outcome, then the new credential keeps its own', async () => {
    // given
    const credential = await connectorWith('bitbucket-b', 'v1:old');
    await credentials.saveForConnector(
      credential.connectorId ?? '',
      {
        label: 'bitbucket-b',
        username: 'dev@acme.example',
        secret: 'v1:new',
        hint: '…5678',
        expiresAt: null,
      },
      developer,
    );

    // when
    await credentials.recordValidation(
      {
        credential: { id: credential.id, encryptedSecret: 'v1:old' },
        status: 'error',
        message: 'Bitbucket refused the credential (401)',
      },
      new Date(),
    );

    // then
    expect(await statusOf(credential.id)).toEqual({ status: 'unknown', statusMessage: null });
  });
});
