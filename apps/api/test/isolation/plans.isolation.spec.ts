import type { DoorBodyOf } from './door-bodies';
import {
  idDoor,
  ofEachParty,
  type Party,
  ownDoor,
  proveDoors,
  type DoorRequest,
  type Ids,
  type World,
} from './door-proofs';
import type { DoorName } from './doors';
import { enabledProjectOf, planRowsOf, type PlanRows, type PlanShape } from './rows';

// Plans (D50, D51): read by the organization, changed by their owner only — the plan, its
// conversation, its drafts, its publishing and its implementation —, reassigned by its owner, an
// admin of a team they are in or an organization admin (D59).
//
// A route nested under a plan (/api/tenants/:tenantId/plans/:id/tickets/:ticketId) is tried twice: once with every id
// the other's, and once under the caller's own plan with only the draft's id the other's — which must
// answer as a draft of the plan that does not exist. A body naming a row (a repository, a blocking
// ticket, an answered question, the member a plan moves to) is tried the same way, under the caller's
// own plan.

type PartiesRows = Record<Party, PlanRows>;

// A plan of each party's.
const plansOf = ({ app, tenants }: World, shape: PlanShape = {}): Promise<PartiesRows> =>
  ofEachParty((party) => planRowsOf(app.db.prisma, tenants[party], shape));

// The parties' ids, one name each, picked from their plans.
const partiesIds = <IdName extends string>(
  rows: PartiesRows,
  pick: (plan: PlanRows) => Ids<IdName>,
) => ({
  own: pick(rows.developer),
  stranger: pick(rows.stranger),
  teammate: pick(rows.teammate),
});

const ticketBody = (
  projectId: string,
  blockedBy: string[] = [],
): DoorBodyOf<'POST /api/tenants/:tenantId/plans/:id/tickets'> => ({
  projectId,
  type: 'task',
  title: 'A ticket of the audit',
  impactedService: 'api',
  storyPoints: 3,
  priority: 'Medium',
  description: 'What it changes',
  blockedBy,
});

const ADR_BODY: DoorBodyOf<'POST /api/tenants/:tenantId/plans/:id/adrs'> = {
  title: 'An ADR of the audit',
  tags: ['audit', 'isolation'],
  body: 'Decided',
};

const TERM_BODY: DoorBodyOf<'POST /api/tenants/:tenantId/plans/:id/domain-terms'> = {
  term: 'Isolation',
  definition: 'What one organization cannot reach',
};

// A nested route with every id the other's — the plan's and its draft's —, and the stranger's plan
// with the caller's own draft: the plan is not found.
const nestedDoor = <Name extends DoorName>(
  door: Name,
  child: (plan: PlanRows) => string,
  request: (ids: Ids<'id' | 'childId'>) => DoorRequest<Name>,
  shape: PlanShape = {},
) =>
  idDoor({
    door,
    arrange: async (world) => {
      const rows = await plansOf(world, shape);
      const ids = partiesIds(rows, (plan) => ({ id: plan.planId, childId: child(plan) }));
      return { ...ids, crossed: [{ id: rows.stranger.planId, childId: child(rows.developer) }] };
    },
    request,
  });

// A route under the caller's own plan, with one id of another's — a draft of their plan, a
// repository, a blocking ticket, a question, a member —: it answers as for one that does not exist,
// a teammate's included.
const underOwnPlan = <Name extends DoorName>(
  door: Name,
  child: (plan: PlanRows) => string,
  request: (own: PlanRows, childId: string) => DoorRequest<Name>,
  shape: PlanShape = {},
) => {
  let own: PlanRows | undefined;
  return idDoor({
    door,
    arrange: async (world) => {
      const rows = await plansOf(world, shape);
      own = rows.developer;
      const ids = partiesIds(rows, (plan) => ({ childId: child(plan) }));
      return { ...ids, crossed: [ids.teammate] };
    },
    request: ({ childId }) => {
      if (own === undefined) {
        throw new Error(`${door}: arrange first`);
      }
      return request(own, childId);
    },
  });
};

