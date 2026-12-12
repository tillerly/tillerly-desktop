import { z } from 'zod';
import { describe, expect, test } from 'vitest';
import { boundsOf, itemsOf, lengthOf, maxLengthOf } from './bounds';

// A schema's bounds as a refused field's sentence states them: a string's, a number's and an
// array's checks read off the schema itself; a bound it lacks is none.
describe('the bounds of a schema, as a sentence states them', () => {
  test('Given a string schema, when its bounds are read, then they are its own; a missing one is no bound', () => {
    expect(lengthOf(z.string().min(3).max(120))).toEqual({ min: 3, max: 120 });
    expect(lengthOf(z.string())).toEqual({ min: 0, max: Number.POSITIVE_INFINITY });
    expect(maxLengthOf(z.string().max(80))).toEqual({ max: 80 });
  });

  test('Given a number schema, when its bounds are read, then they are its own', () => {
    expect(boundsOf(z.number().int().min(1).max(168))).toEqual({ min: 1, max: 168 });
  });

  test('Given an array schema, when its bounds are read, then they are those of its checks', () => {
    expect(itemsOf(z.array(z.string()).min(1).max(5))).toEqual({ min: 1, max: 5 });
    expect(itemsOf(z.array(z.string()))).toEqual({ min: 0, max: Number.POSITIVE_INFINITY });
  });
});
