import { describe, expect, test } from 'vitest';
import { idRouteSchema, worktreeRouteSchema } from './route-params';

// The parameters of the routes, parsed once: a non-empty id taken, an empty one refused; a
// worktree's id taken as the sixteen hex characters a Runner lists it by, anything else refused.
describe('the parameters of the routes', () => {
  test('Given an id, when it is parsed, then a non-empty one is taken and an empty one refused', () => {
    expect(idRouteSchema.safeParse({ id: 'run-1' }).data).toEqual({ id: 'run-1' });
    expect(idRouteSchema.safeParse({ id: '' }).success).toBe(false);
  });

  test('Given a worktree’s id, when it is parsed, then the sixteen hex characters a Runner lists it by are taken, anything else refused', () => {
    expect(worktreeRouteSchema.safeParse({ id: '0123456789abcdef' }).data).toEqual({
      id: '0123456789abcdef',
    });
    expect(worktreeRouteSchema.safeParse({ id: 'PAY-123' }).success).toBe(false);
    expect(worktreeRouteSchema.safeParse({ id: '0123456789ABCDEF' }).success).toBe(false);
  });
});