proveDoors('plans', [
  // The plans of the organization: the caller's and their teammate's, none of the stranger's.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/plans',
    arrange: async (world) => {
      const rows = await plansOf(world);
      return {
        own: [rows.developer.planId, rows.teammate.planId],
        others: [rows.stranger.planId, rows.stranger.ticketId, rows.stranger.projectId],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/plans' }),
  }),

  // A new plan names the caller's repositories only.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans',
    arrange: async (world) => {
      const ids = partiesIds(await plansOf(world), (plan) => ({ projectId: plan.projectId }));
      return { ...ids, crossed: [ids.teammate] };
    },
    request: ({ projectId }) => ({
      path: '/api/tenants/:tenantId/plans',
      body: { title: 'A plan of the audit', projectIds: [projectId], brief: 'Build it' },
    }),
  }),
  // ... and publishes on one of them.
  underOwnPlan(
    'POST /api/tenants/:tenantId/plans',
    (plan) => plan.projectId,
    (own, documentationProjectId) => ({
      path: '/api/tenants/:tenantId/plans',
      body: {
        title: 'A plan of the audit',
        projectIds: [own.projectId],
        brief: 'Build it',
        documentationProjectId,
      },
    }),
  ),

  // The epics of the caller's repositories: none on a repository with no Tickets connector.
  idDoor({
    door: 'GET /api/tenants/:tenantId/plans/epics',
    arrange: async (world) => {
      const ids = partiesIds(await plansOf(world), (plan) => ({ projectId: plan.projectId }));
      return { ...ids, crossed: [ids.teammate] };
    },
    request: ({ projectId }) => ({
      path: `/api/tenants/:tenantId/plans/epics?projectIds=${projectId}`,
    }),
  }),

  // A plan of the organization is read by any of its members: the teammate's is no refusal.
  idDoor({
    door: 'GET /api/tenants/:tenantId/plans/:id',
    arrange: async (world) => {
      const rows = await plansOf(world);
      return { own: { id: rows.developer.planId }, stranger: { id: rows.stranger.planId } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}` }),
  }),

  idDoor({
    door: 'PATCH /api/tenants/:tenantId/plans/:id',
    arrange: async (world) => partiesIds(await plansOf(world), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/plans/${id}`,
      body: { title: 'A plan renamed' },
    }),
  }),
  // A repository added to the caller's plan is one of their projects.
  underOwnPlan(
    'PATCH /api/tenants/:tenantId/plans/:id',
    (plan) => plan.spareProjectId,
    (own, projectId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}`,
      body: { addProjectIds: [projectId] },
    }),
  ),
  // The repository it publishes on is one of its own.
  underOwnPlan(
    'PATCH /api/tenants/:tenantId/plans/:id',
    (plan) => plan.projectId,
    (own, documentationProjectId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}`,
      body: { documentationProjectId },
    }),
  ),

  idDoor({
    door: 'DELETE /api/tenants/:tenantId/plans/:id',
    arrange: async (world) => partiesIds(await plansOf(world), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}` }),
  }),

  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/messages',
    arrange: async (world) => partiesIds(await plansOf(world), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/messages`,
      body: { content: 'Go on' },
    }),
  }),
  // An answer to a question of another's plan is no answer to one of the caller's.
  underOwnPlan(
    'POST /api/tenants/:tenantId/plans/:id/messages',
    (plan) => plan.questionId,
    (own, questionId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/messages`,
      body: { answers: [{ questionId, answer: 'That one' }] },
    }),
  ),

  // Ticket drafts.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/tickets',
    arrange: async (world) =>
      partiesIds(await plansOf(world), (plan) => ({ id: plan.planId, projectId: plan.projectId })),
    request: ({ id, projectId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/tickets`,
      body: ticketBody(projectId),
    }),
  }),
  underOwnPlan(
    'POST /api/tenants/:tenantId/plans/:id/tickets',
    (plan) => plan.projectId,
    (own, projectId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/tickets`,
      body: ticketBody(projectId),
    }),
  ),
  underOwnPlan(
    'POST /api/tenants/:tenantId/plans/:id/tickets',
    (plan) => plan.ticketId,
    (own, blockerId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/tickets`,
      body: ticketBody(own.projectId, [blockerId]),
    }),
  ),

  idDoor({
    door: 'PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
    arrange: async (world) => {
      const rows = await plansOf(world);
      const ids = partiesIds(rows, (plan) => ({
        id: plan.planId,
        ticketId: plan.ticketId,
        projectId: plan.projectId,
      }));
      return {
        ...ids,
        crossed: [{ ...ids.stranger, ticketId: rows.developer.ticketId }],
      };
    },
    request: ({ id, ticketId, projectId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/tickets/${ticketId}`,
      body: ticketBody(projectId),
    }),
  }),
  underOwnPlan(
    'PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
    (plan) => plan.ticketId,
    (own, ticketId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/tickets/${ticketId}`,
      body: ticketBody(own.projectId),
    }),
  ),
  underOwnPlan(
    'PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
    (plan) => plan.projectId,
    (own, projectId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/tickets/${own.ticketId}`,
      body: ticketBody(projectId),
    }),
  ),

  nestedDoor(
    'DELETE /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
    (plan) => plan.ticketId,
    ({ id, childId }) => ({ path: `/api/tenants/:tenantId/plans/${id}/tickets/${childId}` }),
  ),
  underOwnPlan(
    'DELETE /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
    (plan) => plan.ticketId,
    (own, ticketId) => ({ path: `/api/tenants/:tenantId/plans/${own.planId}/tickets/${ticketId}` }),
  ),

  // A published ticket of the caller's plan, started again now.
  nestedDoor(
    'POST /api/tenants/:tenantId/plans/:id/tickets/:ticketId/implement',
    (plan) => plan.ticketId,
    ({ id, childId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/tickets/${childId}/implement`,
    }),
    { published: true },
  ),
  underOwnPlan(
    'POST /api/tenants/:tenantId/plans/:id/tickets/:ticketId/implement',
    (plan) => plan.ticketId,
    (own, ticketId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/tickets/${ticketId}/implement`,
    }),
    { published: true },
  ),

  // ADRs.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/adrs',
    arrange: async (world) => partiesIds(await plansOf(world), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}/adrs`, body: ADR_BODY }),
  }),
  nestedDoor(
    'PATCH /api/tenants/:tenantId/plans/:id/adrs/:adrId',
    (plan) => plan.adrId,
    ({ id, childId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/adrs/${childId}`,
      body: ADR_BODY,
    }),
  ),
  underOwnPlan(
    'PATCH /api/tenants/:tenantId/plans/:id/adrs/:adrId',
    (plan) => plan.adrId,
    (own, adrId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/adrs/${adrId}`,
      body: ADR_BODY,
    }),
  ),
  nestedDoor(
    'DELETE /api/tenants/:tenantId/plans/:id/adrs/:adrId',
    (plan) => plan.adrId,
    ({ id, childId }) => ({ path: `/api/tenants/:tenantId/plans/${id}/adrs/${childId}` }),
  ),
  underOwnPlan(
    'DELETE /api/tenants/:tenantId/plans/:id/adrs/:adrId',
    (plan) => plan.adrId,
    (own, adrId) => ({ path: `/api/tenants/:tenantId/plans/${own.planId}/adrs/${adrId}` }),
  ),

  // Domain terms.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/domain-terms',
    arrange: async (world) => partiesIds(await plansOf(world), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/domain-terms`,
      body: TERM_BODY,
    }),
  }),
  nestedDoor(
    'PATCH /api/tenants/:tenantId/plans/:id/domain-terms/:termId',
    (plan) => plan.termId,
    ({ id, childId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/domain-terms/${childId}`,
      body: TERM_BODY,
    }),
  ),
  underOwnPlan(
    'PATCH /api/tenants/:tenantId/plans/:id/domain-terms/:termId',
    (plan) => plan.termId,
    (own, termId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/domain-terms/${termId}`,
      body: TERM_BODY,
    }),
  ),
  nestedDoor(
    'DELETE /api/tenants/:tenantId/plans/:id/domain-terms/:termId',
    (plan) => plan.termId,
    ({ id, childId }) => ({ path: `/api/tenants/:tenantId/plans/${id}/domain-terms/${childId}` }),
  ),
  underOwnPlan(
    'DELETE /api/tenants/:tenantId/plans/:id/domain-terms/:termId',
    (plan) => plan.termId,
    (own, termId) => ({
      path: `/api/tenants/:tenantId/plans/${own.planId}/domain-terms/${termId}`,
    }),
  ),

  // Publishing a plan of tickets only, which needs no Documentation.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/publish',
    arrange: async (world) =>
      partiesIds(await plansOf(world, { documentation: false }), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}/publish` }),
  }),

  // Implementing a published plan.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/implement',
    arrange: async (world) =>
      partiesIds(await plansOf(world, { published: true }), (plan) => ({ id: plan.planId })),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}/implement` }),
  }),

  // Reassign's dialog: the caller is an organization admin, who may reassign any plan of theirs.
  idDoor({
    door: 'GET /api/tenants/:tenantId/plans/:id/assignees',
    arrange: async (world) => {
      const rows = await plansOf(world);
      return { own: { id: rows.developer.planId }, stranger: { id: rows.stranger.planId } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}/assignees` }),
  }),
  // A member of the team, not its admin, opens it on their own plan only.
  idDoor({
    door: 'GET /api/tenants/:tenantId/plans/:id/assignees',
    caller: 'teammate',
    arrange: async (world) => {
      const rows = await plansOf(world);
      return {
        own: { id: rows.teammate.planId },
        stranger: { id: rows.stranger.planId },
        teammate: { id: rows.developer.planId },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/plans/${id}/assignees` }),
  }),

  // Reassign: the caller's plan to their teammate, who has a project of its repository; the
  // stranger's plan, to anyone, is not found.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/reassign',
    arrange: async (world) => {
      const { app, tenants } = world;
      const rows = await plansOf(world);
      await enabledProjectOf(app.db.prisma, tenants.teammate, rows.developer.codeHostRepo);
      return {
        own: { id: rows.developer.planId, memberId: tenants.teammate.memberId },
        stranger: { id: rows.stranger.planId, memberId: tenants.stranger.memberId },
        crossed: [
          { id: rows.stranger.planId, memberId: tenants.teammate.memberId },
          { id: rows.stranger.planId, memberId: tenants.developer.memberId },
        ],
      };
    },
    request: ({ id, memberId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/reassign`,
      body: { memberId },
    }),
  }),
  // The caller's own plan, to the stranger: refused as to a member who does not exist.
  (() => {
    let ownPlan = '';
    return idDoor({
      door: 'POST /api/tenants/:tenantId/plans/:id/reassign',
      arrange: async (world) => {
        const { app, tenants } = world;
        const rows = await plansOf(world);
        ownPlan = rows.developer.planId;
        await enabledProjectOf(app.db.prisma, tenants.teammate, rows.developer.codeHostRepo);
        return {
          own: { memberId: tenants.teammate.memberId },
          stranger: { memberId: tenants.stranger.memberId },
        };
      },
      request: ({ memberId }) => ({
        path: `/api/tenants/:tenantId/plans/${ownPlan}/reassign`,
        body: { memberId },
      }),
    });
  })(),
  // A member of the team, not its admin, reassigns their own plan only: never their teammate's
  // to themselves.
  idDoor({
    door: 'POST /api/tenants/:tenantId/plans/:id/reassign',
    caller: 'teammate',
    arrange: async (world) => {
      const { app, tenants } = world;
      const rows = await plansOf(world);
      await enabledProjectOf(app.db.prisma, tenants.developer, rows.teammate.codeHostRepo);
      return {
        own: { id: rows.teammate.planId, memberId: tenants.developer.memberId },
        stranger: { id: rows.stranger.planId, memberId: tenants.teammate.memberId },
        teammate: { id: rows.developer.planId, memberId: tenants.teammate.memberId },
      };
    },
    request: ({ id, memberId }) => ({
      path: `/api/tenants/:tenantId/plans/${id}/reassign`,
      body: { memberId },
    }),
  }),
]);
