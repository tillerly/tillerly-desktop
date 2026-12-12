import { describe, expect, test, vi } from 'vitest';
import { MINUTE_MS } from '../../src/common/common.constants';
import { TooManyAttempts, TooManyAuthFailures } from '../../src/rate-limit/rate-limit.errors';
import type { GuardedKey } from '../../src/rate-limit/rate-limit.interface';
import { SignInRefused } from '../../src/sign-ins/sign-ins.errors';
import { RunnerNotPaired } from '../../src/runners/runners.errors';
import { PlanNotFound } from '../../src/plans/plans.errors';
import { authFailures } from './rate-limit-fixtures';

// The windows of `AuthFailuresService`. The rejected tokens (D97): the failure that reaches the
// limit still its own refusal and the next one 429, each address its own, a whole window from the
// failure that reached it, renewed by each failure past it, old failures forgotten; a right token
// answered whatever its address's failures, a rejected one counted — thrown at once too —, a
// database failure or another refusal counting nothing. The wrong passwords (`guarding`, D115):
// past the limit of the address or of the email every attempt refused, the right password too,
// until the window ends; attempts sent at once, or in flight, counted against each other, right
// passwords given back; a super admin's email refused at 5 from many addresses until 30 minutes
// have passed (D116).
const AT = Date.parse('2026-10-22T10:00:00Z');
const LIMITS = { authFailures: 3, authWindowMinutes: 10 };

// A key counted as every key is, and keys as a sign-in names them.
const standard = (key: string): GuardedKey => ({ key, strictness: 'standard' });
const guarded = (keys: readonly string[]): GuardedKey[] => keys.map(standard);
const WINDOW_MS = LIMITS.authWindowMinutes * MINUTE_MS;
const CLIENT = '203.0.113.7';

const failing = (times: number, client = CLIENT, at = AT) => {
  const failures = authFailures(LIMITS);
  Array.from({ length: times }, () => failures.recordFailure(client, at));
  return failures;
};

describe('AuthFailuresService: the rejected tokens of a client address (D97)', () => {
  test('Given fewer failures than the limit, when the address fails once more, reaching it, then that failure is answered its own refusal', () => {
    expect(failing(2).recordFailure(CLIENT, AT)).toBeNull();
  });

  test('Given as many failures as the limit, when the address fails once more, then it is refused 429', () => {
    expect(failing(3).recordFailure(CLIENT, AT)).toBeInstanceOf(TooManyAuthFailures);
  });

  test('Given an address past the limit, when another one fails, then that one is answered its own refusal: each address counts its own', () => {
    expect(failing(3).recordFailure('198.51.100.2', AT)).toBeNull();
  });

  test('Given an address past the limit, when a whole window has passed since the failure that reached it, then its next failure is its own refusal again', () => {
    expect(failing(3).recordFailure(CLIENT, AT + WINDOW_MS - 1)).not.toBeNull();
    expect(failing(3).recordFailure(CLIENT, AT + WINDOW_MS)).toBeNull();
  });

  test('Given failures spread over the window, when the one that reaches the limit comes late in it, then the window runs a whole window from that failure, not from the first', () => {
    const spread = () => {
      const failures = authFailures(LIMITS);
      failures.recordFailure(CLIENT, AT);
      failures.recordFailure(CLIENT, AT + 5 * MINUTE_MS);
      failures.recordFailure(CLIENT, AT + 9 * MINUTE_MS);
      return failures;
    };

    expect(spread().recordFailure(CLIENT, AT + 15 * MINUTE_MS)).not.toBeNull();
    expect(spread().recordFailure(CLIENT, AT + 19 * MINUTE_MS)).toBeNull();
  });

  test('Given an address past the limit that keeps failing, when each failure renews the window, then it is refused a whole window from the last', () => {
    const failures = failing(3);
    failures.recordFailure(CLIENT, AT + 9 * MINUTE_MS);

    expect(failures.recordFailure(CLIENT, AT + 18 * MINUTE_MS)).not.toBeNull();
  });

  test('Given failures spread wider than the window, when they are counted, then the old ones are forgotten', () => {
    const failures = authFailures(LIMITS);
    failures.recordFailure(CLIENT, AT);
    failures.recordFailure(CLIENT, AT + 1);
    failures.recordFailure(CLIENT, AT + WINDOW_MS + 1);

    expect(failures.recordFailure(CLIENT, AT + WINDOW_MS + 1)).toBeNull();
  });
});

