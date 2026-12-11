import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { deniedToolOf, refusedHostOf, runOf } from './rows';
import {
  idDoor,
  ofEachParty,
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  type Party,
  type World,
} from './door-proofs';

// A member's Policy (D153): theirs alone — another organization's rule or command secret is not found,
// a teammate's too, and no command, variable or rule of anyone else's reaches them. A tool's rule is
// on a connector of the member's: another's connector is not found.

const idSchema = z.object({ id: z.string() });

const unique = (): string => randomUUID().slice(0, 8);

// A party's rule and command secret, with what would tell them apart in an answer.
interface PartyPolicy {
  ruleId: string;
  command: string;
  secretId: string;
  variable: string;
}

const policyOf = async ({ tenants }: World, party: Party): Promise<PartyPolicy> => {
  const caller = tenants[party].caller;
  const command = `gcloud auth print-${party}-${unique()}`;
  const variable = `TOKEN_${party.toUpperCase()}_${unique().toUpperCase().replaceAll('-', '_')}`;
  const rule = await caller.read(
    idSchema,
    'POST /api/tenants/:tenantId/policies/rules',
    '/api/tenants/:tenantId/policies/rules',
    {
      kind: 'command',
      command,
      agents: ['resolver'],
    },
  );
  const secret = await caller.read(
    idSchema,
    'POST /api/tenants/:tenantId/policies/command-secrets',
    '/api/tenants/:tenantId/policies/command-secrets',
    { variable, command: `op read ${party}-${unique()}`, agents: ['resolver'] },
  );
  return { ruleId: rule.id, command, secretId: secret.id, variable };
};

const traceOf = ({ ruleId, command, secretId, variable }: PartyPolicy): string[] => [
  ruleId,
  command,
  secretId,
  variable,
];

// A custom MCP server of the party's: a tool's rule is on it.
const connectorOf = async ({ tenants }: World, party: Party): Promise<string> =>
  (await customServerOf({ tenants }, party)).id;

interface PartyServer {
  id: string;
  key: string;
}

const customServerOf = async (
  { tenants }: Pick<World, 'tenants'>,
  party: Party,
): Promise<PartyServer> => {
  const key = `c-${unique()}`;
  const { id } = await tenants[party].caller.read(
    idSchema,
    'POST /api/tenants/:tenantId/connectors',
    '/api/tenants/:tenantId/connectors',
    {
      key,
      name: `MCP of ${party} ${key}`,
      url: `https://mcp.acme.example/${key}`,
      authScheme: 'bearer',
    },
  );
  return { id, key };
};

