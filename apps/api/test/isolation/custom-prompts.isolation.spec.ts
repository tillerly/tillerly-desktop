import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import {
  idDoor,
  ofEachParty,
  ownDoor,
  ownDoorWithIds,
  proveDoors,
  type Party,
  type World,
} from './door-proofs';

// A member's Custom prompts: theirs alone — a prompt's id, a version's id, reach none of a
// teammate's nor another organization's, which answer as ids that do not exist, and change nothing;
// the routes naming an actor change the caller's own only. The Default prompts' revisions name nobody.
// A member's custom blocks are theirs alone as their prompts are; the built-in ones every
// member reads.
//
// The library and the new prompt answer only the caller's; every door taking a prompt's or a
// version's id (a prompt from a version, an activation, a read, a rename, an archive, a draft, a
// version, a version read, a restore) answers a teammate's and another organization's as a missing
// id and changes nothing; back to the default leaves the others' active rows; a revision names
// nobody.

const unique = (): string => randomUUID().slice(0, 8);

const promptSchema = z.object({
  id: z.string(),
  originRevision: z.string().nullable(),
  draft: z.object({ updatedAt: z.string() }),
});
const versionSchema = z.object({ id: z.string() });

interface MadePrompt {
  id: string;
  name: string;
  draftAt: string;
  originRevision: string | null;
}

// A party's Resolver prompt made from the default, with what tells it apart in an answer: its name.
const promptOf = async ({ tenants }: World, party: Party): Promise<MadePrompt> => {
  const name = `The prompt of ${party} ${unique()}`;
  const made = await tenants[party].caller.read(
    promptSchema,
    'POST /api/tenants/:tenantId/prompts',
    '/api/tenants/:tenantId/prompts',
    {
      actorType: 'resolver',
      name,
      from: { kind: 'default' },
    },
  );
  return {
    id: made.id,
    name,
    draftAt: made.draft.updatedAt,
    originRevision: made.originRevision,
  };
};

// A party's Resolver prompt with its version 1: the prompt's id and the version's.
const versionOf = async (world: World, party: Party) => {
  const prompt = await promptOf(world, party);
  const version = await world.tenants[party].caller.read(
    versionSchema,
    'POST /api/tenants/:tenantId/prompts/:id/versions',
    `/api/tenants/:tenantId/prompts/${prompt.id}/versions`,
    {},
  );
  return { promptId: prompt.id, versionId: version.id };
};

// Each party's prompt, by its id.
const promptIdsOf = async (world: World) => {
  const prompts = await ofEachParty(async (party) => (await promptOf(world, party)).id);
  return {
    own: { id: prompts.developer },
    teammate: { id: prompts.teammate },
    stranger: { id: prompts.stranger },
  };
};

// Each party's prompt with its version 1, by the prompt's id.
const versionedPromptIdsOf = async (world: World) => {
  const versions = await ofEachParty((party) => versionOf(world, party));
  return {
    own: { id: versions.developer.promptId },
    teammate: { id: versions.teammate.promptId },
    stranger: { id: versions.stranger.promptId },
  };
};

// Each party's version, by its id.
const versionIdsOf = async (world: World) => {
  const versions = await ofEachParty((party) => versionOf(world, party));
  return {
    own: { versionId: versions.developer.versionId },
    teammate: { versionId: versions.teammate.versionId },
    stranger: { versionId: versions.stranger.versionId },
  };
};

const blockSchema = z.object({ id: z.string(), name: z.string() });

// A party's custom block, by its id and its name.
const blockOf = ({ tenants }: World, party: Party) =>
  tenants[party].caller.read(
    blockSchema,
    'POST /api/tenants/:tenantId/prompt-blocks',
    '/api/tenants/:tenantId/prompt-blocks',
    {
      name: `The block of ${party} ${unique()}`,
      actors: ['resolver'],
      text: `What ${party} wrote.`,
    },
  );

// Each party's custom block, by its id.
const blockIdsOf = async (world: World) => {
  const blocks = await ofEachParty((party) => blockOf(world, party));
  return {
    own: { id: blocks.developer.id },
    teammate: { id: blocks.teammate.id },
    stranger: { id: blocks.stranger.id },
  };
};

// The instant the member's draft was read at, for the save of their own.
let developerDraftAt = '';