describe('AuthFailuresService.counting: a check of a token', () => {
  test('Given an address past the limit, when a check succeeds — a right token —, then it answers its value: a right token is never refused for its address', async () => {
    const failures = authFailures({ authFailures: 1 });
    failures.recordFailure(CLIENT);
    failures.recordFailure(CLIENT);

    await expect(failures.counting(CLIENT, () => Promise.resolve('runner'))).resolves.toBe(
      'runner',
    );
  });

  test('Given a check refused for its token, when it is counted, then it fails with its own refusal and counts as a failure of its key', async () => {
    const failures = authFailures({ authFailures: 1 });

    await expect(
      failures.counting(CLIENT, () => Promise.reject(new RunnerNotPaired())),
    ).rejects.toBeInstanceOf(RunnerNotPaired);
    expect(failures.recordFailure(CLIENT)).toBeInstanceOf(TooManyAuthFailures);
  });

  test('Given an address past the limit, when a check is refused for its token, then it fails 429 TooManyAuthFailures in place of its own refusal', async () => {
    const failures = authFailures({ authFailures: 1 });
    failures.recordFailure(CLIENT);

    await expect(
      failures.counting(CLIENT, () => Promise.reject(new RunnerNotPaired())),
    ).rejects.toBeInstanceOf(TooManyAuthFailures);
  });

  test.each([
    ['a failure of the database', new Error('Connection terminated unexpectedly')],
    ['a refusal that is no rejected token', new PlanNotFound('p1')],
  ])(
    'Given a check that fails with %s, when it is counted, then it fails as it is and counts nothing: the caller sent no wrong token',
    async (_case, error) => {
      const failures = authFailures({ authFailures: 1 });

      await expect(failures.counting(CLIENT, () => Promise.reject(error))).rejects.toBe(error);
      expect(failures.recordFailure(CLIENT)).toBeNull();
    },
  );

  test('Given an address past the limit, when a check fails with something else than its token, then it fails as it is, not 429', async () => {
    const failures = authFailures({ authFailures: 1 });
    failures.recordFailure(CLIENT);
    const busy = new Error('Connection terminated unexpectedly');

    await expect(failures.counting(CLIENT, () => Promise.reject(busy))).rejects.toBe(busy);
  });

  test('Given a check that throws at once, before it returns a promise, when it is counted, then it fails still and counts as a failure of its key', async () => {
    const failures = authFailures({ authFailures: 1 });

    await expect(
      failures.counting(CLIENT, () => {
        throw new RunnerNotPaired();
      }),
    ).rejects.toBeInstanceOf(RunnerNotPaired);
    expect(failures.recordFailure(CLIENT)).toBeInstanceOf(TooManyAuthFailures);
  });
});

