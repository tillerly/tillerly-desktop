import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { DEFAULT_HARNESS_KEY } from '../../src/harnesses/harnesses.constants';
import {
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  type OwnValuesWithIds,
  type Party,
  type World,
} from './door-proofs';
import { runnersOf } from './runners';

// Harnesses and models (D42, D44): rows of the catalogue, the same for everyone, so their ids are no
// tenant's and no "other's id" exists to try. What is a member's is their configuration of each — the
// CLI, the login, the selection, the default model, the models they enable — and their API key. Each
// door is therefore tried as the member's own, after the teammate and the stranger set values of
// their own on the same harness and model: the member's answer holds none of them, and the
// member's call changes no row of theirs (a row of theirs names their member's id, which
// door-proofs.ts looks for in every row written).

// What the audit reads of the Harness page's answer: each harness, its models and its API key.
const modelSchema = z.object({ id: z.string(), key: z.string() });
const harnessSchema = z.object({
  id: z.string(),
  key: z.string(),
  models: z.array(modelSchema),
  credential: z.object({ id: z.string() }).nullable(),
});

type HarnessAnswer = z.infer<typeof harnessSchema>;
type ModelAnswer = z.infer<typeof modelSchema>;

// The ids a harness's door is called with: the harness's, and its last model's.
type HarnessIds = OwnValuesWithIds<'id' | 'modelId'>;

const unique = (): string => randomUUID().slice(0, 8);

// Four upper-case letters no cuid, uuid nor key of the service holds: the last of an API key, which
// its hint shows.
const TAILS: Record<Party, string> = { developer: 'QZDV', teammate: 'QZTM', stranger: 'QZST' };

const harnessOf = async ({ tenants }: World, party: Party): Promise<HarnessAnswer> => {
  const harnesses = await tenants[party].caller.read(
    z.array(harnessSchema),
    'GET /api/tenants/:tenantId/harnesses',
    '/api/tenants/:tenantId/harnesses',
  );
  return (
    harnesses.find(({ key }) => key === DEFAULT_HARNESS_KEY) ??
    Promise.reject(new Error(`No ${DEFAULT_HARNESS_KEY} harness in the catalogue`))
  );
};

// The last model of the catalogue's default harness: not its default model.
const modelOf = (harness: HarnessAnswer): ModelAnswer =>
  harness.models.at(-1) ?? { id: '', key: '' };

// What the party set of the harness, as the Harness page sets it — selected, their CLI's path, an
// API key and its login, a default model, the last model turned off — and what of it would tell it
// apart in another's answer.
const configure = async (world: World, party: Party): Promise<string[]> => {
  const caller = world.tenants[party].caller;
  const harness = await harnessOf(world, party);
  const binaryPath = `/opt/${party}-${unique()}/claude`;
  const label = `api-key-of-${party}-${unique()}`;
  await caller.ok(
    'POST /api/tenants/:tenantId/harnesses/:id/select',
    `/api/tenants/:tenantId/harnesses/${harness.id}/select`,
  );
  await caller.ok(
    'PATCH /api/tenants/:tenantId/harnesses/:id/configuration',
    `/api/tenants/:tenantId/harnesses/${harness.id}/configuration`,
    {
      binaryPath,
      authMode: 'api_key',
      defaultModelId: modelOf(harness).id,
    },
  );
  const saved = await caller.read(
    harnessSchema,
    'PUT /api/tenants/:tenantId/harnesses/:id/credential',
    `/api/tenants/:tenantId/harnesses/${harness.id}/credential`,
    { label, token: `sk-${unique()}-${TAILS[party]}` },
  );
  await caller.ok(
    'PATCH /api/tenants/:tenantId/models/:id',
    `/api/tenants/:tenantId/models/${modelOf(harness).id}`,
    {
      enabled: false,
    },
  );
  // The CLI's path is the person's (D179): where the other is the member in their other tenant, it
  // is theirs in both, and tells nothing apart.
  const samePerson = world.tenants[party].userId === world.tenants.developer.userId;
  return [binaryPath]
    .filter(() => !samePerson)
    .concat([label, `••••${TAILS[party]}`, saved.credential?.id ?? label]);
};

// The teammate's and the stranger's configuration, set once for the file: each case reads it.
const othersSet = new WeakMap<World, Promise<string[]>>();

