import { describe, expect, test } from 'vitest';
import { planSummary } from '@/mocks/fixtures/plans';
import { isMenuEmpty, planMenuOf } from './plan-menu';

// What the menu of a plan's header offers, by whose the plan is and whether it is a Builder
// ticket's: Delete, the way to the Builder, Reassign alone, or no menu.

const ofBuilder = planSummary({
  builderTicket: { id: 'bt-1', key: 'PAYX-1201', startedWithoutPlan: false },
});

describe('the menu of a plan’s header', () => {
  test('Given her own plan, the plan of her Builder ticket, and a colleague’s she may reassign, when the menu is offered, then Delete, the way to the Builder, and Reassign alone', () => {
    expect([
      planMenuOf(planSummary(), true),
      planMenuOf(ofBuilder, true),
      planMenuOf(planSummary(), false),
    ]).toEqual([
      { reassign: true, removal: 'delete' },
      { reassign: true, removal: 'inBuilder' },
      { reassign: true, removal: 'none' },
    ]);
  });

  test('Given a colleague’s plan she may not reassign, when the menu is offered, then there is none', () => {
    expect(isMenuEmpty(planMenuOf(planSummary({ reassignable: false }), false))).toBe(true);
    expect(isMenuEmpty(planMenuOf(planSummary({ reassignable: false }), true))).toBe(false);
  });
});
