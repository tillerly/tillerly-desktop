import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import type { ConnectorToolsService } from '../../src/connectors/probes/connector-tools.service';
import { PoliciesService } from '../../src/policies/policies.service';
import { CodeGrantsUtils } from '../../src/policies/utils/code-grants.utils';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { PolicyMapper } from '../../src/policies/policy.mapper';
import { PrismaPolicyRepository } from '../../src/policies/prisma/prisma-policy.repository';
import { PolicyLimitsUtils } from '../../src/policies/utils/policy-limits.utils';
import { DestinationLimitsUtils } from '../../src/policies/utils/destination-limits.utils';
import { PolicyRulesService } from '../../src/policies/policy-rules.service';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { addMember, developer, migratedDatabase, type TestDatabase } from './database';
import type { ConnectorView } from '../../src/connectors/connectors.types';

// A member's Policy on PostgreSQL (D153): one rule by target, held by the database whoever writes it at
// once; a tool's rule on a connector of the member's, gone with it; a session reading only its agent's.

let db: TestDatabase;
let colleague: OwnerRef;
let customServer: string;
let colleagueServer: string;

const repository = () =>
  new PrismaPolicyRepository(
    db.prisma,
    new PolicyMapper(),
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
  );

// The connectors the service is told of: a custom MCP server, which fills no role; the member has none
// the code integrates.
const connectorsOf = (roles: ConnectorView['roles']): ConnectorsService =>
  ({
    get: () => Promise.resolve({ roles } as ConnectorView),
    list: () => Promise.resolve([]),
  }) as unknown as ConnectorsService;

const service = (roles: ConnectorView['roles'] = []) =>
  new PoliciesService(
    db.config,
    repository(),
    connectorsOf(roles),
    {} as ConnectorToolsService,
    new PolicyMapper(),
    new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils()),
    new CodeGrantsUtils(
      new IntegrationsUtils(INTEGRATIONS),
      new OptionalUtils(),
      new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils()),
    ),
    new PolicyRulesService(
      db.config,
      repository(),
      connectorsOf(roles),
      new PolicyMapper(),
      new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils()),
      new OptionalUtils(),
    ),
    new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
  );

const customConnector = async (owner: OwnerRef, key: string): Promise<string> =>
  (
    await db.prisma.connector.create({
      data: {
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        key,
        name: key,
        description: '',
        kind: 'mcp',
        authMode: 'credential',
        authScheme: 'bearer',
        url: `https://mcp.acme.example/${key}`,
      },
      select: { id: true },
    })
  ).id;

beforeAll(async () => {
  db = await migratedDatabase();
  colleague = {
    tenantId: DEVELOPMENT_SEED.organizationId,
    memberId: await addMember(db.prisma, 'bea'),
  };
  customServer = await customConnector(developer, 'acme-tools');
  colleagueServer = await customConnector(colleague, 'bea-tools');
}, 60_000);

afterAll(() => db.close());

