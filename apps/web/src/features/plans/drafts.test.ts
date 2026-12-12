import { describe, expect, test } from 'vitest';
import {
  adrEditable,
  blockersOf,
  draftsEditable,
  lastPositionOf,
  otherTicketsOf,
  publishedNoteOf,
  showsNoTicketYet,
  termActionsShown,
  termEditable,
  termBadgeOf,
  ticketDeletable,
  ticketFactsOf,
  ticketsAddable,
} from './drafts';
import { planAdr, planDetail, planTerm, planTicket } from '@/mocks/fixtures/plans';

// What each draft offers and says, without a DOM: a ticket's blockers and the drafts it can wait
// for, the last T<N>, its facts line and its plural; Delete, Edit and the term's badge, none while
// publishing; no Add a ticket on the plan of an imported ticket; the published note, and none of a
// resolver once its Builder ticket was cancelled; nothing editable on a colleague's plan.

const t1 = planTicket({ id: 'ticket-1', position: 1 });
const t2 = planTicket({ id: 'ticket-2', position: 2, ticketKey: 'PAYX-1502' });
const t3 = planTicket({
  id: 'ticket-3',
  position: 3,
  storyPoints: 1,
  priority: 'High',
  blockedBy: ['ticket-2', 'ticket-gone', 'ticket-1'],
});
const plan = planDetail({ ticketDrafts: [t1, t2, t3] });

describe('the blocking chain of a ticket', () => {
  test('Given a ticket naming a draft that is gone, when its blockers are read, then the others come in the order it names them', () => {
    expect(blockersOf(plan, t3).map((ticket) => ticket.id)).toEqual(['ticket-2', 'ticket-1']);
  });

  test('Given a ticket, when the drafts it can wait for are listed, then every other one is, before and after it', () => {
    expect(otherTicketsOf(plan, t2).map((ticket) => ticket.id)).toEqual(['ticket-1', 'ticket-3']);
    expect(otherTicketsOf(plan, undefined)).toHaveLength(3);
  });

  test('Given three tickets, when the last T<N> is asked, then an edited ticket can be third and a new one fourth', () => {
    expect([lastPositionOf(plan, t1), lastPositionOf(plan, undefined)]).toEqual([3, 4]);
  });
});

describe('ticketFactsOf', () => {
  test('Given a ticket with blockers and one point, when its facts are written, then the point is singular and the blockers are named by T<N>', () => {
    expect(ticketFactsOf(plan, t3)).toBe(
      'acme-loan-checkout-web · 1 pt · High · blocked by T2, T1',
    );
  });

  test('Given a ticket with no blocker, when its facts are written, then they stop at the priority', () => {
    expect(ticketFactsOf(plan, t1)).toBe('acme-loan-checkout-web · 3 pts · Medium');
  });
});

describe('what a draft offers', () => {
  test('Given a draft and a published ticket, when Delete is offered, then only the draft has it, and not while publishing', () => {
    expect([
      ticketDeletable(plan, t1, true),
      ticketDeletable(plan, t2, true),
      ticketDeletable({ status: 'publishing' }, t1, true),
    ]).toEqual([true, false, false]);
  });

  test('Given an ADR on Confluence, when it is offered an edit, then it has none, nor has a draft while publishing', () => {
    const onConfluence = planAdr({
      pageUrl: 'https://acme.atlassian.net/wiki/spaces/PAY/pages/4239600001',
    });
    expect([
      adrEditable(plan, planAdr(), true),
      adrEditable(plan, onConfluence, true),
      adrEditable({ status: 'publishing' }, planAdr(), true),
    ]).toEqual([true, false, false]);
  });

  test('Given a term, when its badge and actions are asked, then a published one is on the domain page with no action, and a draft has none while edited', () => {
    const published = planTerm({ publishedAt: '2026-09-30T10:00:00.000Z' });
    expect([termBadgeOf(planTerm()).label, termBadgeOf(published).label]).toEqual([
      'draft',
      'terms.onDomainPage',
    ]);
    expect([
      termActionsShown(plan, planTerm(), false, true),
      termActionsShown(plan, planTerm(), true, true),
      termActionsShown(plan, published, false, true),
    ]).toEqual([true, false, false]);
  });

  test('Given the plan of an imported ticket, when Add a ticket is offered, then it is not: that plan revises its one ticket, which the API holds to', () => {
    const imported = planDetail({ ticketDrafts: [planTicket({ origin: 'imported' })] });
    expect([
      ticketsAddable(plan, true),
      ticketsAddable(imported, true),
      ticketsAddable({ ...plan, status: 'publishing' }, true),
    ]).toEqual([true, false, false]);
  });

  test('Given no ticket, when the tab asks whether to say so, then it does until one is being added', () => {
    expect([
      showsNoTicketYet(planDetail({ ticketDrafts: [] }), false),
      showsNoTicketYet(planDetail({ ticketDrafts: [] }), true),
      showsNoTicketYet(plan, false),
    ]).toEqual([true, false, false]);
  });
});

describe('publishedNoteOf', () => {
  test('Given a draft, when its form explains, then there is nothing to say', () => {
    expect([publishedNoteOf(t1), publishedNoteOf(undefined)]).toEqual([null, null]);
  });

  test('Given a published ticket not started and one a resolver took, when their forms explain, then the second says the resolver read the description', () => {
    const notStarted = planTicket({
      ticketKey: 'PAYX-1502',
      implementation: {
        state: 'waiting',
        waitingFor: ['PAYX-1501'],
        runId: null,
        pullRequestId: null,
        pullRequestUrl: null,
      },
    });
    const started = planTicket({
      ticketKey: 'PAYX-1503',
      implementation: {
        state: 'queued',
        waitingFor: [],
        runId: 'run-impl-1',
        pullRequestId: null,
        pullRequestUrl: null,
      },
    });

    expect([publishedNoteOf(notStarted), publishedNoteOf(started)]).toEqual([
      { label: 'ticketForm.published', key: 'PAYX-1502' },
      { label: 'ticketForm.publishedStarted', key: 'PAYX-1503' },
    ]);
  });
  test('Given a published ticket whose Builder ticket was cancelled, when its form explains, then it does not say a resolver read the description: Start again starts one that reads it as it is then (D80)', () => {
    const cancelled = planTicket({
      ticketKey: 'PAYX-1504',
      implementation: {
        state: 'cancelled',
        waitingFor: [],
        runId: null,
        pullRequestId: null,
        pullRequestUrl: null,
      },
    });

    expect(publishedNoteOf(cancelled)).toEqual({ label: 'ticketForm.published', key: 'PAYX-1504' });
  });
});

describe("A colleague's plan", () => {
  test('Given a draft plan of a colleague, when its drafts are read, then none is editable, deletable or added', () => {
    expect(draftsEditable(plan, false)).toBe(false);
    expect(ticketsAddable(plan, false)).toBe(false);
    expect(ticketDeletable(plan, t1, false)).toBe(false);
    expect(adrEditable(plan, planAdr(), false)).toBe(false);
    expect(termEditable(plan, planTerm(), false)).toBe(false);
    expect(termActionsShown(plan, planTerm(), false, false)).toBe(false);
  });
});