proveDoors('custom-prompts', [
  // The library: the caller's prompts, none of a teammate's or a stranger's.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/prompts',
    arrange: async (world) => {
      const prompts = await ofEachParty(async (party) => (await promptOf(world, party)).name);
      return { own: [prompts.developer], others: [prompts.teammate, prompts.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/prompts' }),
  }),
  // A prompt made for the caller.
  ownDoorWithIds({
    door: 'POST /api/tenants/:tenantId/prompts',
    arrange: async () => {
      const name = `The developer's ${unique()}`;
      return { own: [name], others: [], ids: { name } };
    },
    request: (_world, { name }) => ({
      path: '/api/tenants/:tenantId/prompts',
      body: { actorType: 'planner', name, from: { kind: 'default' } },
    }),
  }),
  // A prompt made from a version: the caller's own only.
  idDoor({
    door: 'POST /api/tenants/:tenantId/prompts',
    arrange: versionIdsOf,
    request: ({ versionId }) => ({
      path: '/api/tenants/:tenantId/prompts',
      body: {
        actorType: 'resolver',
        name: `Copy ${unique()}`,
        from: { kind: 'version', versionId },
      },
    }),
  }),
  // Activated: the caller's own version only, under the caller's own key.
  idDoor({
    door: 'PUT /api/tenants/:tenantId/prompts/active/:actorType',
    arrange: versionIdsOf,
    request: ({ versionId }) => ({
      path: '/api/tenants/:tenantId/prompts/active/resolver',
      body: { versionId },
    }),
  }),
  // Back to the default: the caller's own active version cleared, the others' kept. The actor is the
  // version's own, the Resolver: a version is activated for its prompt's actor alone.
  ownDoor({
    door: 'DELETE /api/tenants/:tenantId/prompts/active/:actorType',
    arrange: async (world) => {
      await ofEachParty(async (party) => {
        const { versionId } = await versionOf(world, party);
        await world.tenants[party].caller.ok(
          'PUT /api/tenants/:tenantId/prompts/active/:actorType',
          '/api/tenants/:tenantId/prompts/active/resolver',
          { versionId },
        );
      });
      return { own: [], others: [] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/prompts/active/resolver' }),
    ownStatus: 204,
    after: async ({ app, tenants }) => {
      expect(
        await app.db.prisma.activePromptVersion.count({
          where: { memberId: { in: [tenants.teammate.memberId, tenants.stranger.memberId] } },
        }),
      ).toBeGreaterThanOrEqual(2);
    },
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/prompts/:id',
    arrange: promptIdsOf,
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/prompts/${id}` }),
  }),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/prompts/:id',
    arrange: promptIdsOf,
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/prompts/${id}`,
      body: { name: `Renamed ${unique()}` },
    }),
  }),
  // Archived: the caller's own only.
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/prompts/:id',
    arrange: promptIdsOf,
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/prompts/${id}` }),
    ownStatus: 204,
  }),
  idDoor({
    door: 'PUT /api/tenants/:tenantId/prompts/:id/draft',
    arrange: async (world) => {
      const prompts = await ofEachParty((party) => promptOf(world, party));
      developerDraftAt = prompts.developer.draftAt;
      return {
        own: { id: prompts.developer.id },
        teammate: { id: prompts.teammate.id },
        stranger: { id: prompts.stranger.id },
      };
    },
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/prompts/${id}/draft`,
      body: { text: `A draft ${unique()}`, expectedUpdatedAt: developerDraftAt },
    }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/prompts/:id/versions',
    arrange: promptIdsOf,
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/prompts/${id}/versions`, body: {} }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/prompts/:id/versions/:number',
    arrange: versionedPromptIdsOf,
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/prompts/${id}/versions/1` }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/prompts/:id/versions/:number/restore',
    arrange: versionedPromptIdsOf,
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/prompts/${id}/versions/1/restore` }),
  }),
  // A revision of the Default instructions, as a prompt made from the default remembers it.
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/prompt-revisions/:hash',
    arrange: async (world) => {
      const { originRevision } = await promptOf(world, 'developer');
      return { own: [], others: [], ids: { hash: originRevision ?? '' } };
    },
    request: (_world, { hash }) => ({ path: `/api/tenants/:tenantId/prompt-revisions/${hash}` }),
  }),
  // The library of blocks: the built-in ones and the caller's own, none of a teammate's or a
  // stranger's.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/prompt-blocks',
    arrange: async (world) => {
      const blocks = await ofEachParty(async (party) => (await blockOf(world, party)).name);
      return {
        own: [blocks.developer, 'Role & objective'],
        others: [blocks.teammate, blocks.stranger],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/prompt-blocks' }),
  }),
  // A block made for the caller.
  ownDoorWithIds({
    door: 'POST /api/tenants/:tenantId/prompt-blocks',
    arrange: async () => {
      const name = `The developer's block ${unique()}`;
      return { own: [name], others: [], ids: { name } };
    },
    request: (_world, { name }) => ({
      path: '/api/tenants/:tenantId/prompt-blocks',
      body: { name, actors: ['triage'], text: 'Read the logs.' },
    }),
  }),
  // A copy of the caller's own block only: a teammate's or a stranger's is not found.
  idDoor({
    door: 'POST /api/tenants/:tenantId/prompt-blocks/:id/duplicate',
    arrange: blockIdsOf,
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/prompt-blocks/${id}/duplicate`,
      body: { origin: 'custom' },
    }),
  }),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/prompt-blocks/:id',
    arrange: blockIdsOf,
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/prompt-blocks/${id}`,
      body: { name: `Renamed ${unique()}` },
    }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/prompt-blocks/:id',
    arrange: blockIdsOf,
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/prompt-blocks/${id}` }),
    ownStatus: 204,
  }),
]);
