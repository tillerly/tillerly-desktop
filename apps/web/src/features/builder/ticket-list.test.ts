import { describe, expect, test } from 'vitest';
import { isCancellable, listSearchOf, reassignedPlanOf, statusOf } from './ticket-list';

// Proves the list's rules: the status of the URL, what can be cancelled — until merged, never a
// colleague's —, the plan a ticket is reassigned with, and what a link of the list keeps.
describe('statusOf', () => {
  test('Given the status of the URL, when it is read, then a known one is kept and anything else is the tickets in progress', () => {
    expect(statusOf('declined')).toBe('declined');
    expect(statusOf(null)).toBe('active');
    expect(statusOf('merged')).toBe('active');
  });
});

describe('isCancellable', () => {
  test('Given a ticket, when it is asked whether it can be cancelled, then it can until it is merged: active or declined, never done', () => {
    expect(isCancellable({ status: 'active' }, true)).toBe(true);
    expect(isCancellable({ status: 'declined' }, true)).toBe(true);
    expect(isCancellable({ status: 'done' }, true)).toBe(false);
  });
});

describe("isCancellable, on a colleague's ticket", () => {
  test('Given an active ticket of a colleague, when Cancel is asked, then it is not offered', () => {
    expect(isCancellable({ status: 'active' }, false)).toBe(false);
  });
});

describe('reassignedPlanOf', () => {
  test('Given a ticket the viewer may reassign, when its plan is asked, then it is its own when started, the plan of Plans when planned; none when they may not', () => {
    const planned = { planId: 'plan-drawer', position: 2, planTitle: 'Plan duration' };

    expect(reassignedPlanOf({ reassignable: true, planId: 'plan-1', planTicket: null })).toBe(
      'plan-1',
    );
    expect(reassignedPlanOf({ reassignable: true, planId: null, planTicket: planned })).toBe(
      'plan-drawer',
    );
    expect(
      reassignedPlanOf({ reassignable: false, planId: 'plan-1', planTicket: null }),
    ).toBeNull();
  });
});

describe('listSearchOf', () => {
  test('Given the done tickets listed and a Step chosen, when a row links to another ticket, then the list keeps its status and the Step is left behind', () => {
    expect(listSearchOf(new URLSearchParams('status=done&step=ci'))).toBe('?status=done');
  });

  test('Given the default list, when a row links to another ticket, then the link carries nothing', () => {
    expect(listSearchOf(new URLSearchParams('step=ci'))).toBe('');
  });
});
