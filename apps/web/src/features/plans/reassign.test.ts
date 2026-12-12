import { describe, expect, test } from 'vitest';
import { assigneeNoteOf, canTake, chosenOf, movePartsOf, noAssigneeReasonOf } from './reassign';
import type { AssigneeView } from '@tillerly/contracts/reassign/reassign.types';

// What the dialog of Reassign says (D59): what moves, each kind with some in the dialog's order; a
// lacking repository said and keeping a member from taking it, before an offline Runner, which does
// not; the member chosen kept while they can take it; why nobody can, by who asks.

const assignee = (change: Partial<AssigneeView> = {}): AssigneeView => ({
  id: 'member-lucia',
  name: 'Lucia Bianchi',
  teams: ['Payments'],
  runnerOnline: true,
  missingRepositories: [],
  ...change,
});

describe('reassign', () => {
  test('Given what moves with a plan, when it is said, then each kind with some is, in the order of the dialog, and a kind with none is not', () => {
    expect(
      movePartsOf({ builderTickets: 3, deliveryTickets: 0, humanActions: 1, queuedSessions: 2 }),
    ).toEqual([
      { label: 'reassign.moves.builderTickets', count: 3 },
      { label: 'reassign.moves.humanActions', count: 1 },
      { label: 'reassign.moves.queuedSessions', count: 2 },
    ]);
    expect(
      movePartsOf({ builderTickets: 0, deliveryTickets: 0, humanActions: 0, queuedSessions: 0 }),
    ).toEqual([]);
  });

  test('Given a member, when they are listed, then a repository they lack is said and keeps them from taking it, before an offline Runner, which does not', () => {
    const lacking = assignee({ runnerOnline: false, missingRepositories: ['acme/payments'] });
    const offline = assignee({ runnerOnline: false });

    expect(assigneeNoteOf(lacking)).toBe('missing');
    expect(canTake(lacking)).toBe(false);
    expect(assigneeNoteOf(offline)).toBe('offline');
    expect(canTake(offline)).toBe(true);
    expect(assigneeNoteOf(assignee())).toBe('none');
  });

  test('Given a member chosen, when the list is read again, then they stay chosen while it says they can take it, and are no longer once they left it or lack a repository', () => {
    const lucia = assignee();

    expect(chosenOf([lucia], 'member-lucia')).toBe(lucia);
    expect(chosenOf([], 'member-lucia')).toBeNull();
    expect(
      chosenOf([assignee({ missingRepositories: ['acme/payments'] })], 'member-lucia'),
    ).toBeNull();
    expect(chosenOf([lucia], null)).toBeNull();
  });

  test('Given no member who can take it, when it is said why, then by who asks: its owner first, an organization admin, anyone else', () => {
    expect(noAssigneeReasonOf({ mine: true, organizationAdmin: true })).toBe('own');
    expect(noAssigneeReasonOf({ mine: false, organizationAdmin: true })).toBe('organization');
    expect(noAssigneeReasonOf({ mine: false, organizationAdmin: false })).toBe('shared');
  });
});
