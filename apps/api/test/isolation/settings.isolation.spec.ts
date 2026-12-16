import { randomBytes, randomUUID } from 'node:crypto';
import type { ListedWorktree } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import { idDoor, ownDoor, ownDoorWithIds, proveDoors, type Party, type World } from './door-proofs';
import { runnersOf } from './runners';
import type { Person } from './tenants';

// What a member or their organization configures (settings): the member's workspace, the
// organization's log retention (D119), the actors — catalogue rows shared by every organization, each
// organization with its configuration of them and each member with their own resolvers (D45, D58,
// D72) —, the member's Runner (D54) and its worktrees, kept in the API's memory as the Runner reported
// them (D84). An actor's id is no tenant's: its doors are proved by what the caller's change
// writes and answers — organization A's configuration and the caller's own resolvers only.

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

// The person's repositories folder (D179), written as PATCH /api/tenants/:tenantId/workspace writes it.
const setReposRoot = async ({ app }: World, person: Person, reposRoot: string): Promise<void> => {
  await app.db.prisma.userSettings.upsert({
    where: { userId: person.userId },
    create: { userId: person.userId, reposRoot },
    update: { reposRoot },
  });
};

// A distinctive folder for each party.
const reposRootsOf = async (world: World) => {
  const roots = {
    developer: `/repos/${unique('developer')}`,
    teammate: `/repos/${unique('teammate')}`,
    stranger: `/repos/${unique('stranger')}`,
  };
  for (const party of PARTIES) {
    await setReposRoot(world, world.tenants[party], roots[party]);
  }
  return roots;
};

const setLogRetention = async ({ app }: World, person: Person, logRetentionDays: number) => {
  await app.db.prisma.tenantSettings.update({
    where: { tenantId: person.tenantId },
    data: { logRetentionDays },
  });
};

const retention = (days: number): string => `"logRetentionDays":${days}`;

const resolverIdOf = async ({ app }: World): Promise<string> => {
  const { id } = await app.db.prisma.actor.findUniqueOrThrow({
    where: { type: 'resolver' },
    select: { id: true },
  });
  return id;
};

// The organization's number of resolvers (D72), as PATCH /api/tenants/:tenantId/actors/:id/configuration writes it.
const setResolverInstances = async (world: World, person: Person, instances: number) => {
  const actorId = await resolverIdOf(world);
  await world.app.db.prisma.actorConfiguration.upsert({
    where: { actorId_tenantId: { actorId, tenantId: person.tenantId } },
    create: { actorId, tenantId: person.tenantId, instances },
    update: { instances },
  });
};

// The member's own resolvers (D58), as PUT /api/tenants/:tenantId/actors/:id/slots writes them.
const setResolverSlots = async ({ app }: World, person: Person, resolverSlots: number) => {
  await app.db.prisma.memberSettings.upsert({
    where: { memberId: person.memberId },
    create: { memberId: person.memberId, resolverSlots },
    update: { resolverSlots },
  });
};

// Each organization's resolvers and each member's own, distinct from one another.
interface Resolvers {
  instances: { a: number; b: number };
  slots: Record<Party, number>;
}

const arrangeResolvers = async (world: World, { instances, slots }: Resolvers) => {
  const { developer, teammate, stranger } = world.tenants;
  await setResolverInstances(world, developer, instances.a);
  await setResolverInstances(world, stranger, instances.b);
  for (const party of PARTIES) {
    await setResolverSlots(world, world.tenants[party], slots[party]);
  }
  return { developer, teammate, stranger, resolverId: await resolverIdOf(world) };
};

const instancesNeedle = (instances: number): string => `"instances":${instances}`;
const slotsNeedle = (slots: number): string => `"slots":${slots}`;

// A resolver's session of the person's queued on that slot: the lowering of a resolver it is on is
// refused to its owner, and to them only.
const queuedOnSlot = async (world: World, person: Person, slot: number): Promise<void> => {
  await world.app.db.prisma.run.create({
    data: {
      tenantId: person.tenantId,
      memberId: person.memberId,
      actorId: await resolverIdOf(world),
      slot,
      trigger: 'manual',
      status: 'queued',
    },
    select: { id: true },
  });
};

// The member's Runner connected — its stream open and its hello said (runners.ts) —, as Refresh
// and the deletion of a worktree need it. Once per file: the worktrees it reported stay the API's.
const connections = new WeakMap<World, Promise<void>>();

const connectDeveloper = (world: World): Promise<void> => {
  const connecting =
    connections.get(world) ?? runnersOf(world).then(({ developer }) => developer.connect());
  connections.set(world, connecting);
  return connecting;
};

