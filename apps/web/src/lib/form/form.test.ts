import { z } from 'zod';
import { describe, expect, test } from 'vitest';
import { LAST_SEGMENT, oneOf, optionOf, parseWith, soleOptionOf } from './form';

// The form helpers: `soleOptionOf` takes the one option of a list of one; `parseWith` answers the
// body a schema accepts, or the refused fields named by the first or the last segment of their
// path; `oneOf` and `optionOf` read a value of a list, else none or the current one, never a throw.
describe('soleOptionOf', () => {
  test('Given a list of one, when the form asks, then it takes that one; with none or several there is a choice', () => {
    expect([soleOptionOf(['jira']), soleOptionOf([]), soleOptionOf(['jira', 'linear'])]).toEqual([
      'jira',
      null,
      null,
    ]);
  });
});

describe('parseWith', () => {
  const schema = z.object({
    name: z.string().min(1),
    triage: z.object({ everyHours: z.number().min(1) }),
  });

  test('Given a body the schema accepts, when it is parsed, then it is the body to send', () => {
    expect(parseWith(schema, { name: 'checkout', triage: { everyHours: 6 } })).toEqual({
      ok: true,
      body: { name: 'checkout', triage: { everyHours: 6 } },
    });
  });

  test('Given a flat body refused, when it is parsed, then each refused field is named by the first segment of its path', () => {
    expect(parseWith(schema, { name: '', triage: { everyHours: 0 } })).toEqual({
      ok: false,
      invalid: new Set(['name', 'triage']),
    });
  });

  test('Given a nested body refused, when it is parsed by the last segment, then the refused field is the input named after it', () => {
    expect(
      parseWith(schema, { name: 'checkout', triage: { everyHours: 0 } }, LAST_SEGMENT),
    ).toEqual({ ok: false, invalid: new Set(['everyHours']) });
  });
});

describe('oneOf and optionOf', () => {
  const MODES = ['off', 'every'] as const;

  test('Given a value of the list, when it is read, then it is that value', () => {
    expect(oneOf(MODES, 'every')).toBe('every');
    expect(optionOf(MODES, 'every', 'off')).toBe('every');
  });

  test('Given a value the list does not hold, or none, when it is read, then it is none, or the current one — never a throw', () => {
    expect([oneOf(MODES, 'weekly'), oneOf(MODES, null), oneOf(MODES, '')]).toEqual([
      null,
      null,
      null,
    ]);
    expect(optionOf(MODES, 'weekly', 'off')).toBe('off');
  });
});
