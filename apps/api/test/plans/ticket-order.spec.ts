import { describe, expect, test } from 'vitest';
import type { PlanRecord, PlanTicketRecord } from '../../src/plans/plans.interface';
import { ticketDraftBodySchema } from '../../src/plans/drafts/drafts.validators';
import { TicketOrderUtils } from '../../src/plans/drafts/utils/ticket-order.utils';

// TicketOrderUtils on drafts A, B, C at 1, 2, 3: a draft saved at a position lands at that T<N>,
// the others renumbered; a blocker's and a dependent's final position, an early dependent found;
// `changed` only on the published drafts whose T<N> moved.
//
// Seen failing with the old positions shifted rather than renumbered.

const order = new TicketOrderUtils();

const ticket = (id: string, position: number, facts: Partial<PlanTicketRecord> = {}) =>
  ({ id, position, blockedBy: [], ticketKey: null, ...facts }) as PlanTicketRecord;

// The plan of A at 1, B at 2 and C at 3, with the facts each test adds.
const planOf = (...tickets: PlanTicketRecord[]) => ({ id: 'plan', tickets }) as PlanRecord;
const abc = (facts: Record<string, Partial<PlanTicketRecord>> = {}) =>
  planOf(ticket('A', 1, facts.A), ticket('B', 2, facts.B), ticket('C', 3, facts.C));

// What a case sets of a draft's place in its plan: its position, the tickets it waits on.
interface DraftOrder {
  position?: number;
  blockedBy?: string[];
}

const body = (fields: DraftOrder) =>
  ticketDraftBodySchema.parse({
    projectId: 'p1',
    type: 'task',
    title: 'Add the index',
    impactedService: 'os-indexer',
    storyPoints: 3,
    description: 'x',
    ...fields,
  });

// The order of the plan once `id` is saved at `position`: the ids by T<N>, the saved one as `id`.
const orderAfter = (plan: PlanRecord, id: string | undefined, position?: number) =>
  order
    .placementsOf(order.factsOf({ plan, id, input: body({ position }) }))
    .map((placement) => placement.id ?? id ?? 'new');

describe('TicketOrderUtils: a ticket saved at a position lands at that T<N>', () => {
  test('Given A, B, C at 1, 2, 3, when A is saved at 3, then it moves to 3: B, C, A', () => {
    expect(orderAfter(abc(), 'A', 3)).toEqual(['B', 'C', 'A']);
  });

  test('Given A, B, C at 1, 2, 3, when A is saved at 2, then it moves to 2: B, A, C', () => {
    expect(orderAfter(abc(), 'A', 2)).toEqual(['B', 'A', 'C']);
  });

  test('Given A, B, C at 1, 2, 3, when B is saved at 3, then it is last: A, C, B', () => {
    expect(orderAfter(abc(), 'B', 3)).toEqual(['A', 'C', 'B']);
  });

  test('Given A, B, C at 1, 2, 3, when C is saved at 1, then it is first: C, A, B', () => {
    expect(orderAfter(abc(), 'C', 1)).toEqual(['C', 'A', 'B']);
  });

  test('Given A, B, C at 1, 2, 3, when B is saved at its own place, then nothing moves', () => {
    expect(orderAfter(abc(), 'B', 2)).toEqual(['A', 'B', 'C']);
    expect(orderAfter(abc(), 'B')).toEqual(['A', 'B', 'C']);
  });

  test('Given A, B, C at 1, 2, 3, when a new ticket is saved at 2, then the ones from 2 on move one later', () => {
    expect(orderAfter(abc(), undefined, 2)).toEqual(['A', 'new', 'B', 'C']);
  });

  test('Given a position beyond the end, when a ticket is saved there, then it is last', () => {
    expect(orderAfter(abc(), 'A', 9)).toEqual(['B', 'C', 'A']);
  });
});

describe('TicketOrderUtils: the facts the rules read', () => {
  test('Given A blocked by C, when A is saved at 3, then its blocker lands at 2, before it', () => {
    const facts = order.factsOf({
      plan: abc(),
      id: 'A',
      input: body({ position: 3, blockedBy: ['C'] }),
    });

    expect(facts.blockers).toEqual([{ id: 'C', position: 2 }]);
  });

  test('Given B waiting for A, when A is saved at 3, then B would land before it: an early dependent', () => {
    const facts = order.factsOf({
      plan: abc({ B: { blockedBy: ['A'] } }),
      id: 'A',
      input: body({ position: 3 }),
    });

    expect(facts.earlyDependents.map((one) => one.id)).toEqual(['B']);
  });

  test('Given C waiting for A, when A is saved at 2, then C still lands after it', () => {
    const facts = order.factsOf({
      plan: abc({ C: { blockedBy: ['A'] } }),
      id: 'A',
      input: body({ position: 2 }),
    });

    expect(facts.earlyDependents).toEqual([]);
  });

  test('Given published B and C, when A is saved at 3, then only the published tickets whose T<N> moved are changed', () => {
    const placements = order.placementsOf(
      order.factsOf({
        plan: abc({ B: { ticketKey: 'PAY-2' }, C: { ticketKey: 'PAY-3' } }),
        id: 'A',
        input: body({ position: 3 }),
      }),
    );

    expect(placements).toEqual([
      { id: 'B', position: 1, changed: true },
      { id: 'C', position: 2, changed: true },
      { id: null, position: 3, changed: false },
    ]);
  });

  test('Given published B, when B is saved at its own place, then nothing is changed', () => {
    const placements = order.placementsOf(
      order.factsOf({ plan: abc({ B: { ticketKey: 'PAY-2' } }), id: 'B', input: body({}) }),
    );

    expect(placements.some((placement) => placement.changed)).toBe(false);
  });
});
