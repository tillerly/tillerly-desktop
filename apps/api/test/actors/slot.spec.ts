import { describe, expect, test } from 'vitest';
import { MAX_RESOLVERS } from '@tillerly/runner/protocol/actors/actors.constants';
import { slotQuerySchema, slotSchema } from '@tillerly/runner/protocol/actors/actors.validators';

// A slot of an actor, one rule wherever it is read (the Runner's protocol's): past `MAX_RESOLVERS`
// refused, up to it taken; a slot in a query string (`slotQuerySchema`) read as a number within the
// same bounds.
describe('A slot, one rule wherever it is read', () => {
  test('Given a slot, when it is past MAX_RESOLVERS or below 1, then it is refused; up to MAX_RESOLVERS, taken', () => {
    expect(slotSchema.safeParse(MAX_RESOLVERS).success).toBe(true);
    expect(slotSchema.safeParse(MAX_RESOLVERS + 1).success).toBe(false);
    expect(slotSchema.safeParse(0).success).toBe(false);
  });

  test('Given a slot in a query string, when it is read, then it is a number within the same bounds', () => {
    expect(slotQuerySchema.parse('2')).toBe(2);
    expect(slotQuerySchema.safeParse(String(MAX_RESOLVERS + 1)).success).toBe(false);
  });
});
