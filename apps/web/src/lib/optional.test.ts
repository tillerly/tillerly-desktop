import { describe, expect, test } from 'vitest';
import { fieldsWhen, itemsWhen, listOf } from './optional';

// What only some cases have, named: a value, null or undefined made a list of one item or none, and
// items and fields that come only when their condition holds.

describe('optional: what only some cases have, named', () => {
  test('Given a value, null or undefined, when it is made a list, then it is one item or none', () => {
    expect(listOf('1.0.3')).toStrictEqual(['1.0.3']);
    expect(listOf(0)).toStrictEqual([0]);
    expect(listOf(null)).toStrictEqual([]);
    expect(listOf(undefined)).toStrictEqual([]);
  });

  test('Given items and a condition, when they are asked, then they come only when it holds', () => {
    expect(itemsWhen(true, ['uncommitted'])).toStrictEqual(['uncommitted']);
    expect(itemsWhen(false, ['uncommitted'])).toStrictEqual([]);
  });

  test('Given fields and a condition, when they are asked, then they come only when it holds', () => {
    expect(fieldsWhen(true, { position: 2 })).toStrictEqual({ position: 2 });
    expect(fieldsWhen(false, { position: 2 })).toStrictEqual({});
  });
});
