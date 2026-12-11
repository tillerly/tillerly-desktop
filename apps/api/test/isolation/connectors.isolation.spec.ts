import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { anyAnswerSchema } from '../../src/providers/atlassian/code-host/bitbucket.validators';
import {
  idDoor,
  ofEachParty,
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  type Party,
  type World,
} from './door-proofs';

// Connectors and their credentials (D30): a member's, every one of them — another organization's is not
// found, a teammate's is refused, and no credential's hint, label or secret reaches anyone else.

// What the audit reads of a connector the dashboard answers, and of its credential saved.
const connectorSchema = z.object({ id: z.string(), key: z.string() });
const connectorsSchema = z.array(connectorSchema);
const savedSchema = z.object({ credential: z.object({ id: z.string() }) });

// A connector of a party's, with what would tell it apart in an answer: its key, and — when it has a
// credential — the credential's id, label and hint (the last four characters of its token, upper case
// so that no id of the service can hold them by chance).
interface PartyConnector {
  id: string;
  key: string;
  credentialId: string | null;
  label: string;
  hint: string;
}

const unique = (): string => randomUUID().slice(0, 8);

// Four upper-case letters no cuid, uuid nor key of the service holds.
const TAILS: Record<Party, string> = { developer: 'QZDV', teammate: 'QZTM', stranger: 'QZST' };

// A custom MCP server of the party's, added as the dashboard adds it — with a bearer credential when
// asked, stored as the dashboard stores it (its test reaches the fake MCP servers).
const connectorOf = async (
  { tenants }: World,
  party: Party,
  withCredential: boolean,
): Promise<PartyConnector> => {
  const caller = tenants[party].caller;
  const key = `c-${unique()}`;
  const { id } = await caller.read(
    connectorSchema,
    'POST /api/tenants/:tenantId/connectors',
    '/api/tenants/:tenantId/connectors',
    {
      key,
      name: `MCP of ${party} ${key}`,
      url: `https://mcp.acme.example/${key}`,
      authScheme: 'bearer',
    },
  );
  const label = `key-of-${party}-${unique()}`;
  if (!withCredential) {
    return { id, key, credentialId: null, label, hint: `••••${TAILS[party]}` };
  }
  const saved = await caller.read(
    savedSchema,
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${id}/credential`,
    { label, token: `secret-${unique()}-${TAILS[party]}` },
  );
  return { id, key, credentialId: saved.credential.id, label, hint: `••••${TAILS[party]}` };
};

// One connector of each party's.
const connectorsOf = async (world: World, withCredential = false) => {
  const { developer, teammate, stranger } = await ofEachParty((party) =>
    connectorOf(world, party, withCredential),
  );
  return { own: developer, teammate, stranger };
};

// Everything of a connector another party must never be answered.
const traceOf = ({ id, key, credentialId, label, hint }: PartyConnector): string[] => [
  id,
  key,
  label,
  hint,
  ...(credentialId === null ? [] : [credentialId]),
];

// Every connector a party has — their built-in ones included, which every member is given (D30).
const allIdsOf = async ({ tenants }: World, party: Party): Promise<string[]> =>
  (
    await tenants[party].caller.read(
      connectorsSchema,
      'GET /api/tenants/:tenantId/connectors',
      '/api/tenants/:tenantId/connectors',
    )
  ).map(({ id }) => id);

// The built-in code host connector of a party's (bitbucket), with a Basic credential of its own.
const codeHostOf = async ({ tenants }: World, party: Party): Promise<string> => {
  const caller = tenants[party].caller;
  const connectors = await caller.read(
    connectorsSchema,
    'GET /api/tenants/:tenantId/connectors',
    '/api/tenants/:tenantId/connectors',
  );
  const { id } = connectors.find(({ key }) => key === 'bitbucket') ?? { id: '' };
  await caller.ok(
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${id}/credential`,
    {
      label: `bitbucket-of-${party}-${unique()}`,
      username: `${party}@acme.example`,
      token: `app-password-${unique()}-${TAILS[party]}`,
    },
  );
  return id;
};

const byIds = (connectors: Awaited<ReturnType<typeof connectorsOf>>) => ({
  own: { id: connectors.own.id },
  stranger: { id: connectors.stranger.id },
  teammate: { id: connectors.teammate.id },
});

proveDoors('connectors', [
  ownDoor({
    door: 'GET /api/tenants/:tenantId/connectors',
    arrange: async (world) => {
      const connectors = await connectorsOf(world, true);
      return {
        own: traceOf(connectors.own),
        others: [
          ...traceOf(connectors.teammate),
          ...traceOf(connectors.stranger),
          ...(await allIdsOf(world, 'teammate')),
          ...(await allIdsOf(world, 'stranger')),
        ],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/connectors' }),
  }),
  // A key is the member's (D30): the stranger's key, or the teammate's, is free for the member —
  // a refusal would tell them the other has it.
  ...(['stranger', 'teammate'] as const).map((other) =>
    ownDoorWithIds({
      door: 'POST /api/tenants/:tenantId/connectors',
      arrange: async (world) => {
        const theirs = await connectorOf(world, other, true);
        return {
          own: [theirs.key],
          others: traceOf(theirs).filter((value) => value !== theirs.key),
          ids: { key: theirs.key },
        };
      },
      request: (_world, { key }) => ({
        path: '/api/tenants/:tenantId/connectors',
        body: {
          key,
          name: `Mine ${key}`,
          url: `https://mcp.acme.example/mine-${key}`,
          authScheme: 'bearer',
        },
      }),
    }),
  ),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/connectors/:id',
    arrange: async (world) => byIds(await connectorsOf(world)),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/connectors/${id}`,
      body: { name: 'Renamed', url: 'https://mcp.acme.example/renamed', harnessServerName: null },
    }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/connectors/:id',
    arrange: async (world) => byIds(await connectorsOf(world)),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/connectors/${id}` }),
  }),
  // A custom MCP server: its test lists its tools with the stored credential.
  idDoor({
    door: 'POST /api/tenants/:tenantId/connectors/:id/check',
    arrange: async (world) => {
      world.app.mcpServers.toolNames = ['a_tool'];
      return byIds(await connectorsOf(world, true));
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/connectors/${id}/check` }),
  }),
  // A built-in API connector: its test calls the code host with the stored credential.
  idDoor({
    door: 'POST /api/tenants/:tenantId/connectors/:id/check',
    arrange: async (world) => {
      world.app.vendors.answer(/^https:\/\/api\.bitbucket\.org\/2\.0\//, anyAnswerSchema, {});
      const ids = await ofEachParty((party) => codeHostOf(world, party));
      return {
        own: { id: ids.developer },
        teammate: { id: ids.teammate },
        stranger: { id: ids.stranger },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/connectors/${id}/check` }),
  }),
  idDoor({
    door: 'PUT /api/tenants/:tenantId/connectors/:id/credential',
    arrange: async (world) => {
      world.app.mcpServers.toolNames = ['a_tool'];
      return byIds(await connectorsOf(world, true));
    },
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/connectors/${id}/credential`,
      body: { label: 'Replaced', token: `replaced-${unique()}` },
    }),
  }),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/connectors/:id/credential',
    arrange: async (world) => byIds(await connectorsOf(world, true)),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/connectors/${id}/credential`,
      body: { label: 'Relabelled', expiresAt: '2099-12-31' },
    }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/connectors/:id/credential',
    arrange: async (world) => byIds(await connectorsOf(world, true)),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/connectors/${id}/credential` }),
  }),
]);
