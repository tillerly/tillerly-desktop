import { describe, expect, test } from 'vitest';
import { subjectOf, ticketsText } from './run-facts';

// What a session works on (`subjectOf`: its project, else its plan) and its tickets (`ticketsText`:
// listed, or a dash).
describe('subjectOf', () => {
  test('Given a session on a project, and a planner’s of a plan, when it is named, then its project, else its plan', () => {
    expect(
      subjectOf({ projectName: 'acme-loan-checkout-web', planTitle: 'Split the installments' }),
    ).toBe('acme-loan-checkout-web');
    expect(subjectOf({ projectName: null, planTitle: 'Split the installments' })).toBe(
      'Split the installments',
    );
  });
});

describe('ticketsText', () => {
  test('Given tickets, and none, when they show, then they are listed, or a dash', () => {
    expect([ticketsText(['PAYX-1423', 'PAYX-1431']), ticketsText([])]).toEqual([
      'PAYX-1423, PAYX-1431',
      '—',
    ]);
  });
});
