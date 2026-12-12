import { describe, expect, test } from 'vitest';
import { START_MODE } from '../../src/builder/builder.constants';
import { startBuilderTicketBodySchema } from '../../src/builder/builder.validators';

// Proves the body of Start: `withPlan` absent or `true` starts with a plan, `false` without, and
// a string is refused.
const modeOf = (body: Record<string, string | boolean>) =>
  START_MODE[`${startBuilderTicketBodySchema.parse(body).withPlan}`];

describe('The body of Start: with a plan, or without', () => {
  test('Given a body without withPlan, when it is read, then the Start is with a plan', () => {
    expect(modeOf({ key: 'PAY-1', projectId: 'p1' })).toBe('withPlan');
    expect(modeOf({ key: 'PAY-1', projectId: 'p1', withPlan: true })).toBe('withPlan');
  });

  test('Given withPlan false, when it is read, then the Start is without a plan', () => {
    expect(modeOf({ key: 'PAY-1', projectId: 'p1', withPlan: false })).toBe('withoutPlan');
  });

  test('Given withPlan that is not a boolean, when it is read, then the body is refused', () => {
    expect(
      startBuilderTicketBodySchema.safeParse({ key: 'PAY-1', projectId: 'p1', withPlan: 'false' })
        .success,
    ).toBe(false);
  });
});
