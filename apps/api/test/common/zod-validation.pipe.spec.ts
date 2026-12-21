import { describe, expect, test } from 'vitest';
import type { z } from 'zod';
import { RequestRejected } from '../../src/common/common.errors';
import { calendarDaySchema } from '../../src/common/common.validators';
import { ZodValidationPipe } from '../../src/common/pipes/zod-validation.pipe';
import { oneTimeCodeSchema } from '../../src/one-time-codes/one-time-codes.validators';
import {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
} from '../../src/policies/policies.validators';
import { desktopClientSchema } from '../../src/sign-ins/sign-ins.validators';

// What the pipe answers a value its schema refuses: 400 REQUEST_REJECTED saying the field and its
// rule in words, never the regular expression the rule is written as, nor the value received.
const refusalOf = (schema: z.ZodType, value: unknown): RequestRejected => {
  try {
    new ZodValidationPipe(schema).transform(value);
  } catch (error) {
    if (error instanceof RequestRejected) return error;
  }
  throw new Error('The pipe let the value through');
};

describe('ZodValidationPipe', () => {
  test.each(['abc', '2026-13-45', '2026-02-30'])(
    'Given %s for a day, when it is read, then it is refused 400, never a failure of the service',
    (day) => {
      expect(refusalOf(calendarDaySchema, day).answer().code).toBe('REQUEST_REJECTED');
    },
  );

  test('Given a text of no day, when it is read, then it is refused for its form alone: never also as a day the calendar lacks', () => {
    expect(refusalOf(calendarDaySchema, 'abc').answer()).toMatchObject({
      issues: [{ path: '', message: 'a day written as 2026-11-19' }],
    });
  });

  test('Given a destination whose host is no host, when it is refused, then the message says the field and its rule in words, as the issue does', () => {
    const refusal = refusalOf(addPolicyRuleBodySchema, {
      kind: 'destination',
      host: 'evil host!',
      port: 443,
      agents: ['resolver'],
    });

    expect(refusal.answer()).toEqual({
      code: 'REQUEST_REJECTED',
      message:
        '✖ a host name in lower case, *. first for every name below it, or an IPv4 address\n  → at host',
      issues: [
        {
          path: 'host',
          message:
            'a host name in lower case, *. first for every name below it, or an IPv4 address',
        },
      ],
    });
  });

  test.each([
    {
      rule: "a command rule's words",
      schema: addPolicyRuleBodySchema,
      value: { kind: 'command', command: 'rm -rf $(secret-value)', agents: ['resolver'] },
    },
    {
      rule: "a command secret's variable",
      schema: addCommandSecretBodySchema,
      value: { variable: 'secret-value', command: 'op read x', agents: ['resolver'] },
    },
    { rule: 'a day', schema: calendarDaySchema, value: '19/11/secret-value' },
    { rule: 'a one-time code', schema: oneTimeCodeSchema, value: 'secret-value' },
    { rule: "Tillerly Desktop's client", schema: desktopClientSchema, value: 'secret-value/1' },
  ])(
    'Given $rule written against its pattern, when it is refused, then the answer reads no pattern and no value received',
    ({ schema, value }) => {
      const answer = JSON.stringify(refusalOf(schema, value).answer());

      expect(answer).not.toMatch(/pattern|\/\^/);
      expect(answer).not.toContain('secret-value');
    },
  );
});
