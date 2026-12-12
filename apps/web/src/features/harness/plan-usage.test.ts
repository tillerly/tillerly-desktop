import { USAGE_WARNING_PERCENT } from '@tillerly/contracts/overview/overview.constants';
import { describe, expect, test } from 'vitest';
import { barValueOf, canRefresh, isNearLimit } from './plan-usage';

// The plan usage's rules: which readings can be read again (`canRefresh`), the warning at the
// share the Overview warns at (`isNearLimit`), a bar full past its limit and no more
// (`barValueOf`).
describe('canRefresh', () => {
  test('Given a reading of the limits or a failed one, when the card is drawn, then it can be read again', () => {
    expect([
      canRefresh({ state: 'ok' }),
      canRefresh({ state: 'error' }),
      canRefresh({ state: 'unread' }),
    ]).toEqual([true, true, true]);
  });

  test('Given an API key or a harness that cannot tell, when the card is drawn, then reading again would answer the same', () => {
    expect([canRefresh({ state: 'api_key' }), canRefresh({ state: 'unsupported' })]).toEqual([
      false,
      false,
    ]);
  });

  test('Given no reading yet, when the card is drawn, then there is nothing to read again', () => {
    expect(canRefresh(undefined)).toBe(false);
  });
});

describe('isNearLimit', () => {
  test('Given the share at which the Overview warns, when the bar is drawn, then it warns too', () => {
    expect(isNearLimit(USAGE_WARNING_PERCENT)).toBe(true);
  });

  test('Given a share just under it, when the bar is drawn, then it does not warn', () => {
    expect(isNearLimit(USAGE_WARNING_PERCENT - 1)).toBe(false);
  });
});

describe('barValueOf', () => {
  test('Given a limit past its end, when the bar is drawn, then it is full, and no more', () => {
    expect([barValueOf(140), barValueOf(23)]).toEqual([100, 23]);
  });
});
