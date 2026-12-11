import { idDoor, ownDoor, ownDoorWithIds, proveDoors, type World } from './door-proofs';
import { projectOf, runOf, ticketOf } from './rows';

// Sessions and triages (runs): read by the organization, cancelled and removed by their owner (D70).

// A session of each party's, on a project of their own.
const sessionsOf = async (
  { app, tenants }: World,
  status: 'succeeded' | 'queued' = 'succeeded',
  actorType: 'resolver' | 'triage' = 'resolver',
) => {
  const prisma = app.db.prisma;
  const of = async (party: keyof World['tenants']) =>
    runOf(prisma, tenants[party], {
      actorType,
      status,
      projectId: await projectOf(prisma, tenants[party]),
    });
  return {
    own: await of('developer'),
    stranger: await of('stranger'),
    teammate: await of('teammate'),
  };
};

proveDoors('runs', [
  ownDoor({
    door: 'GET /api/tenants/:tenantId/runs',
    arrange: async (world) => {
      const runs = await sessionsOf(world);
      return { own: [runs.own, runs.teammate], others: [runs.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/runs' }),
  }),
  // Mine: the viewer's own sessions, not a teammate's — an organization's, so not tried in a
  // person's own tenant, whose owner is alone.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/runs',
    arrange: async (world) => {
      const runs = await sessionsOf(world);
      return { own: [runs.own], others: [runs.teammate, runs.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/runs?mine=true' }),
    acrossTenants: false,
  }),
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/runs',
    arrange: async (world) => {
      const project = await projectOf(world.app.db.prisma, world.tenants.stranger);
      const run = await runOf(world.app.db.prisma, world.tenants.stranger, {
        actorType: 'resolver',
        projectId: project,
      });
      return { own: [], others: [run], ids: { projectId: project } };
    },
    request: (_world, { projectId }) => ({
      path: `/api/tenants/:tenantId/runs?projectId=${projectId}`,
    }),
  }),
  // A ticket's sessions: the organization's on its key — claimed, or followed up —, not one on
  // another ticket, never another organization's on a ticket of the same key.
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/runs',
    arrange: async (world) => {
      const prisma = world.app.db.prisma;
      const runs = await sessionsOf(world);
      const projectId = await projectOf(prisma, world.tenants.developer);
      const ticketId = await ticketOf(prisma, world.tenants.developer, projectId);
      const { key } = await prisma.ticket.findUniqueOrThrow({
        where: { id: ticketId },
        select: { key: true },
      });
      await prisma.runTicket.create({ data: { runId: runs.own, ticketId } });
      await prisma.run.update({
        where: { id: runs.teammate },
        data: { followUpTicketId: ticketId },
      });
      const strangerProject = await projectOf(prisma, world.tenants.stranger);
      const strangerTicket = await prisma.ticket.create({
        data: {
          tenantId: world.tenants.stranger.tenantId,
          ownerId: world.tenants.stranger.memberId,
          projectId: strangerProject,
          key,
          slot: 1,
          status: 'in_progress',
        },
        select: { id: true },
      });
      await prisma.runTicket.create({
        data: { runId: runs.stranger, ticketId: strangerTicket.id },
      });
      // A session of the organization on no ticket of that key: the filter leaves it out.
      const unrelated = await runOf(prisma, world.tenants.developer, {
        actorType: 'resolver',
        projectId,
      });
      return {
        own: [runs.own, runs.teammate],
        others: [runs.stranger, unrelated],
        ids: { ticketKey: key },
      };
    },
    request: (_world, { ticketKey }) => ({
      path: `/api/tenants/:tenantId/runs?ticketKey=${encodeURIComponent(ticketKey)}`,
    }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/runs/costs',
    arrange: async (world) => ({ own: [], others: [(await sessionsOf(world)).stranger] }),
    request: () => ({ path: '/api/tenants/:tenantId/runs/costs' }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/runs/:id',
    arrange: async (world) => {
      const runs = await sessionsOf(world);
      return { own: { id: runs.own }, stranger: { id: runs.stranger } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/runs/${id}` }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/runs/:id/logs',
    arrange: async (world) => {
      const runs = await sessionsOf(world);
      // A line in each log, so that a log answered to another organization would show.
      for (const runId of [runs.own, runs.stranger]) {
        await world.app.db.prisma.runLog.create({
          data: { runId, seq: 1, kind: 'text', message: `A line of ${runId}` },
        });
      }
      return { own: { id: runs.own }, stranger: { id: runs.stranger } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/runs/${id}/logs` }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/runs/:id/cancel',
    arrange: async (world) => {
      const runs = await sessionsOf(world, 'queued');
      return {
        own: { id: runs.own },
        stranger: { id: runs.stranger },
        teammate: { id: runs.teammate },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/runs/${id}/cancel` }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/triages',
    arrange: async (world) => {
      const triages = await sessionsOf(world, 'succeeded', 'triage');
      return { own: [triages.own, triages.teammate], others: [triages.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/triages' }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/triages/:id',
    arrange: async (world) => {
      const triages = await sessionsOf(world, 'succeeded', 'triage');
      return {
        own: { id: triages.own },
        stranger: { id: triages.stranger },
        teammate: { id: triages.teammate },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/triages/${id}` }),
  }),
]);
