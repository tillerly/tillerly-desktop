import { describe, expect, test } from 'vitest';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { ControlPlaneBodyUtils } from '../../src/control-plane/utils/control-plane-body.utils';

// Proves ControlPlaneBodyUtils: what the Runner sends the API holds no null character (U+0000), which
// the API refuses in any text, in a text however deep, every other value as it was; and a refusal of
// the API read from its body, none from a body of another shape.
const bodies = new ControlPlaneBodyUtils(new JsonUtils());

describe('ControlPlaneBodyUtils.sentOf', () => {
  test('Given texts holding a null character at any depth, when the body is sent, then each arrives without it, and the numbers, booleans and nulls as they were', () => {
    const body = {
      lines: [{ seq: 1, kind: 'stderr', message: '\u0000a\u0000b' }],
      result: { summary: 'done\u0000', costUsd: 0.5, ok: true, conversation: null },
    };

    expect(JSON.parse(bodies.sentOf(body))).toEqual({
      lines: [{ seq: 1, kind: 'stderr', message: 'ab' }],
      result: { summary: 'done', costUsd: 0.5, ok: true, conversation: null },
    });
  });

  test('Given a body without one, when it is sent, then it is its JSON as it was', () => {
    const body = { name: 'bea-mac', text: '\\u0000 written out' };

    expect(bodies.sentOf(body)).toBe(JSON.stringify(body));
  });
});

describe('ControlPlaneBodyUtils.refusalOf', () => {
  test("Given the API's refusal, when it is read, then it is its code and message; a proxy's page or no body is none", () => {
    expect(bodies.refusalOf('{"code":"RUNNER_REVOKED","message":"Revoked"}')).toEqual({
      code: 'RUNNER_REVOKED',
      message: 'Revoked',
    });
    expect(bodies.refusalOf('<html>Bad gateway</html>')).toBeNull();
    expect(bodies.refusalOf('')).toBeNull();
  });
});
