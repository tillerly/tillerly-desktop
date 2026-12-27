import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// OptionalUtils, the Desktop's own copy (D96, D200): a value made a list of one item or none, and
// items that come only when a condition holds.

const optional = new OptionalUtils();

describe('OptionalUtils: what only some cases have, named', () => {
  test('Given a value, null or undefined, when it is made a list, then it is one item or none', () => {
    expect(optional.listOf('PAY-1')).toStrictEqual(['PAY-1']);
    expect(optional.listOf(0)).toStrictEqual([0]);
    expect(optional.listOf(null)).toStrictEqual([]);
    expect(optional.listOf(undefined)).toStrictEqual([]);
  });

  test('Given items and a condition, when they are asked, then they come only when it holds, as a copy', () => {
    const items = ['--add-dir', '/repos/cart'] as const;

    expect(optional.itemsWhen(true, items)).toStrictEqual(['--add-dir', '/repos/cart']);
    expect(optional.itemsWhen(true, items)).not.toBe(items);
    expect(optional.itemsWhen(false, items)).toStrictEqual([]);
  });
});
