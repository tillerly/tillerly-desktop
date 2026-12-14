import type { TicketDraftBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { describe, expect, test } from 'vitest';
import { invalidatedBy, PROBED_PLAN } from '@/test/invalidation';
import {
  useCreatePlan,
  useDeleteAdrDraft,
  useDeleteDomainTerm,
  useDeletePlan,
  useDeleteTicketDraft,
  useImplementPlan,
  useImplementTicket,
  usePublishPlan,
  useReassignPlan,
  useSaveAdrDraft,
  useSaveDomainTerm,
  useSaveTicketDraft,
  useSendPlanMessage,
  useUpdatePlan,
} from './queries';

// What each write of Plans makes the dashboard read again, through `invalidatedBy`: a turn, a
// publication or an implementation reads the plan, the sessions, the resolvers, the Builder's list
// and the overview again, and so does a plan's title; a delete the same but the deleted plan's own
// read; a ticket draft also Work and the projects (a human action); an ADR or a term only the
// plans; a Reassign everything that moved with the plan.

const TICKET: TicketDraftBody = {
  projectId: 'project-checkout',
  type: 'story',
  title: 'show the refund status',
  impactedService: 'checkout-web',
  storyPoints: 3,
  priority: 'Medium',
  description: 'The refund status, on the order summary.',
  blockedBy: [],
};

const SESSION_READERS = ['actors', 'runs', 'projectTickets', 'plans', 'plan', 'overview'];

describe('the writes of the plans', () => {
  test.each([
    [
      'a plan started',
      () =>
        invalidatedBy(useCreatePlan, {
          title: 'Refunds',
          projectIds: ['project-checkout'],
          epicKey: null,
          createEpic: false,
          brief: 'Show the refund status.',
        }),
    ],
    [
      'a message sent',
      () =>
        invalidatedBy(useSendPlanMessage, {
          id: PROBED_PLAN,
          body: { content: 'Split the badge.', answers: [] },
        }),
    ],
    [
      'a plan published',
      () =>
        invalidatedBy(usePublishPlan, {
          id: PROBED_PLAN,
          body: { withoutDocumentation: false },
        }),
    ],
    ['a plan implemented', () => invalidatedBy(useImplementPlan, PROBED_PLAN)],
    [
      'a ticket implemented',
      () => invalidatedBy(useImplementTicket, { planId: PROBED_PLAN, ticketId: 'ticket-1' }),
    ],
  ])(
    'Given %s, when the API took it, then the plan, its session, the slots, the tickets of the projects and the overview are read again',
    async (_write, run) => {
      expect(await run()).toEqual(SESSION_READERS);
    },
  );

  test('Given a plan deleted, when the API took it, then everything a session touches is read again, but the deleted plan itself', async () => {
    expect(await invalidatedBy(useDeletePlan, PROBED_PLAN)).toEqual(
      SESSION_READERS.filter((probe) => probe !== 'plan'),
    );
  });

  test("Given a plan's title or epic changed, when the API took it, then the plan, the tickets of the projects, the sessions that name it, the slots and the overview are read again", async () => {
    expect(
      await invalidatedBy(useUpdatePlan, {
        id: PROBED_PLAN,
        body: { title: 'Refunds at checkout' },
      }),
    ).toEqual(SESSION_READERS);
  });

  test('Given a plan reassigned, when the API took it, then everything that moved with it is read again: the plans, its Builder tickets, Work, the sessions, the slots and the overview', async () => {
    expect(
      await invalidatedBy(useReassignPlan, {
        id: PROBED_PLAN,
        body: { memberId: 'member-lucia' },
      }),
    ).toEqual([
      'actors',
      'builder',
      'runs',
      'delivery',
      'projectTickets',
      'plans',
      'plan',
      'overview',
    ]);
  });

  test.each([
    [
      'a ticket draft saved',
      () => invalidatedBy(useSaveTicketDraft, { planId: PROBED_PLAN, body: TICKET }),
    ],
    [
      'a ticket draft deleted',
      () => invalidatedBy(useDeleteTicketDraft, { planId: PROBED_PLAN, id: 'ticket-1' }),
    ],
  ])(
    'Given %s, when the API took it, then the plan, the tickets of the projects (its T<N>), Work, the projects and the overview (a human action) are read again',
    async (_write, run) => {
      expect(await run()).toEqual([
        'actors',
        'delivery',
        'projectTickets',
        'plans',
        'plan',
        'overview',
        'workspace',
        'scan',
      ]);
    },
  );

  test.each([
    [
      'an ADR saved',
      () =>
        invalidatedBy(useSaveAdrDraft, {
          planId: PROBED_PLAN,
          body: { title: 'Read the refund', tags: ['refunds', 'checkout'], body: 'Context' },
        }),
    ],
    [
      'an ADR deleted',
      () => invalidatedBy(useDeleteAdrDraft, { planId: PROBED_PLAN, id: 'adr-1' }),
    ],
    [
      'a domain term saved',
      () =>
        invalidatedBy(useSaveDomainTerm, {
          planId: PROBED_PLAN,
          body: { term: 'Refund', definition: 'Money given back.' },
        }),
    ],
    [
      'a domain term deleted',
      () => invalidatedBy(useDeleteDomainTerm, { planId: PROBED_PLAN, id: 'term-1' }),
    ],
  ])('Given %s, when the API took it, then only the plans are read again', async (_write, run) => {
    expect(await run()).toEqual(['plans', 'plan']);
  });
});
