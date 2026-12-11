import { randomUUID } from 'node:crypto';
import { idDoor, ownDoor, ownDoorWithIds, proveDoors, type Party, type World } from './door-proofs';
import { humanActionOf, projectOf, runOf, ticketOf } from './rows';

// Work: a member's tickets and human actions, a ticket read by the organization, the alerts of
// the member's own.

const PARTIES = ['developer', 'teammate', 'stranger'] as const satisfies readonly Party[];

type ByParty<T> = Record<'own' | 'teammate' | 'stranger', T>;

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

// One value for each party, made in turn: the first party's is the caller's own.
const eachParty = async <T>(make: (party: Party) => Promise<T>): Promise<ByParty<T>> => {
  const [own, teammate, stranger] = [
    await make(PARTIES[0]),
    await make(PARTIES[1]),
    await make(PARTIES[2]),
  ];
  return { own, teammate, stranger };
};

interface Held {
  projectId: string;
  id: string;
}

// A ticket of each party's, on a project of their own: in progress, as a resolver claimed it — a
// status its owner may change, delete and resume. Enabled, its project lets a resume start.
const ticketsOf = ({ app, tenants }: World, enabled = false): Promise<ByParty<Held>> =>
  eachParty(async (party) => {
    const prisma = app.db.prisma;
    const projectId = await projectOf(prisma, tenants[party]);
    await prisma.project.update({ where: { id: projectId }, data: { enabled } });
    return { projectId, id: await ticketOf(prisma, tenants[party], projectId) };
  });

// A human action of each party's, on a project of their own: open, or done.
const humanActionsOf = ({ app, tenants }: World, done = false): Promise<ByParty<Held>> =>
  eachParty(async (party) => {
    const prisma = app.db.prisma;
    const projectId = await projectOf(prisma, tenants[party]);
    const id = await humanActionOf(prisma, tenants[party], projectId);
    await prisma.humanAction.update({
      where: { id },
      data: { done, doneAt: done ? new Date() : null },
    });
    return { projectId, id };
  });

// A session of each party's that stopped on a ticket of theirs (D159): the ticket waits for them on
// an enabled project, its human action asks one question. Its id and its question's.
const askedOf = ({ app, tenants }: World) =>
  eachParty(async (party) => {
    const prisma = app.db.prisma;
    const projectId = await projectOf(prisma, tenants[party]);
    await prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
    const ticketId = await ticketOf(prisma, tenants[party], projectId);
    const ticket = await prisma.ticket.update({
      where: { id: ticketId },
      data: { status: 'needs_human' },
      select: { key: true },
    });
    const id = await humanActionOf(prisma, tenants[party], projectId);
    const { questions } = await prisma.humanAction.update({
      where: { id },
      data: {
        ticketKey: ticket.key,
        tried: 'Implemented the export; the totals need a currency',
        questions: {
          create: [
            {
              position: 0,
              question: 'Which currency?',
              recommendation: 'EUR',
              why: 'The examples',
            },
          ],
        },
      },
      select: { questions: { select: { id: true } } },
    });
    return { id, questionId: questions[0]?.id ?? '' };
  });

const idsOf = (held: ByParty<Held>) => ({
  own: { id: held.own.id },
  stranger: { id: held.stranger.id },
  teammate: { id: held.teammate.id },
});