const othersOf = (world: World): Promise<string[]> => {
  const set =
    othersSet.get(world) ??
    Promise.all([configure(world, 'teammate'), configure(world, 'stranger')]).then((values) =>
      values.flat(),
    );
  othersSet.set(world, set);
  return set;
};

// The case's values: the others', and the ids of the harness and its last model for the request.
const arranged = async (world: World, own: string[] = []): Promise<HarnessIds> => {
  const others = await othersOf(world);
  const harness = await harnessOf(world, 'developer');
  return {
    own: [harness.id, ...own],
    others,
    ids: { id: harness.id, modelId: modelOf(harness).id },
  };
};

// The member's API key of the harness, stored before the case.
const withOwnKey = async (world: World): Promise<string[]> => {
  const harness = await harnessOf(world, 'developer');
  const label = `api-key-of-developer-${unique()}`;
  await world.tenants.developer.caller.ok(
    'PUT /api/tenants/:tenantId/harnesses/:id/credential',
    `/api/tenants/:tenantId/harnesses/${harness.id}/credential`,
    {
      label,
      token: `sk-${unique()}-${TAILS.developer}`,
    },
  );
  return [label, `••••${TAILS.developer}`];
};

// What asks the member's Runner — a check, a reading of the usage — needs it connected: the
// member's, its stream open and its hello said (runners.ts).
const withRunner = async (world: World): Promise<HarnessIds> => {
  await (await runnersOf(world)).developer.connect();
  return { ...(await arranged(world)), own: [] };
};

const ownBinaryPath = `/opt/developer-${unique()}/claude`;
const ownLabel = `api-key-of-developer-${unique()}`;

proveDoors('harnesses', [
  ownDoor({
    door: 'GET /api/tenants/:tenantId/harnesses',
    arrange: async (world) => arranged(world, await withOwnKey(world)),
    request: () => ({ path: '/api/tenants/:tenantId/harnesses' }),
  }),
  ownDoorWithIds({
    door: 'POST /api/tenants/:tenantId/harnesses/:id/select',
    arrange: (world) => arranged(world),
    request: (_world, { id }) => ({ path: `/api/tenants/:tenantId/harnesses/${id}/select` }),
  }),
  ownDoorWithIds({
    door: 'PATCH /api/tenants/:tenantId/harnesses/:id/configuration',
    arrange: (world) => arranged(world, [ownBinaryPath]),
    request: (_world, { id, modelId }) => ({
      path: `/api/tenants/:tenantId/harnesses/${id}/configuration`,
      body: { binaryPath: ownBinaryPath, authMode: 'account', defaultModelId: modelId },
    }),
  }),
  ownDoorWithIds({
    door: 'POST /api/tenants/:tenantId/harnesses/:id/check',
    arrange: withRunner,
    request: (_world, { id }) => ({ path: `/api/tenants/:tenantId/harnesses/${id}/check` }),
  }),
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/harnesses/:id/usage',
    arrange: (world) => arranged(world),
    request: (_world, { id }) => ({ path: `/api/tenants/:tenantId/harnesses/${id}/usage` }),
  }),
  ownDoorWithIds({
    door: 'POST /api/tenants/:tenantId/harnesses/:id/usage/refresh',
    arrange: withRunner,
    request: (_world, { id }) => ({ path: `/api/tenants/:tenantId/harnesses/${id}/usage/refresh` }),
  }),
  ownDoorWithIds({
    door: 'PUT /api/tenants/:tenantId/harnesses/:id/credential',
    arrange: (world) => arranged(world, [ownLabel, `••••${TAILS.developer}`]),
    request: (_world, { id }) => ({
      path: `/api/tenants/:tenantId/harnesses/${id}/credential`,
      body: { label: ownLabel, token: `sk-${unique()}-${TAILS.developer}` },
    }),
  }),
  ownDoorWithIds({
    door: 'DELETE /api/tenants/:tenantId/harnesses/:id/credential',
    arrange: async (world) => {
      await withOwnKey(world);
      return arranged(world);
    },
    request: (_world, { id }) => ({ path: `/api/tenants/:tenantId/harnesses/${id}/credential` }),
  }),
  ownDoorWithIds({
    door: 'PATCH /api/tenants/:tenantId/models/:id',
    arrange: async (world) => {
      const values = await arranged(world);
      return { ...values, own: [...values.own, values.ids.modelId] };
    },
    request: (_world, { modelId }) => ({
      path: `/api/tenants/:tenantId/models/${modelId}`,
      body: { enabled: false },
    }),
  }),
]);
