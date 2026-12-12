import { describe, expect, test } from 'vitest';
import { boundsOf, lengthOf, maxLengthOf } from './bounds';

// A schema's bounds as a refused field's sentence states them: a string's and a number's, read off
// the fields a zod schema exposes; a bound it lacks is none.
describe('the bounds of a schema, as a sentence states them', () => {
  test('Given a string schema, when its bounds are read, then they are its own; a missing one is no bound', () => {
    expect(lengthOf({ minLength: 3, maxLength: 120 })).toEqual({ min: 3, max: 120 });
    expect(lengthOf({ minLength: null, maxLength: null })).toEqual({
      min: 0,
      max: Number.POSITIVE_INFINITY,
    });
    expect(maxLengthOf({ maxLength: 80 })).toEqual({ max: 80 });
  });

  test('Given a number schema, when its bounds are read, then they are its own; a missing one is no bound', () => {
    expect(boundsOf({ minValue: 1, maxValue: 168 })).toEqual({ min: 1, max: 168 });
    expect(boundsOf({ minValue: null, maxValue: null })).toEqual({
      min: Number.NEGATIVE_INFINITY,
      max: Number.POSITIVE_INFINITY,
    });
  });
});
