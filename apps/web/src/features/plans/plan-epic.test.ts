import { describe, expect, test } from 'vitest';
import { epicHintOf, epicLabelOf, epicLockedOf, headerEpicLabelOf } from './plan-epic';
import { planDetail, planTicket } from '@/mocks/fixtures/plans';

// The epic of a plan, its words and its lock: the header's word with no key, the field locked once
// a ticket is published and why, and each choice's label.

describe('the epic of a plan', () => {
  test('Given no epic key, when the header names it, then it says whether a new one is created at publish', () => {
    expect([
      headerEpicLabelOf({ createEpic: true }),
      headerEpicLabelOf({ createEpic: false }),
    ]).toEqual(['plan.epic.new', 'plan.epic.none']);
  });

  test('Given a published ticket, when the epic field is offered, then it is locked and says why', () => {
    const locked = epicLockedOf(
      planDetail({
        ticketDrafts: [planTicket(), planTicket({ id: 'ticket-2', ticketKey: 'PAYX-1502' })],
      }),
    );

    expect([locked, epicLockedOf(planDetail({ ticketDrafts: [planTicket()] }))]).toEqual([
      true,
      false,
    ]);
    expect([epicHintOf(true, 'none'), epicHintOf(false, 'none'), epicHintOf(false, 'new')]).toEqual(
      ['epic.locked.published', 'epic.hint.none', 'epic.hint.new'],
    );
  });

  test('Given each choice, when the field shows it, then an open epic says its key and title, the others their name', () => {
    expect([
      epicLabelOf({ mode: 'existing', key: 'PAYX-1300', summary: 'Refunds' }),
      epicLabelOf({ mode: 'existing', key: 'PAYX-1300', summary: '' }),
      epicLabelOf({ mode: 'new', key: '', summary: '' }),
      epicLabelOf({ mode: 'none', key: '', summary: '' }),
    ]).toEqual(['PAYX-1300 · Refunds', 'PAYX-1300', 'New epic', 'No epic']);
  });
});
