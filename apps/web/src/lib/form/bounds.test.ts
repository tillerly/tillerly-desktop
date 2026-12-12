import { z } from 'zod';
import { describe, expect, test } from 'vitest';
import { itemsOf } from './bounds';

// An array schema's bounds as a refused field's sentence states them, read off its JSON Schema; a
// bound it lacks is none.
describe('the bounds of an array schema', () => {
  test('Given an array schema, when its bounds are read, then they are those of its checks; a missing one is no bound', () => {
    expect(itemsOf(z.array(z.string()).min(1).max(5))).toEqual({ min: 1, max: 5 });
    expect(itemsOf(z.array(z.string()))).toEqual({ min: 0, max: Number.POSITIVE_INFINITY });
  });
});