// A worktree as a Runner lists it, of a clone whose remote is given.
const worktreeOf = (party: Party, remoteUrl: string): ListedWorktree => {
  const folder = unique(`ACME-${party}`).toUpperCase();
  const repository = unique(`repo-of-${party}`);
  return {
    id: randomBytes(8).toString('hex'),
    layout: 'slot',
    path: `/machines/${party}/${repository}.tickets/slot-1/${folder}`,
    folder,
    slot: 1,
    clone: `/machines/${party}/${repository}`,
    repository,
    remoteUrl,
    branch: unique(`branch-of-${party}`),
    changedAt: null,
    uncommitted: false,
    notPushed: 0,
    unread: null,
  };
};

// The worktrees each party's Runner reported (POST /api/runner/worktrees), all of one repository — of
// which each party has a project, so that a project of another's matched to the member's worktree
// would show. Once per file: the listings are the API's memory.
interface PartyWorktrees {
  worktree: ListedWorktree;
  projectId: string;
}

const reportedWorktrees = new WeakMap<World, Promise<Record<Party, PartyWorktrees>>>();

const worktreesOf = (world: World): Promise<Record<Party, PartyWorktrees>> => {
  const reported =
    reportedWorktrees.get(world) ??
    (async () => {
      const runners = await runnersOf(world);
      const name = unique('shared-repo');
      const remoteUrl = `git@bitbucket.org:acme/${name}.git`;
      const of = async (party: Party): Promise<PartyWorktrees> => {
        const person = world.tenants[party];
        const { id: projectId } = await world.app.db.prisma.project.create({
          data: {
            tenantId: person.tenantId,
            memberId: person.memberId,
            name,
            path: `/repos/${party}/${name}`,
            remoteUrl,
            codeHost: 'bitbucket',
            codeHostRepo: `acme/${name}`,
          },
          select: { id: true },
        });
        const worktree = worktreeOf(party, remoteUrl);
        const answer = await runners[party].caller.call(
          'POST /api/runner/worktrees',
          '/api/runner/worktrees',
          {
            askedAt: null,
            worktrees: [worktree],
            failure: null,
            removal: null,
          },
        );
        if (answer.status !== 204) {
          throw new Error(`The report answered ${answer.status}: ${JSON.stringify(answer.body)}`);
        }
        return { worktree, projectId };
      };
      return {
        developer: await of('developer'),
        teammate: await of('teammate'),
        stranger: await of('stranger'),
      };
    })();
  reportedWorktrees.set(world, reported);
  return reported;
};

const shownOf = ({ worktree, projectId }: PartyWorktrees): string[] => [
  worktree.id,
  worktree.path,
  worktree.branch ?? '',
  projectId,
];