describe("A member's Policy on PostgreSQL (D153)", () => {
  test('Given two writes of the same command at once, when they land, then one rule is kept and the other is told it exists', async () => {
    const policies = service();
    const body = {
      kind: 'command' as const,
      command: 'gcloud auth print-access-token',
      agents: ['resolver' as const],
    };

    const results = await Promise.allSettled([
      policies.addRule(developer, body),
      policies.addRule(developer, body),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'POLICY_RULE_EXISTS' },
    });
    expect(
      (await policies.view(developer)).rules.filter((rule) => rule.kind === 'command'),
    ).toHaveLength(1);
  });

  test('Given every tool of a custom MCP server, when its connector is deleted, then its rule goes with it', async () => {
    const key = 'gone-tools';
    const connectorId = await customConnector(developer, key);
    const rule = await service().addRule(developer, {
      kind: 'tool',
      connectorId,
      tool: '*',
      agents: ['planner'],
    });
    expect(rule).toMatchObject({ kind: 'tool', tool: '*', connector: { key } });

    await db.prisma.connector.delete({ where: { id: connectorId } });

    expect((await service().view(developer)).rules.map(({ id }) => id)).not.toContain(rule.id);
  });

  test("Given a colleague's connector, when a tool's rule names it, then PostgreSQL refuses it: a rule is on its member's connectors only", async () => {
    await expect(
      repository().addRule(developer, {
        kind: 'tool',
        target: 'a_tool',
        connectorId: colleagueServer,
        agents: ['resolver'],
      }),
    ).rejects.toThrow('policy_rules_connector_id_member_id_fkey');
  });

  test('Given rules and command secrets for several agents, when a session reads its own, then it gets only those naming its agent: the tools beside its policy, the rest for the job', async () => {
    const policies = service();
    await policies.addRule(developer, {
      kind: 'destination',
      host: 'localhost',
      port: 5432,
      agents: ['resolver'],
    });
    await policies.addRule(developer, {
      kind: 'tool',
      connectorId: customServer,
      tool: 'search_docs',
      agents: ['planner', 'resolver'],
    });
    await policies.addCommandSecret(developer, {
      variable: 'GCP_TOKEN',
      command: 'gcloud auth print-access-token',
      agents: ['resolver'],
    });

    const resolver = await repository().forAgent(developer, 'resolver');
    const planner = await repository().forAgent(developer, 'planner');

    expect(resolver.grants).toStrictEqual({
      commands: ['gcloud auth print-access-token'],
      destinations: [{ host: 'localhost', port: 5432 }],
      secrets: [{ variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' }],
    });
    expect(resolver.tools).toStrictEqual([{ server: 'acme-tools', tools: ['search_docs'] }]);
    expect(planner).toStrictEqual({
      tools: [{ server: 'acme-tools', tools: ['search_docs'] }],
      grants: { commands: [], destinations: [], secrets: [] },
    });
    expect(await repository().forAgent(colleague, 'resolver')).toStrictEqual({
      tools: [],
      grants: { commands: [], destinations: [], secrets: [] },
    });
  });

  test("Given a command secret, when its variable is filled again, then it is refused; a colleague's same variable is theirs", async () => {
    const body = { variable: 'NPM_TOKEN', command: 'op read npm', agents: ['resolver' as const] };
    await service().addCommandSecret(developer, body);

    await expect(service().addCommandSecret(developer, body)).rejects.toMatchObject({
      code: 'COMMAND_SECRET_EXISTS',
    });
    await expect(service().addCommandSecret(colleague, body)).resolves.toMatchObject({
      variable: 'NPM_TOKEN',
    });
  });

  test("Given a colleague's rule, when the member removes it by its id, then nothing is removed and it is not found", async () => {
    const theirs = await service().addRule(colleague, {
      kind: 'command',
      command: 'aws sts get-caller-identity',
      agents: ['resolver'],
    });

    await expect(service().removeRule(developer, theirs.id)).rejects.toMatchObject({
      code: 'POLICY_RULE_NOT_FOUND',
    });
    expect((await service().view(colleague)).rules.map(({ id }) => id)).toContain(theirs.id);
  });
});

// A rule written past the service, to try the table's constraints: its connector, its kind, its agents.
interface RuleFields {
  connectorId: string | null;
  kind: 'command' | 'tool';
  agents: [] | ['resolver'];
}

describe('The constraints of policy_rules and command_secrets (D153)', () => {
  const rule = (fields: RuleFields) =>
    db.prisma.policyRule.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        kind: fields.kind,
        target: `target-${Math.random()}`,
        connectorId: fields.connectorId,
        agents: fields.agents,
      },
    });

  test.each([
    [
      'policy_rules_tool_has_connector',
      'a tool with no connector',
      () => rule({ kind: 'tool', connectorId: null, agents: ['resolver'] }),
    ],
    [
      'policy_rules_tool_has_connector',
      'a command on a connector',
      () => rule({ kind: 'command', connectorId: customServer, agents: ['resolver'] }),
    ],
    [
      'policy_rules_some_agents',
      'a rule for no agent',
      () => rule({ kind: 'command', connectorId: null, agents: [] }),
    ],
    [
      'command_secrets_some_agents',
      'a command secret for no agent',
      () =>
        db.prisma.commandSecret.create({
          data: {
            tenantId: developer.tenantId,
            memberId: developer.memberId,
            variable: 'NO_AGENT',
            command: 'op read nothing',
            agents: [],
          },
        }),
    ],
  ])('Given %s, when %s is written, then PostgreSQL refuses it', async (name, _write, write) => {
    await expect(write()).rejects.toThrow(`violates check constraint "${name}"`);
  });

  test('Given a command of the member, when the same is written again, then policy_rules_member_target_key refuses it; the same tool on two connectors is two rules', async () => {
    const write = (connectorId: string | null, kind: 'command' | 'tool') =>
      db.prisma.policyRule.create({
        data: {
          tenantId: developer.tenantId,
          memberId: developer.memberId,
          kind,
          target: 'same-target',
          connectorId,
          agents: ['resolver'],
        },
      });
    await write(null, 'command');
    await expect(write(null, 'command')).rejects.toThrow('policy_rules_member_target_key');
    await write(customServer, 'tool');
    await expect(write(customServer, 'tool')).rejects.toThrow('policy_rules_member_tool_key');
  });
});
