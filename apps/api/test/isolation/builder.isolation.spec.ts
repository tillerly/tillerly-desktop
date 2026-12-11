import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import {
  fieldsSchema,
  issueSchema,
  myselfSchema,
  searchPageSchema,
} from '../../src/providers/atlassian/tracker/jira.validators';
import { idDoor, ownDoor, ownDoorWithIds, proveDoors, type Party, type World } from './door-proofs';
import { builderTicketOf, planOf, projectOf } from './rows';
import type { Person } from './tenants';

// The Builder: read by the organization, started, QA'd and cancelled by its owner (D64). A key is
// the organization's (D61): another organization's Builder ticket, Delivery ticket or plan of the
// same key is not the caller's.

const JIRA_SITE = 'https://acme.atlassian.net';

const keyOf = (): string => `ACME-${randomUUID().slice(0, 8).toUpperCase()}`;

// A Builder ticket of each party's, on a project of their own.
const builderTicketsOf = async ({ app, tenants }: World): Promise<Record<Party, string>> => {
  const prisma = app.db.prisma;
  const of = async (party: Party) =>
    builderTicketOf(prisma, tenants[party], await projectOf(prisma, tenants[party]));
  return {
    developer: await of('developer'),
    teammate: await of('teammate'),
    stranger: await of('stranger'),
  };
};

// A Builder ticket of the person's with the given key, on a project of theirs.
const builderTicketWithKey = async (
  { app }: World,
  person: Person,
  projectId: string,
  key: string,
): Promise<string> => {
  const { id } = await app.db.prisma.builderTicket.create({
    data: {
      tenantId: person.tenantId,
      ownerId: person.memberId,
      projectId,
      key,
      summary: `The ${key} of ${person.email}`,
    },
    select: { id: true },
  });
  return id;
};

// A Delivery ticket of the key, claimed by a resolver of the person's on their project.
const deliveryTicketOf = async (
  { app }: World,
  person: Person,
  projectId: string,
  key: string,
): Promise<string> => {
  const { id } = await app.db.prisma.ticket.create({
    data: {
      tenantId: person.tenantId,
      ownerId: person.memberId,
      projectId,
      key,
      slot: 1,
      status: 'in_progress',
    },
    select: { id: true },
  });
  return id;
};

// A plan of the person's holding a ticket of the key, published.
const plannedTicketOf = async (
  { app }: World,
  person: Person,
  projectId: string,
  key: string,
): Promise<string> => {
  const planId = await planOf(app.db.prisma, person);
  await app.db.prisma.planTicket.create({
    data: {
      planId,
      projectId,
      position: 1,
      type: 'story',
      title: `The plan's ${key}`,
      impactedService: 'payments',
      storyPoints: 1,
      description: 'A ticket of a plan',
      ticketKey: key,
    },
  });
  return planId;
};

// A Builder ticket of the member's, and of the same key in the stranger's organization: their
// Builder ticket, the Delivery ticket their resolver claimed and an event of its timeline (D61) —
// what a read of the member's ticket by its key must not find.
const sameKeyAcross = async (world: World): Promise<{ own: string; others: string[] }> => {
  const prisma = world.app.db.prisma;
  const { developer, stranger } = world.tenants;
  const key = keyOf();
  const strangerProject = await projectOf(prisma, stranger);
  const strangerTicket = await deliveryTicketOf(world, stranger, strangerProject, key);
  // Its payload names the stranger's ticket and project: a timeline that read it would show them.
  await prisma.domainEvent.create({
    data: {
      tenantId: stranger.tenantId,
      name: 'TicketStatusChanged',
      subjectKey: key,
      payload: { ticketId: strangerTicket, projectId: strangerProject, status: 'in_progress' },
      handledAt: new Date(),
    },
  });
  return {
    own: await builderTicketWithKey(world, developer, await projectOf(prisma, developer), key),
    others: [
      strangerProject,
      strangerTicket,
      await builderTicketWithKey(world, stranger, strangerProject, key),
    ],
  };
};

// The member's Jira site and their credential on it (D31), and an enabled project of theirs
// whose Tickets are the ACME project of that site.
const developerOnJira = async (world: World): Promise<string> => {
  const { app, tenants } = world;
  const { developer } = tenants;
  const prisma = app.db.prisma;
  const jira = await prisma.connector.update({
    where: { memberId_key: { memberId: developer.memberId, key: 'jira' } },
    data: { url: JIRA_SITE },
    select: { id: true },
  });
  await developer.caller.ok(
    'PUT /api/tenants/:tenantId/connectors/:id/credential',
    `/api/tenants/:tenantId/connectors/${jira.id}/credential`,
    {
      label: 'Audit',
      username: 'developer@acme.example',
      token: 'a-jira-token',
    },
  );
  const projectId = await projectOf(prisma, developer);
  await prisma.project.update({ where: { id: projectId }, data: { enabled: true } });
  await prisma.projectConnector.create({
    data: { projectId, role: 'tickets', connectorId: jira.id, projectKey: 'ACME', label: null },
  });
  app.vendors.answer(/acme\.atlassian\.net\/rest\/api\/3\/field/, fieldsSchema, []);
  app.vendors.answer(/acme\.atlassian\.net\/rest\/api\/3\/myself/, myselfSchema, {
    accountId: 'developer-account',
    displayName: 'Developer',
  });
  return projectId;
};

// A Jira issue of the ACME project, as Jira answers it.
const issueOf = (key: string): z.input<typeof issueSchema> => ({
  key,
  fields: {
    summary: `The ticket ${key}`,
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    issuetype: { name: 'Story' },
    priority: { name: 'Medium' },
    labels: [],
    components: [],
    project: { key: 'ACME' },
    updated: '2026-11-01T10:00:00.000+0000',
  },
});

