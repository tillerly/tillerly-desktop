import { describe, expect, test } from 'vitest';
import { planAdr, planDetail, planMessage, planTerm, planTicket } from '@/mocks/fixtures/plans';
import { planTabOf, TAB_COUNT, turnsOf, withTab } from './plan-tabs';
import { planMetaOf } from './plan-header';

// The tabs of a plan's detail pane: the tab of the URL, Tickets for none or another word, the rest
// of the URL kept; their counts; the planner's turns; and what the header says beside the title.

describe('the tabs of a plan’s detail', () => {
  test('Given the URL naming a tab, none, or another word, when the tab is chosen, then that tab, else Tickets', () => {
    expect([planTabOf('docs'), planTabOf(null), planTabOf('plan')]).toEqual([
      'docs',
      'tickets',
      'tickets',
    ]);
  });

  test('Given a URL with a step, when a tab is chosen, then the tab is set and the rest kept', () => {
    expect(withTab(new URLSearchParams('step=resolve'), 'details').toString()).toBe(
      'step=resolve&tab=details',
    );
  });

  test('Given two tickets, an ADR and a term, when the tabs count, then Tickets 2, Docs 2, Details nothing', () => {
    const plan = planDetail({
      ticketDrafts: [planTicket(), planTicket({ id: 'ticket-2' })],
      adrDrafts: [planAdr()],
      domainTermDrafts: [planTerm()],
    });
    expect([TAB_COUNT.tickets(plan), TAB_COUNT.docs(plan), TAB_COUNT.details(plan)]).toEqual([
      2,
      2,
      null,
    ]);
  });

  test('Given two answers of one turn and one of another, when the turns are counted, then two: the human’s and the dashboard’s messages are none', () => {
    expect(
      turnsOf({
        messages: [
          planMessage({ id: 'm1', role: 'user', runId: 'run-1' }),
          planMessage({ id: 'm2', role: 'agent', runId: 'run-1' }),
          planMessage({ id: 'm3', role: 'agent', runId: 'run-1' }),
          planMessage({ id: 'm4', role: 'system', runId: 'run-publish' }),
          planMessage({ id: 'm5', role: 'agent', runId: 'run-2' }),
        ],
      }),
    ).toBe(2);
  });
});

describe('the header of a plan', () => {
  test('Given what the planner cost, when the header says it, then the cost alone: the repositories are the chips under the title', () => {
    expect(planMetaOf({ planningCostUsd: 2.1 })).toBe('planner $2.10');
  });
});
