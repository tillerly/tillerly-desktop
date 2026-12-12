import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';

// `ErrorUtils.kindOf`, what a log says of an error: its class and its code, never its message — an
// SMTP refusal naming the address, an error with no code, a numeric code, a string thrown, nothing.
const errors = new ErrorUtils();

class SmtpRefusal extends Error {
  readonly code = 'EENVELOPE';
  readonly responseCode = 550;
}

describe('ErrorUtils.kindOf', () => {
  test('Given an SMTP refusal whose message names the address, when its kind is read, then it is its class and its code, never its message', () => {
    const kind = errors.kindOf(new SmtpRefusal('all recipients were rejected: <ada@acme.example>'));

    expect(kind).toBe('Error EENVELOPE');
    expect(kind).not.toContain('acme');
  });

  test.each([
    ['an error with no code', new TypeError('a secret 123456'), 'TypeError'],
    ['a numeric code', Object.freeze({ name: 'PrismaError', code: 42 }), 'PrismaError 42'],
    ['a string thrown', 'the code is 123456', 'Error'],
    ['nothing', undefined, 'Error'],
  ])('Given %s, when its kind is read, then it says no more than %j', (_case, error, kind) => {
    expect(errors.kindOf(error)).toBe(kind);
  });
});
