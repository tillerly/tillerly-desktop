import { describe, expect, test } from 'vitest';
import { isAwaiting, pollingOf, reachOf, RUNNER_ASKABLE, silenceOf } from './answer';
import { FAST_MS } from '@/lib/query/cadences';
import { myRunnerView } from '@/mocks/fixtures/runner';

// The Runner's answers on a page: pollingOf reads every FAST_MS while an answer is awaited and
// spins the button while one is on its way; silenceOf says why the Runner gives no answer, in each
// page's words; a Runner whose read has not answered or failed is not known, and asked all the
// same.

describe("pollingOf: a read the Runner's answer lands in", () => {
  test('Given an answer the API awaits, when the read is polled, then it is read every FAST_MS; else at its own pace', () => {
    expect(pollingOf('waiting', false)).toBe(FAST_MS);
    expect(pollingOf('none', false)).toBe(false);
    expect(pollingOf('silent', 60_000)).toBe(60_000);
  });

  test('Given a request on its way or an answer awaited, when the button is drawn, then it spins', () => {
    expect([
      isAwaiting(true, 'none'),
      isAwaiting(false, 'waiting'),
      isAwaiting(false, 'silent'),
    ]).toEqual([true, true, false]);
  });
});

describe('silenceOf: why the Runner gives no answer now, which each page says in its words', () => {
  test('Given a Runner that cannot be asked, then why, before whether it answered; one that can, only that it did not answer; one not known, nothing', () => {
    expect(silenceOf('offline', 'silent')).toBe('offline');
    expect(silenceOf('connecting', 'none')).toBe('connecting');
    expect(silenceOf('none', 'waiting')).toBe('none');
    expect(silenceOf('online', 'silent')).toBe('silent');
    expect(silenceOf('online', 'waiting')).toBeNull();
    expect(silenceOf('unknown', 'silent')).toBe('silent');
    expect(silenceOf('unknown', 'none')).toBeNull();
  });
});

describe('the Runner asked from a page', () => {
  test("Given the member's Runner, when its read has not answered yet or failed, then it is not known, and it is asked: the API decides", () => {
    expect(reachOf(undefined)).toBe('unknown');
    expect(reachOf(myRunnerView(null))).toBe('none');
    expect(RUNNER_ASKABLE).toEqual({
      online: true,
      connecting: false,
      offline: false,
      none: false,
      unknown: true,
    });
  });
});
