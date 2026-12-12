import { describe, expect, test } from 'vitest';
import { MoneyUtils } from '../../src/common/utils/money.utils';

// MoneyUtils.dollars (D112): a cost in dollars written as the last line of a run writes it, the
// dollar sign and two decimals.

const money = new MoneyUtils();

describe('MoneyUtils.dollars: an amount as the last line of a run writes it (D112)', () => {
  test('Given a cost in dollars, when it is written, then it has the dollar sign and two decimals', () => {
    expect(money.dollars(1.2345)).toBe('$1.23');
    expect(money.dollars(0.4)).toBe('$0.40');
  });
});
