import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import {
  addMember,
  createProject,
  developer,
  migratedDatabase,
  type TestDatabase,
} from './database';

// D167: the built-in connectors are the catalogue's, in both directions. One whose key the catalogue
// dropped is deleted at start with its policy rules — the Buildkite MCP connector came back after its
// migration, brought by an API still running the code before its removal, and a tool allowed on it
// blocked every run of the resolver.

// The keys the catalogue offers in these tests.
const OFFERED = ['jira', 'github'];
const RETIRED = 'retired-mcp';

let db: TestDatabase;
let connectors: PrismaConnectorRepository;
let teammate: OwnerRef;

const connector = (owner: OwnerRef, key: string, builtIn: boolean) =>
  db.prisma.connector.create({
    data: {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      key,
      name: key,
      description: '',
      kind: 'mcp',
      authMode: 'credential',
      authScheme: 'bearer',
      builtIn,
    },
    select: { id: true },
  });

const keysOf = async (owner: OwnerRef): Promise<string[]> =>
  (
    await db.prisma.connector.findMany({
      where: { memberId: owner.memberId },
      select: { key: true },
      orderBy: { key: 'asc' },
    })
  ).map((row) => row.key);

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
  teammate = {
    tenantId: DEVELOPMENT_SEED.organizationId,
    memberId: await addMember(db.prisma, 'grace'),
  };
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.prisma.projectConnector.deleteMany({});
  await db.prisma.project.deleteMany({});
  await db.prisma.connector.deleteMany({});
});

describe('The built-in connectors the catalogue dropped, on a migrated PostgreSQL database', () => {
  test('are deleted with their policy rules; the offered, the human-added and another member’s stay', async () => {
    await connector(developer, 'jira', true);
    await connector(developer, 'github', true);
    await connector(developer, 'my-server', false);
    const retired = await connector(developer, RETIRED, true);
    await connector(teammate, RETIRED, true);
    await db.prisma.policyRule.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        kind: 'tool',
        target: 'get_build_failure_summary',
        connectorId: retired.id,
        agents: ['resolver'],
      },
    });

    expect(await connectors.removeRetiredDefaults(developer, OFFERED)).toEqual([]);

    expect(await keysOf(developer)).toEqual(['github', 'jira', 'my-server']);
    expect(await keysOf(teammate)).toEqual([RETIRED]);
    expect(await db.prisma.policyRule.count({ where: { connectorId: retired.id } })).toBe(0);
  });

  test('one a project still uses is kept, and its key answered', async () => {
    const retired = await connector(developer, RETIRED, true);
    const project = await createProject(db.prisma);
    await db.prisma.projectConnector.create({
      data: { projectId: project.id, role: 'logs', connectorId: retired.id },
    });

    expect(await connectors.removeRetiredDefaults(developer, OFFERED)).toEqual([RETIRED]);
    expect(await keysOf(developer)).toEqual([RETIRED]);
  });
});
