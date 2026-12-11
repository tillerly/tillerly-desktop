import { randomUUID } from 'node:crypto';
import { idDoor, ofEachParty, ownDoor, proveDoors, type Party, type World } from './door-proofs';
import { permissionRequestOf, planOf, runOf } from './rows';

// A member's Permission requests (D154): theirs alone — another organization's request is not found, a
// teammate's is refused and left pending, and no target of anyone else's reaches them. Each party has
// one pending, asked by a running session of theirs.

// A party's pending request: its id, and what it asks, which tells it apart in an answer.
interface PartyRequest {
  id: string;
  target: string;
}

const pendingOf = async ({ app, tenants }: World, party: Party): Promise<PartyRequest> => {
  const prisma = app.db.prisma;
  const person = tenants[party];
  const runId = await runOf(prisma, person, {
    actorType: 'planner',
    status: 'running',
    planId: await planOf(prisma, person),
  });
  const target = `gcloud auth print-${party}-${randomUUID().slice(0, 8)}`;
  return { id: await permissionRequestOf(prisma, person, { runId, target }), target };
};

proveDoors('permission-requests', [
  // The pending requests of the caller's sessions: theirs only, the teammate's and the stranger's
  // never listed.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/permission-requests',
    arrange: async (world) => {
      const requests = await ofEachParty((party) => pendingOf(world, party));
      return {
        own: [requests.developer.id, requests.developer.target],
        others: [
          requests.teammate.id,
          requests.teammate.target,
          requests.stranger.id,
          requests.stranger.target,
        ],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/permission-requests?status=pending' }),
  }),

  // An answer is its member's: the stranger's request is not found, the teammate's refused,
  // each left pending; the caller's own answered.
  idDoor({
    door: 'POST /api/tenants/:tenantId/permission-requests/:id/answer',
    arrange: async (world) => {
      const requests = await ofEachParty((party) => pendingOf(world, party));
      return {
        own: { id: requests.developer.id },
        stranger: { id: requests.stranger.id },
        teammate: { id: requests.teammate.id },
      };
    },
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/permission-requests/${id}/answer`,
      body: { answer: 'once' },
    }),
  }),
]);