// The same, with a credential stored as the dashboard stores it: its tools are listed from the fake
// MCP servers.
const listedServerOf = async (world: World, party: Party): Promise<string> => {
  const { id } = await customServerOf(world, party);
  await world.tenants[party].caller.ok(
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${id}/credential`,
    { label: `key-of-${party}-${unique()}`, token: `secret-${unique()}` },
  );
  return id;
};

// What a party's Resolver sessions were refused: a tool of their custom server, and a host on the
// loopback, each named for them alone.
interface PartyRefusals {
  serverId: string;
  tool: string;
  host: string;
}

const refusalsOf = async (world: World, party: Party): Promise<PartyRefusals> => {
  const server = await customServerOf(world, party);
  const tool = `tool_of_${party}_${unique().replaceAll('-', '_')}`;
  const host = `db-${party}-${unique()}.acme.test`;
  const runId = await runOf(world.app.db.prisma, world.tenants[party], {
    actorType: 'resolver',
    status: 'failed',
    finishedAt: new Date(),
    harnessKey: 'claude',
  });
  await deniedToolOf(world.app.db.prisma, runId, `mcp__${server.key}__${tool}`);
  await refusedHostOf(world.app.db.prisma, runId, host, 5432);
  return { serverId: server.id, tool, host };
};

const refusalTraceOf = ({ serverId, tool, host }: PartyRefusals): string[] => [
  serverId,
  tool,
  host,
];

// Every connector of a party's, the built-in ones the code integrates included.
const connectorIdsOf = async ({ app, tenants }: World, party: Party): Promise<string[]> =>
  (
    await app.db.prisma.connector.findMany({
      where: { memberId: tenants[party].memberId },
      select: { id: true },
    })
  ).map(({ id }) => id);

proveDoors(
  'policies',
  [
    // The code's servers name the member's connectors that fill a role: never another's.
    ownDoor({
      door: 'GET /api/tenants/:tenantId/policies',
      arrange: async (world) => {
        const { developer, teammate, stranger } = await ofEachParty((party) =>
          policyOf(world, party),
        );
        const connectors = await ofEachParty((party) => connectorIdsOf(world, party));
        return {
          own: traceOf(developer),
          others: traceOf(teammate)
            .concat(traceOf(stranger))
            .concat(connectors.teammate)
            .concat(connectors.stranger),
        };
      },
      request: () => ({ path: '/api/tenants/:tenantId/policies' }),
    }),
    // A connector's tools, listed from its server with its own credential: another's is not found,
    // and its server is not asked.
    idDoor({
      door: 'GET /api/tenants/:tenantId/policies/connectors/:id/tools',
      arrange: async (world) => {
        world.app.mcpServers.toolNames = ['a_tool'];
        const ids = await ofEachParty((party) => listedServerOf(world, party));
        return {
          own: { id: ids.developer },
          teammate: { id: ids.teammate },
          stranger: { id: ids.stranger },
        };
      },
      request: ({ id }) => ({ path: `/api/tenants/:tenantId/policies/connectors/${id}/tools` }),
    }),
    // What the member's Resolver sessions were refused: none of a teammate's or a stranger's.
    ownDoor({
      door: 'GET /api/tenants/:tenantId/policies/refusals',
      arrange: async (world) => {
        const { developer, teammate, stranger } = await ofEachParty((party) =>
          refusalsOf(world, party),
        );
        return {
          own: refusalTraceOf(developer),
          others: refusalTraceOf(teammate).concat(refusalTraceOf(stranger)),
        };
      },
      request: () => ({ path: '/api/tenants/:tenantId/policies/refusals?agent=resolver' }),
    }),
    // A tool's rule on another's connector: their connector is not found.
    idDoor({
      door: 'POST /api/tenants/:tenantId/policies/rules',
      arrange: async (world) => {
        const ids = await ofEachParty((party) => connectorOf(world, party));
        return {
          own: { id: ids.developer },
          teammate: { id: ids.teammate },
          stranger: { id: ids.stranger },
        };
      },
      request: ({ id }) => ({
        path: '/api/tenants/:tenantId/policies/rules',
        body: { kind: 'tool', connectorId: id, tool: 'a_tool', agents: ['resolver'] },
      }),
    }),
    idDoor({
      door: 'DELETE /api/tenants/:tenantId/policies/rules/:id',
      arrange: async (world) => {
        const policies = await ofEachParty((party) => policyOf(world, party));
        return {
          own: { id: policies.developer.ruleId },
          teammate: { id: policies.teammate.ruleId },
          stranger: { id: policies.stranger.ruleId },
        };
      },
      request: ({ id }) => ({ path: `/api/tenants/:tenantId/policies/rules/${id}` }),
    }),
  ].concat(
    // A variable is the member's: the teammate's, or the stranger's, is free for the member — a
    // refusal would tell them the other fills it.
    (['stranger', 'teammate'] as const).map((other) =>
      ownDoorWithIds({
        door: 'POST /api/tenants/:tenantId/policies/command-secrets',
        arrange: async (world) => {
          const theirs = await policyOf(world, other);
          return {
            own: [theirs.variable],
            others: traceOf(theirs).filter((value) => value !== theirs.variable),
            ids: { variable: theirs.variable },
          };
        },
        request: (_world, { variable }) => ({
          path: '/api/tenants/:tenantId/policies/command-secrets',
          body: { variable, command: 'op read mine', agents: ['resolver'] },
        }),
      }),
    ),
    [
      idDoor({
        door: 'DELETE /api/tenants/:tenantId/policies/command-secrets/:id',
        arrange: async (world) => {
          const policies = await ofEachParty((party) => policyOf(world, party));
          return {
            own: { id: policies.developer.secretId },
            teammate: { id: policies.teammate.secretId },
            stranger: { id: policies.stranger.secretId },
          };
        },
        request: ({ id }) => ({ path: `/api/tenants/:tenantId/policies/command-secrets/${id}` }),
      }),
    ],
  ),
);
