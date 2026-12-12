import { describe, expect, test } from 'vitest';
import { MINUTE_MS } from '../../src/common/common.constants';
import { CodeSendsService } from '../../src/rate-limit/code-sends.service';
import { TooManyCodesSent } from '../../src/rate-limit/rate-limit.errors';
import { FailureWindowUtils } from '../../src/rate-limit/utils/failure-window.utils';

// The codes sent to an email: a fourth within 15 minutes refused with its wait, another email not;
// once the window has ended a code is sent again, a refusal counting nothing.
const AT = Date.UTC(2026, 10, 28, 12);

describe('CodeSendsService', () => {
  test('Given an email sent three codes, when a fourth is asked within 15 minutes, then it is refused with the wait, and another email is not', () => {
    const sends = new CodeSendsService(new FailureWindowUtils());
    const three = [0, 1, 2].map((minute) =>
      sends.recordSend('ada@acme.example', AT + minute * MINUTE_MS),
    );

    const fourth = sends.recordSend('ada@acme.example', AT + 3 * MINUTE_MS);

    expect(three).toEqual([null, null, null]);
    expect(fourth).toBeInstanceOf(TooManyCodesSent);
    expect((fourth as TooManyCodesSent).retryAfterSeconds).toBe(14 * 60);
    expect(sends.recordSend('grace@acme.example', AT + 3 * MINUTE_MS)).toBeNull();
  });

  test('Given an email refused, when its window has ended, then a code is sent again: a refusal counts nothing', () => {
    const sends = new CodeSendsService(new FailureWindowUtils());
    [0, 1, 2].forEach(() => sends.recordSend('ada@acme.example', AT));
    sends.recordSend('ada@acme.example', AT + MINUTE_MS);

    expect(sends.recordSend('ada@acme.example', AT + 15 * MINUTE_MS)).toBeNull();
  });
});
