import { z } from 'zod';
import { afterEach, describe, expect, test } from 'vitest';
import { maxLengthOf } from './bounds';
import { focusFirstInvalid, optionOf, parseWith } from './form';

// The control panel's forms, checked by the contract's schema before anything is sent.

const schema = z.object({ name: z.string().min(1).max(5), role: z.enum(['admin', 'member']) });

afterEach(() => {
  document.body.replaceChildren();
});

describe('parseWith', () => {
  test('Given values the schema accepts, then the body is what it parsed', () => {
    expect(parseWith(schema, { name: 'Acme', role: 'admin' })).toEqual({
      ok: true,
      body: { name: 'Acme', role: 'admin' },
    });
  });

  test('Given values it refuses, then the fields it names, by their first segment', () => {
    const result = parseWith(schema, { name: '', role: 'owner' });

    expect(result.ok).toBe(false);
    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['name', 'role']);
  });
});

describe('optionOf', () => {
  test('Given a value of the list, then it; given another, the current one', () => {
    expect(optionOf(['admin', 'member'], 'member', 'admin')).toBe('member');
    expect(optionOf(['admin', 'member'], 'owner', 'admin')).toBe('admin');
  });
});

describe('focusFirstInvalid', () => {
  test('Given fields refused, then the first one named takes the focus', () => {
    document.body.innerHTML = '<input name="name" /><input name="role" />';

    focusFirstInvalid(document.body, new Set(['role', 'name']));

    expect(document.activeElement?.getAttribute('name')).toBe('role');
  });
});

describe('maxLengthOf', () => {
  test('Given a schema with a maximum, then that bound; with none, no bound', () => {
    expect(maxLengthOf(z.string().max(80))).toEqual({ max: 80 });
    expect(maxLengthOf(z.string())).toEqual({ max: Number.POSITIVE_INFINITY });
  });
});
