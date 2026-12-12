import { describe, expect, test } from 'vitest';
import { MAX_RESOLVERS } from '@tillerly/runner/protocol/actors/actors.constants';
import { slotQuerySchema } from '@tillerly/runner/protocol/actors/actors.validators';
import { userTicketPatchBodySchema } from '../../src/work/work.validators';

// A slot of an actor, one rule wherever it is read (the Runner's protocol's): the human's ticket
// patch moving a ticket to a slot past `MAX_RESOLVERS` refused, up to it taken; a slot in a query
// string (`slotQuerySchema`) read as a number within the same bounds.
describe('A slot, one rule wherever it is read', () => {
  test('Given the human moving a ticket to a slot, when the slot is past MAX_RESOLVERS, then the body is refused; up to it, taken', () => {
    expect(userTicketPatchBodySchema.safeParse({ slot: MAX_RESOLVERS }).success).toBe(true);
    expect(userTicketPatchBodySchema.safeParse({ slot: MAX_RESOLVERS + 1 }).success).toBe(false);
    expect(userTicketPatchBodySchema.safeParse({ slot: 0 }).success).toBe(false);
  });

  test('Given a slot in a query string, when it is read, then it is a number within the same bounds', () => {
    expect(slotQuerySchema.parse('2')).toBe(2);
    expect(slotQuerySchema.safeParse(String(MAX_RESOLVERS + 1)).success).toBe(false);
  });
});