describe('AuthFailuresService.guarding: the wrong passwords of an address and of an email (D115)', () => {
  const KEYS = guarded(['password:203.0.113.7', 'password:account:ada@example.com']);
  const refused = () => Promise.reject(new SignInRefused());

  const failingPasswords = async (times: number, keys = KEYS) => {
    const failures = authFailures(LIMITS);
    for (const _ of Array.from({ length: times })) {
      await failures.guarding(keys, refused).catch(() => undefined);
    }
    return failures;
  };

  test('Given fewer wrong passwords than the limit, when the right one is sent, then it passes', async () => {
    const failures = await failingPasswords(2);

    await expect(failures.guarding(KEYS, () => Promise.resolve('user-1'))).resolves.toBe('user-1');
  });

  test('Given as many wrong passwords as the limit, when the right one is sent, then it is refused too: a guess past the limit learns nothing', async () => {
    const failures = await failingPasswords(3);

    await expect(failures.guarding(KEYS, () => Promise.resolve('user-1'))).rejects.toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
      message: 'Too many attempts: try again in 10 minutes.',
    });
  });

  test('Given an email past the limit from one address, when it is tried from another address, then it is refused: the email counts whatever the address', async () => {
    const failures = await failingPasswords(3);

    await expect(
      failures.guarding([standard('password:198.51.100.2'), KEYS[1] ?? standard('')], () =>
        Promise.resolve('user-1'),
      ),
    ).rejects.toBeInstanceOf(TooManyAttempts);
  });

  test('Given an address past the limit, when it signs in to another email, then it is refused: the address counts whatever the email', async () => {
    const failures = await failingPasswords(3);

    await expect(
      failures.guarding(
        [KEYS[0] ?? standard(''), standard('password:account:bea@example.com')],
        () => Promise.resolve('user-2'),
      ),
    ).rejects.toBeInstanceOf(TooManyAttempts);
  });

  test('Given a check that fails with no rejected secret, a database busy, when it fails as many times as the limit, then nothing is counted', async () => {
    const failures = authFailures(LIMITS);
    for (const _ of Array.from({ length: 3 })) {
      await failures
        .guarding(KEYS, () => Promise.reject(new PlanNotFound('p')))
        .catch(() => undefined);
    }

    await expect(failures.guarding(KEYS, () => Promise.resolve('user-1'))).resolves.toBe('user-1');
  });

  test('Given an email past the limit, when the window has passed, then the right password passes again', async () => {
    vi.useFakeTimers({ now: AT });
    try {
      const failures = await failingPasswords(3);
      vi.setSystemTime(AT + WINDOW_MS + 1);

      await expect(failures.guarding(KEYS, () => Promise.resolve('user-1'))).resolves.toBe(
        'user-1',
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('AuthFailuresService.guarding, attempts sent at once (D115)', () => {
  test('Given twice the limit of wrong passwords sent at once on one email, when they are checked, then only as many as the limit are checked and the others are refused TOO_MANY_ATTEMPTS', async () => {
    const failures = authFailures(LIMITS);
    let checked = 0;
    const slowWrong = async () => {
      checked += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new SignInRefused();
    };

    const results = await Promise.allSettled(
      Array.from({ length: 2 * LIMITS.authFailures }, (_, index) =>
        failures.guarding(
          guarded([`password:198.51.100.${index}`, 'password:account:ada@example.com']),
          slowWrong,
        ),
      ),
    );

    expect(checked).toBe(LIMITS.authFailures);
    expect(
      results.filter(
        (result) => result.status === 'rejected' && result.reason instanceof TooManyAttempts,
      ),
    ).toHaveLength(LIMITS.authFailures);
  });

  test('Given more right passwords than the limit, one after the other, when they are checked, then each is given back: none counts toward the limit', async () => {
    const failures = authFailures(LIMITS);
    const keys = guarded(['password:203.0.113.7', 'password:account:ada@example.com']);
    for (const _ of Array.from({ length: 2 * LIMITS.authFailures })) {
      await failures.guarding(keys, () => Promise.resolve('user-1'));
    }

    await expect(failures.guarding(keys, () => Promise.resolve('user-1'))).resolves.toBe('user-1');
  });

  test('Given attempts in flight up to the limit, when one more is sent before they end, then it is refused: an attempt counts until its check says it was no failure', async () => {
    const failures = authFailures(LIMITS);
    const keys = guarded(['password:203.0.113.7', 'password:account:ada@example.com']);
    const pending = Array.from({ length: LIMITS.authFailures }, () =>
      failures.guarding(
        keys,
        () => new Promise((resolve) => setTimeout(() => resolve('user-1'), 5)),
      ),
    );

    await expect(failures.guarding(keys, () => Promise.resolve('user-1'))).rejects.toBeInstanceOf(
      TooManyAttempts,
    );
    await Promise.all(pending);
    await expect(failures.guarding(keys, () => Promise.resolve('user-1'))).resolves.toBe('user-1');
  });
});

describe("AuthFailuresService.guarding, a super admin's email", () => {
  const strict = (key: string): GuardedKey => ({ key, strictness: 'strict' });
  const ROOT = 'password:account:root@acme.example';

  test('Given wrong passwords of a super admin from many addresses, when they reach 5, then the right one is refused, and stays so past the standard window until 30 minutes have passed', async () => {
    vi.useFakeTimers({ now: AT });
    try {
      const failures = authFailures({ authFailures: 10, authWindowMinutes: 10 });
      for (const index of Array.from({ length: 5 }, (_, at) => at)) {
        await failures
          .guarding([standard(`password:198.51.100.${index}`), strict(ROOT)], () =>
            Promise.reject(new SignInRefused()),
          )
          .catch(() => undefined);
      }
      const rightOne = () =>
        failures.guarding([standard('password:203.0.113.9'), strict(ROOT)], () =>
          Promise.resolve('root'),
        );

      await expect(rightOne()).rejects.toBeInstanceOf(TooManyAttempts);
      vi.setSystemTime(AT + 10 * MINUTE_MS + 1);
      await expect(rightOne()).rejects.toBeInstanceOf(TooManyAttempts);
      vi.setSystemTime(AT + 30 * MINUTE_MS + 1);
      await expect(rightOne()).resolves.toBe('root');
    } finally {
      vi.useRealTimers();
    }
  });
});