proveDoors('settings', [
  // The workspace: the member's own (D45) — its folder their person's (D179), the same in each tenant
  // of theirs, so never crossed between them.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/workspace',
    arrange: async (world) => {
      const roots = await reposRootsOf(world);
      return { own: [roots.developer], others: [roots.teammate, roots.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/workspace' }),
    acrossTenants: false,
  }),
  ownDoorWithIds({
    door: 'PATCH /api/tenants/:tenantId/workspace',
    arrange: async (world) => {
      const roots = await reposRootsOf(world);
      const changed = `/repos/${unique('developer-changed')}`;
      return { own: [changed], others: [roots.teammate, roots.stranger], ids: { changed } };
    },
    request: (_world, { changed }) => ({
      path: '/api/tenants/:tenantId/workspace',
      body: { reposRoot: changed },
    }),
    acrossTenants: false,
  }),

  // The organization's settings (D119): organization A's, never B's.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/settings',
    arrange: async (world) => {
      await setLogRetention(world, world.tenants.developer, 143);
      await setLogRetention(world, world.tenants.stranger, 287);
      return { own: [retention(143)], others: [retention(287)] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/settings' }),
  }),
  ownDoor({
    door: 'PATCH /api/tenants/:tenantId/settings',
    arrange: async (world) => {
      await setLogRetention(world, world.tenants.developer, 143);
      await setLogRetention(world, world.tenants.stranger, 287);
      return { own: [retention(211)], others: [retention(287)] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/settings', body: { logRetentionDays: 211 } }),
  }),

  // The actors: the catalogue's rows, organization A's configuration and the caller's resolvers —
  // not the teammate's, so not tried in a person's own tenant, whose owner is alone.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/actors',
    arrange: async (world) => {
      await arrangeResolvers(world, {
        instances: { a: 5, b: 4 },
        slots: { developer: 3, teammate: 2, stranger: 4 },
      });
      return {
        own: [`${instancesNeedle(5)},${slotsNeedle(3)}`],
        others: [instancesNeedle(4), slotsNeedle(2), slotsNeedle(4)],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/actors' }),
    acrossTenants: false,
  }),
  // Lowering organization A's maximum brings A's members down (D72): B's configuration, and B's
  // members above it, stay as they are.
  ownDoorWithIds({
    door: 'PATCH /api/tenants/:tenantId/actors/:id/configuration',
    arrange: async (world) => {
      const { resolverId } = await arrangeResolvers(world, {
        instances: { a: 5, b: 5 },
        slots: { developer: 5, teammate: 4, stranger: 5 },
      });
      return {
        own: [`${instancesNeedle(2)},${slotsNeedle(2)}`],
        others: [instancesNeedle(5), slotsNeedle(5)],
        ids: { id: resolverId },
      };
    },
    request: (_world, { id }) => ({
      path: `/api/tenants/:tenantId/actors/${id}/configuration`,
      body: { instances: 2 },
    }),
  }),
  // Raising the caller's resolvers writes theirs only.
  ownDoorWithIds({
    door: 'PUT /api/tenants/:tenantId/actors/:id/slots',
    arrange: async (world) => {
      const { resolverId } = await arrangeResolvers(world, {
        instances: { a: 5, b: 5 },
        slots: { developer: 1, teammate: 4, stranger: 4 },
      });
      return { own: [slotsNeedle(2)], others: [slotsNeedle(4)], ids: { id: resolverId } };
    },
    request: (_world, { id }) => ({
      path: `/api/tenants/:tenantId/actors/${id}/slots`,
      body: { slots: 2 },
    }),
  }),
  // Lowering them is refused only by a session of the caller's on a resolver it turns off: the
  // teammate's and the stranger's sessions queued there do not refuse it, nor are they touched.
  ownDoorWithIds({
    door: 'PUT /api/tenants/:tenantId/actors/:id/slots',
    arrange: async (world) => {
      const { teammate, stranger, resolverId } = await arrangeResolvers(world, {
        instances: { a: 5, b: 5 },
        slots: { developer: 5, teammate: 4, stranger: 4 },
      });
      await queuedOnSlot(world, teammate, 4);
      await queuedOnSlot(world, stranger, 4);
      return { own: [slotsNeedle(2)], others: [slotsNeedle(4)], ids: { id: resolverId } };
    },
    request: (_world, { id }) => ({
      path: `/api/tenants/:tenantId/actors/${id}/slots`,
      body: { slots: 2 },
    }),
  }),

  // The member's Runner (D54): theirs only.
  ownDoor({
    door: 'GET /api/runners/mine',
    arrange: async (world) => {
      const runners = await runnersOf(world);
      return {
        own: [runners.developer.name],
        others: [runners.teammate.name, runners.stranger.name],
      };
    },
    request: () => ({ path: '/api/runners/mine' }),
  }),

  // Pause and Resume (D204): the caller's person alone — the teammate's sessions and the stranger's go
  // on starting. Resumed after, as the doors next to it need. The sessions another door left queued
  // with no project go first: the pass of the queue a pause starts drops them, whoever's they are.
  ownDoor({
    door: 'PUT /api/me/pause',
    arrange: async (world) => {
      await world.app.db.prisma.run.deleteMany({ where: { status: 'queued', projectId: null } });
      const runners = await runnersOf(world);
      return {
        own: [runners.developer.name],
        others: [runners.teammate.name, runners.stranger.name],
      };
    },
    request: () => ({ path: '/api/me/pause', body: { sessions: 'finish' } }),
    after: async (world) => {
      await world.tenants.developer.caller.ok('PUT /api/me/pause', '/api/me/pause', {
        sessions: 'start',
      });
    },
  }),

  // The worktrees of the person's Runner (D84): its listing only, matched to their projects only. The
  // listing is the machine's, every tenant of the person lists it: never crossed between
  // their tenants.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/worktrees',
    arrange: async (world) => {
      const worktrees = await worktreesOf(world);
      return {
        own: shownOf(worktrees.developer),
        others: [...shownOf(worktrees.teammate), ...shownOf(worktrees.stranger)],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/worktrees' }),
    acrossTenants: false,
  }),
  ownDoor({
    door: 'POST /api/tenants/:tenantId/worktrees/refresh',
    arrange: async (world) => {
      const worktrees = await worktreesOf(world);
      await connectDeveloper(world);
      return {
        own: [],
        others: [...shownOf(worktrees.teammate), ...shownOf(worktrees.stranger)],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/worktrees/refresh' }),
    acrossTenants: false,
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/worktrees/:id',
    arrange: async (world) => {
      const worktrees = await worktreesOf(world);
      await connectDeveloper(world);
      return {
        own: { id: worktrees.developer.worktree.id },
        stranger: { id: worktrees.stranger.worktree.id },
        teammate: { id: worktrees.teammate.worktree.id },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/worktrees/${id}` }),
    // A worktree's id is 16 hex characters (worktreeIdSchema): a well-formed one nobody listed.
    missing: { id: '0'.repeat(16) },
    acrossTenants: false,
  }),

  // Revoking: the caller's Runner, never the teammate's nor the stranger's. Last, as it ends the
  // member's Runner the worktrees' doors need connected.
  ownDoor({
    door: 'DELETE /api/runners/mine',
    arrange: async (world) => {
      const runners = await runnersOf(world);
      return { own: [], others: [runners.teammate.name, runners.stranger.name] };
    },
    request: () => ({ path: '/api/runners/mine' }),
  }),
]);
