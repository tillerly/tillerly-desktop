import { createPerson, createOrganization } from './tenant-rows';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { DestinationRefusal } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { ActorType } from '../../src/actors/actors.types';
import { CryptoService } from '../../src/common/crypto.service';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ACTIONABLE_DESTINATION_REFUSALS } from '../../src/policies/policies.constants';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { SecretBoxUtils } from '../../src/common/utils/secret-box.utils';
import { ConnectorMapper } from '../../src/connectors/connector.mapper';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { PrismaConnectorRepository } from '../../src/connectors/prisma/prisma-connector.repository';
import { ConnectorToolsService } from '../../src/connectors/probes/connector-tools.service';
import { McpProbeClient } from '../../src/connectors/probes/mcp-probe.client';
import type { McpProbeInput, McpProbeResult } from '../../src/connectors/probes/probes.interface';
import { ToolListingUtils } from '../../src/connectors/probes/utils/tool-listing.utils';
import { AuthHeadersUtils } from '../../src/connectors/utils/auth-headers.utils';
import { ConnectorCatalogueUtils } from '../../src/connectors/utils/connector-catalogue.utils';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { RunConnectorPartsUtils } from '../../src/connectors/utils/run-connector-parts.utils';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { McpCauseUtils } from '../../src/connectors/probes/utils/mcp-cause.utils';
import { CredentialMapper } from '../../src/credentials/credential.mapper';
import { CredentialsService } from '../../src/credentials/credentials.service';
import { PrismaCredentialRepository } from '../../src/credentials/prisma/prisma-credential.repository';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { CredentialProblemUtils } from '../../src/credentials/utils/credential-problem.utils';
import { CredentialSecretUtils } from '../../src/credentials/utils/credential-secret.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaRunRefusalRepository } from '../../src/runs/refusals/prisma/prisma-run-refusal.repository';
import type { RunRefusalsQuery } from '../../src/runs/refusals/refusals.interface';
import { RunRefusalMapper } from '../../src/runs/refusals/run-refusal.mapper';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { CATALOGUE, INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { addMember, developer, migratedDatabase, type TestDatabase } from './database';

// What a member's sessions of one agent were refused, on PostgreSQL (D155): two statements,
// grouped by tool and by host, each counting its sessions and naming the newest; the window, the
// agent, the member, the destination's refusal, the API's port and the bound all held by their WHERE.
// And a connector's tools read live: nothing written on the connector or its credential.

const API_PORT = 4100;
const NOW = new Date('2026-11-20T12:00:00.000Z');
const SINCE = new Date('2026-11-06T12:00:00.000Z');

let db: TestDatabase;
let colleague: OwnerRef;
let stranger: OwnerRef;

const repository = () => new PrismaRunRefusalRepository(db.prisma, new RunRefusalMapper());

const queryOf = (agent: ActorType, limit = 50): RunRefusalsQuery => ({
  agent,
  since: SINCE,
  refusals: ACTIONABLE_DESTINATION_REFUSALS,
  exceptPort: API_PORT,
  limit,
});

const minutesBefore = (minutes: number): Date => new Date(NOW.getTime() - minutes * 60_000);

interface HostFixture {
  host: string;
  port: number;
  refused: DestinationRefusal | null;
}

interface SessionFixture {
  owner: OwnerRef;
  agent: ActorType;
  finishedAt: Date;
  denied?: string[];
  hosts?: HostFixture[];
}

// A finished session of the owner's on Claude Code, with the tools it was denied and the hosts its
// proxy saw.
const sessionOf = async (fixture: SessionFixture): Promise<string> => {
  const actor = await db.prisma.actor.upsert({
    where: { type: fixture.agent },
    create: { type: fixture.agent, name: fixture.agent, description: '' },
    update: {},
    select: { id: true },
  });
  const { id } = await db.prisma.run.create({
    data: {
      tenantId: fixture.owner.tenantId,
      memberId: fixture.owner.memberId,
      actorId: actor.id,
      slot: 1,
      trigger: 'manual',
      status: 'failed',
      harnessKey: 'claude',
      startedAt: fixture.finishedAt,
      finishedAt: fixture.finishedAt,
    },
    select: { id: true },
  });
  await db.prisma.runPermissionDenial.createMany({
    data: (fixture.denied ?? []).map((tool, position) => ({ runId: id, position, tool })),
  });
  await db.prisma.runHost.createMany({
    data: (fixture.hosts ?? []).map((host) => ({
      runId: id,
      host: host.host,
      port: host.port,
      connections: 1,
      firstAt: fixture.finishedAt,
      lastAt: fixture.finishedAt,
      refused: host.refused,
    })),
  });
  return id;
};

const otherOrganization = async (): Promise<OwnerRef> => {
  await createOrganization(db.prisma, { id: 'organization-refusals', name: 'Globex' });
  const user = await createPerson(db.prisma, {
    subject: 'dev:globex-refusals',
    email: 'globex-refusals@example.com',
    name: 'Globex',
  });
  const member = await db.prisma.member.create({
    data: {
      tenantId: 'organization-refusals',
      tenantKind: 'organization',
      userId: user.id,
      role: 'admin',
    },
    select: { id: true },
  });
  return { tenantId: 'organization-refusals', memberId: member.id };
};

const POSTGRES: HostFixture = { host: 'localhost', port: 5432, refused: 'loopback' };

let newestDenial: string;
let newestPostgres: string;

beforeAll(async () => {
  db = await migratedDatabase();
  colleague = {
    tenantId: developer.tenantId,
    memberId: await addMember(db.prisma, 'refusals-bea'),
  };
  stranger = await otherOrganization();
  // The same denial on three of the member's Resolver sessions, the newest last written.
  await sessionOf({
    owner: developer,
    agent: 'resolver',
    finishedAt: minutesBefore(300),
    denied: ['mcp__acme__search'],
    hosts: [POSTGRES],
  });
  await sessionOf({
    owner: developer,
    agent: 'resolver',
    finishedAt: minutesBefore(200),
    denied: ['mcp__acme__search', 'Bash'],
  });
  newestDenial = await sessionOf({
    owner: developer,
    agent: 'resolver',
    finishedAt: minutesBefore(100),
    denied: ['mcp__acme__search'],
    hosts: [
      { host: 'github.com', port: 443, refused: 'unreachable_host' },
      { host: '169.254.169.254', port: 80, refused: 'link_local' },
      { host: 'localhost', port: API_PORT, refused: 'loopback' },
      { host: 'registry.npmjs.org', port: 443, refused: null },
      { host: 'nexus.acme.test', port: 443, refused: 'not_allowed' },
    ],
  });
  newestPostgres = await sessionOf({
    owner: developer,
    agent: 'resolver',
    finishedAt: minutesBefore(50),
    hosts: [POSTGRES, { host: '127.0.0.1', port: 6379, refused: 'loopback' }],
  });
  // Outside the window, another agent, a colleague, another organization: none of them is read.
  await sessionOf({
    owner: developer,
    agent: 'resolver',
    finishedAt: new Date(SINCE.getTime() - 60_000),
    denied: ['mcp__acme__old'],
    hosts: [{ host: 'localhost', port: 3000, refused: 'loopback' }],
  });
  await sessionOf({
    owner: developer,
    agent: 'planner',
    finishedAt: minutesBefore(10),
    denied: ['mcp__acme__plan_only'],
  });
  await sessionOf({
    owner: colleague,
    agent: 'resolver',
    finishedAt: minutesBefore(10),
    denied: ['mcp__acme__colleague'],
    hosts: [{ host: 'localhost', port: 8080, refused: 'loopback' }],
  });
  await sessionOf({
    owner: stranger,
    agent: 'resolver',
    finishedAt: minutesBefore(10),
    denied: ['mcp__acme__stranger'],
    hosts: [{ host: 'localhost', port: 9090, refused: 'loopback' }],
  });
}, 60_000);

afterAll(() => db.close());

describe("What a member's sessions of one agent were refused, on PostgreSQL (D155)", () => {
  test("Given the same denial on three sessions, when the Resolver's refusals are read, then it is one tool, its three sessions counted, its time and session the newest", async () => {
    const refusals = await repository().of(developer, queryOf('resolver'));

    expect(refusals.tools).toStrictEqual([
      {
        tool: 'mcp__acme__search',
        harnessKey: 'claude',
        runs: 3,
        lastAt: minutesBefore(100).toISOString(),
        lastRunId: newestDenial,
      },
      {
        tool: 'Bash',
        harnessKey: 'claude',
        runs: 1,
        lastAt: minutesBefore(200).toISOString(),
        lastRunId: expect.any(String),
      },
    ]);
  });

  test("Given hosts refused on the loopback, by name, as link-local, on the API's port and by the network's closure, when they are read, then the loopback's on another port and the closure's are, the newest first (D202)", async () => {
    const refusals = await repository().of(developer, queryOf('resolver'));

    expect(refusals.hosts).toStrictEqual([
      {
        host: '127.0.0.1',
        port: 6379,
        runs: 1,
        lastAt: minutesBefore(50).toISOString(),
        lastRunId: newestPostgres,
      },
      {
        host: 'localhost',
        port: 5432,
        runs: 2,
        lastAt: minutesBefore(50).toISOString(),
        lastRunId: newestPostgres,
      },
      {
        host: 'nexus.acme.test',
        port: 443,
        runs: 1,
        lastAt: minutesBefore(100).toISOString(),
        lastRunId: newestDenial,
      },
    ]);
  });

  test("Given another agent's sessions, a colleague's, another organization's and older ones, when the refusals are read, then none of theirs is", async () => {
    const tools = (await repository().of(developer, queryOf('resolver'))).tools.map(
      ({ tool }) => tool,
    );
    const planner = await repository().of(developer, queryOf('planner'));

    expect(tools).not.toContain('mcp__acme__old');
    expect(tools).not.toContain('mcp__acme__plan_only');
    expect(tools).not.toContain('mcp__acme__colleague');
    expect(tools).not.toContain('mcp__acme__stranger');
    expect(planner).toStrictEqual({
      tools: [expect.objectContaining({ tool: 'mcp__acme__plan_only', runs: 1 })],
      hosts: [],
    });
    expect((await repository().of(colleague, queryOf('resolver'))).hosts).toStrictEqual([
      expect.objectContaining({ host: 'localhost', port: 8080 }),
    ]);
  });

  test('Given a bound, when the refusals are read, then each kind holds that many, the newest', async () => {
    const refusals = await repository().of(developer, queryOf('resolver', 1));

    expect(refusals.tools.map(({ tool }) => tool)).toEqual(['mcp__acme__search']);
    expect(refusals.hosts).toHaveLength(1);
  });
});

// The member's MCP server, refusing its credential: the answer Test connection would record.
class RefusingServer extends McpProbeClient {
  readonly probes: McpProbeInput[] = [];

  constructor() {
    super(
      new ErrorUtils(),
      new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
      new McpCauseUtils(new JsonUtils()),
    );
  }

  override probe(input: McpProbeInput): Promise<McpProbeResult> {
    this.probes.push(input);
    return Promise.resolve({
      ok: false,
      rejected: true,
      toolNames: [],
      message: 'The server refused the credential (401): check it, or create a new one',
      status: 401,
      cause: 'Streamable HTTP error: Error POSTing to endpoint: Unauthorized',
    });
  }
}

describe("A connector's tools read live write nothing (D155)", () => {
  test("Given a custom MCP server whose server refuses its credential, when its tools are listed, then it is said, and neither the connector's status nor the credential's validation changed", async () => {
    const credentialMapper = new CredentialMapper(new CredentialExpiryUtils(new DateFormatUtils()));
    const crypto = new CryptoService(db.config, new SecretBoxUtils());
    const connectors = new PrismaConnectorRepository(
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
    const credentialRepository = new PrismaCredentialRepository(
      db.prisma,
      credentialMapper,
      new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    );
    const id =
      (await connectors.create(
        {
          key: 'acme-tools',
          name: 'Acme tools',
          description: '',
          url: 'https://mcp.acme.example/tools',
          authScheme: 'bearer',
        },
        developer,
      )) ?? '';
    await credentialRepository.saveForConnector(
      id,
      {
        label: 'Acme',
        username: null,
        secret: crypto.encrypt(JSON.stringify({ token: 'acme-token-1234' })),
        hint: '…1234',
        expiresAt: null,
      },
      developer,
    );
    const stateOf = () =>
      db.prisma.connector.findUniqueOrThrow({
        where: { id },
        select: {
          status: true,
          statusMessage: true,
          checkedAt: true,
          credential: { select: { status: true, statusMessage: true, validatedAt: true } },
        },
      });
    const before = await stateOf();
    const server = new RefusingServer();
    const service = new ConnectorToolsService(
      connectors,
      new CredentialsService(
        credentialRepository,
        credentialMapper,
        crypto,
        new CredentialSecretUtils(),
        new JsonUtils(),
        new CredentialExpiryUtils(new DateFormatUtils()),
      ),
      new CredentialProblemUtils(new CredentialExpiryUtils(new DateFormatUtils())),
      new AuthHeadersUtils(),
      new RunConnectorPartsUtils(new OptionalUtils()),
      new ConnectorCatalogueUtils(CATALOGUE),
      new IntegrationsUtils(INTEGRATIONS),
      server,
      new ToolListingUtils(new OptionalUtils()),
      new OptionalUtils(),
    );

    const tools = await service.toolsOf(developer, id);

    expect(tools).toStrictEqual({
      tools: [],
      source: null,
      miss: 'credential_refused',
      message: null,
    });
    expect(server.probes).toStrictEqual([
      {
        url: 'https://mcp.acme.example/tools',
        headers: { Authorization: 'Bearer acme-token-1234' },
      },
    ]);
    expect(await stateOf()).toStrictEqual(before);
    await expect(service.toolsOf(colleague, id)).rejects.toMatchObject({
      code: 'CONNECTOR_NOT_FOUND',
    });
  });
});
