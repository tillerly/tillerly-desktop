import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { JsonUtils } from '../../src/common/utils/json.utils';

// Proves the JSON readers of `JsonUtils`: `parseText` gives the value of a text of the shape, and
// null — never throwing what it read — for a text that is not JSON, of another shape or none;
// `parseValue` gives a `jsonb` value of the shape, else the fallback.
const json = new JsonUtils();
const schema = z.object({ token: z.string() });

describe('JsonUtils.parseText', () => {
  test('Given JSON of the shape, when it is parsed, then it returns the value', () => {
    expect(json.parseText({ text: '{"token":"abc"}', schema })).toEqual({ token: 'abc' });
  });

  test('Given a text that is not JSON, when it is parsed, then it returns null without throwing what it read', () => {
    // given
    const text = 'abcSECRETxyz';

    // when
    const value = json.parseText({ text, schema });

    // then
    expect(value).toBeNull();
  });

  test('Given JSON of another shape, when it is parsed, then it returns null', () => {
    expect(json.parseText({ text: '{"token":42}', schema })).toBeNull();
  });

  test('Given no text, when it is parsed, then it returns null', () => {
    expect(json.parseText({ text: null, schema })).toBeNull();
  });
});

describe('JsonUtils.parseValue', () => {
  test('Given a jsonb value of the shape, when it is parsed, then it returns the value', () => {
    expect(json.parseValue({ value: { token: 'abc' }, schema, fallback: null })).toEqual({
      token: 'abc',
    });
  });

  test('Given a value of another shape, or none, when it is parsed, then it returns the fallback', () => {
    expect(json.parseValue({ value: { token: 42 }, schema, fallback: null })).toBeNull();
    expect(json.parseValue({ value: null, schema, fallback: null })).toBeNull();
  });
});
