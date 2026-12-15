import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { JsonUtils } from '../../src/common/utils/json.utils';

// JsonUtils.parseText: JSON of the schema's shape parsed; a text that is not JSON, JSON of another
// shape, or no text answered null, never throwing what it read.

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