proveDoors('builder', [
  ownDoor({
    door: 'GET /api/tenants/:tenantId/builder-tickets',
    arrange: async (world) => {
      const tickets = await builderTicketsOf(world);
      return { own: [tickets.developer, tickets.teammate], others: [tickets.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/builder-tickets' }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/builder-tickets',
    arrange: async (world) => {
      const tickets = await builderTicketsOf(world);
      return { own: [tickets.developer, tickets.teammate], others: [tickets.stranger] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/builder-tickets?status=active' }),
  }),
  // A key both organizations have: the member's Builder ticket with its own Delivery ticket only.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/builder-tickets',
    arrange: async (world) => {
      const { own, others } = await sameKeyAcross(world);
      return { own: [own], others };
    },
    request: () => ({ path: '/api/tenants/:tenantId/builder-tickets' }),
  }),
  // The member's Builder ticket, read with its Delivery ticket and its timeline by its key: none
  // of the stranger's of the same key.
  ownDoorWithIds({
    door: 'GET /api/tenants/:tenantId/builder-tickets/:id',
    arrange: async (world) => {
      const { own, others } = await sameKeyAcross(world);
      return { own: [own], others, ids: { id: own } };
    },
    request: (_world, { id }) => ({ path: `/api/tenants/:tenantId/builder-tickets/${id}` }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/builder-tickets/:id',
    arrange: async (world) => {
      const tickets = await builderTicketsOf(world);
      return { own: { id: tickets.developer }, stranger: { id: tickets.stranger } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/builder-tickets/${id}` }),
  }),
  // A teammate reads the member's Builder ticket: the organization's (D64).
  idDoor({
    door: 'GET /api/tenants/:tenantId/builder-tickets/:id',
    caller: 'teammate',
    arrange: async (world) => {
      const tickets = await builderTicketsOf(world);
      return { own: { id: tickets.developer }, stranger: { id: tickets.stranger } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/builder-tickets/${id}` }),
  }),
  // Start, the project in its body: the member's starts, the teammate's and the stranger's are not
  // theirs (UnknownRepository). The stranger's Builder ticket, Delivery ticket and plan of the same
  // key are another organization's, and refuse nothing.
  (() => {
    let key = '';
    return idDoor({
      door: 'POST /api/tenants/:tenantId/builder-tickets',
      arrange: async (world) => {
        key = keyOf();
        const own = await developerOnJira(world);
        const prisma = world.app.db.prisma;
        const { teammate, stranger } = world.tenants;
        const teammateProject = await projectOf(prisma, teammate);
        const strangerProject = await projectOf(prisma, stranger);
        await prisma.project.updateMany({
          where: { id: { in: [teammateProject, strangerProject] } },
          data: { enabled: true },
        });
        await builderTicketWithKey(world, stranger, strangerProject, key);
        await deliveryTicketOf(world, stranger, strangerProject, key);
        await plannedTicketOf(world, stranger, strangerProject, key);
        world.app.vendors.answer(
          new RegExp(`/rest/api/3/issue/${key}\\?`),
          issueSchema,
          issueOf(key),
        );
        return {
          own: { projectId: own },
          stranger: { projectId: strangerProject },
          teammate: { projectId: teammateProject },
        };
      },
      request: ({ projectId }) => ({
        path: '/api/tenants/:tenantId/builder-tickets',
        body: { key, projectId, withPlan: true },
      }),
    });
  })(),
  idDoor({
    door: 'POST /api/tenants/:tenantId/builder-tickets/:id/qa-done',
    arrange: async (world) => {
      const tickets = await builderTicketsOf(world);
      // Each ready for QA: its build green on a commit, its QA waiting for its owner.
      for (const builderTicketId of Object.values(tickets)) {
        await world.app.db.prisma.builderTicketStep.createMany({
          data: [
            { builderTicketId, step: 'ci', state: 'done', detail: { commit: 'a1b2c3d' } },
            { builderTicketId, step: 'qa', state: 'needs_you' },
          ],
        });
      }
      return {
        own: { id: tickets.developer },
        stranger: { id: tickets.stranger },
        teammate: { id: tickets.teammate },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/builder-tickets/${id}/qa-done` }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/builder-tickets/:id',
    arrange: async (world) => {
      const tickets = await builderTicketsOf(world);
      return {
        own: { id: tickets.developer },
        stranger: { id: tickets.stranger },
        teammate: { id: tickets.teammate },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/builder-tickets/${id}` }),
  }),
  // The tickets of the member's projects, each with its Builder ticket, its resolver's ticket and
  // its plan: of the member's organization only, never the stranger's of the same key.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/project-tickets',
    arrange: async (world) => {
      const key = keyOf();
      const own = await developerOnJira(world);
      const { stranger, teammate } = world.tenants;
      const strangerProject = await projectOf(world.app.db.prisma, stranger);
      const teammateProject = await projectOf(world.app.db.prisma, teammate);
      const others = [
        strangerProject,
        teammateProject,
        await builderTicketWithKey(world, stranger, strangerProject, key),
        await deliveryTicketOf(world, stranger, strangerProject, key),
        await plannedTicketOf(world, stranger, strangerProject, key),
      ];
      world.app.vendors.answer(
        /acme\.atlassian\.net\/rest\/api\/3\/search\/jql/,
        searchPageSchema,
        {
          issues: [issueOf(key)],
          isLast: true,
        },
      );
      return { own: [key, own], others };
    },
    request: () => ({ path: '/api/tenants/:tenantId/project-tickets?includeDone=true' }),
  }),
]);