// What each party's alerts would say of them: a queued session waiting for a reason of its own, and a
// connector of its own whose credential expired.
const alertingOf = ({ app, tenants }: World) =>
  eachParty(async (party) => {
    const prisma = app.db.prisma;
    const person = tenants[party];
    const reason = unique('Waiting for a reason');
    const runId = await runOf(prisma, person, {
      actorType: 'triage',
      status: 'queued',
      projectId: await projectOf(prisma, person),
    });
    await prisma.run.update({ where: { id: runId }, data: { blockedReason: reason } });
    const connector = await prisma.connector.create({
      data: {
        tenantId: person.tenantId,
        memberId: person.memberId,
        key: unique('connector'),
        name: unique('Connector'),
        description: 'A connector of the audit',
        kind: 'api',
        authMode: 'credential',
        authScheme: 'bearer',
      },
      select: { id: true, name: true },
    });
    await prisma.credential.create({
      data: {
        tenantId: person.tenantId,
        memberId: person.memberId,
        connectorId: connector.id,
        label: unique('A token'),
        secret: 'not a secret of the audit',
        hint: '…0000',
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    });
    await humanActionOf(prisma, person, await projectOf(prisma, person));
    return { reason, connectorName: connector.name };
  });

proveDoors('work', [
  ownDoor({
    door: 'GET /api/tenants/:tenantId/tickets',
    arrange: async (world) => {
      const tickets = await ticketsOf(world);
      return { own: [tickets.own.id], others: [tickets.teammate.id, tickets.stranger.id] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/tickets' }),
  }),
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/tickets',
    arrange: async (world) => {
      const tickets = await ticketsOf(world);
      return {
        own: [],
        others: [tickets.stranger.id, tickets.stranger.projectId],
        ids: { projectId: tickets.stranger.projectId },
      };
    },
    request: (_world, { projectId }) => ({
      path: `/api/tenants/:tenantId/tickets?projectId=${projectId}`,
    }),
  }),
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/tickets',
    arrange: async (world) => {
      const tickets = await ticketsOf(world);
      return {
        own: [],
        others: [tickets.teammate.id, tickets.teammate.projectId],
        ids: { projectId: tickets.teammate.projectId },
      };
    },
    request: (_world, { projectId }) => ({
      path: `/api/tenants/:tenantId/tickets?projectId=${projectId}`,
    }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/tickets/:id',
    arrange: async (world) => {
      const tickets = await ticketsOf(world);
      return { own: { id: tickets.own.id }, stranger: { id: tickets.stranger.id } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/tickets/${id}` }),
  }),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/tickets/:id',
    arrange: async (world) => idsOf(await ticketsOf(world)),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/tickets/${id}`,
      body: { status: 'needs_human', notes: 'Waiting for the human', slot: 2 },
    }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/tickets/:id',
    arrange: async (world) => idsOf(await ticketsOf(world)),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/tickets/${id}` }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/human-actions',
    arrange: async (world) => {
      const actions = await humanActionsOf(world);
      return { own: [actions.own.id], others: [actions.teammate.id, actions.stranger.id] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/human-actions' }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/human-actions',
    arrange: async (world) => {
      const actions = await humanActionsOf(world, true);
      return { own: [actions.own.id], others: [actions.teammate.id, actions.stranger.id] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/human-actions?done=true' }),
  }),
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/human-actions',
    arrange: async (world) => {
      const actions = await humanActionsOf(world);
      return {
        own: [],
        others: [actions.stranger.id, actions.stranger.projectId],
        ids: { projectId: actions.stranger.projectId },
      };
    },
    request: (_world, { projectId }) => ({
      path: `/api/tenants/:tenantId/human-actions?projectId=${projectId}`,
    }),
  }),
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/human-actions',
    arrange: async (world) => {
      const actions = await humanActionsOf(world);
      return {
        own: [],
        others: [actions.teammate.id, actions.teammate.projectId],
        ids: { projectId: actions.teammate.projectId },
      };
    },
    request: (_world, { projectId }) => ({
      path: `/api/tenants/:tenantId/human-actions?projectId=${projectId}`,
    }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/human-actions/:id/done',
    arrange: async (world) => idsOf(await humanActionsOf(world)),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/human-actions/${id}/done` }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/human-actions/:id/reopen',
    arrange: async (world) => idsOf(await humanActionsOf(world, true)),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/human-actions/${id}/reopen` }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/alerts',
    arrange: async (world) => {
      const alerting = await alertingOf(world);
      const { tenantId, memberId } = world.tenants.developer;
      // The caller's own open items, counted as the alert must count them: theirs only.
      const open = await world.app.db.prisma.humanAction.count({
        where: { tenantId, memberId, done: false },
      });
      return {
        own: [
          `"message":"${alerting.own.reason}"`,
          `"title":"${alerting.own.connectorName} credential expired"`,
          `"title":"${open} items need you"`,
        ],
        others: [
          alerting.teammate.reason,
          alerting.teammate.connectorName,
          alerting.stranger.reason,
          alerting.stranger.connectorName,
        ],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/alerts' }),
  }),
  // The answers to a stopped session's questions resume its ticket (D159): before the resume's case,
  // since the session it queues is dispatched behind the test's back.
  idDoor({
    door: 'POST /api/tenants/:tenantId/human-actions/:id/answers',
    arrange: async (world) => {
      const asked = await askedOf(world);
      return {
        own: { id: asked.own.id, questionId: asked.own.questionId },
        stranger: { id: asked.stranger.id, questionId: asked.stranger.questionId },
        teammate: { id: asked.teammate.id, questionId: asked.teammate.questionId },
      };
    },
    request: ({ id, questionId }) => ({
      path: `/api/tenants/:tenantId/human-actions/${id}/answers`,
      body: { answers: [{ questionId, answer: 'EUR' }] },
    }),
  }),
  // Last: the session a resume queues is dispatched behind the test's back, and would change rows
  // under the next case's snapshots.
  idDoor({
    door: 'POST /api/tenants/:tenantId/tickets/:id/resume',
    arrange: async (world) => idsOf(await ticketsOf(world, true)),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/tickets/${id}/resume` }),
  }),
]);
