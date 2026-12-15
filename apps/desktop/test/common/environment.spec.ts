import { describe, expect, test } from 'vitest';
import { EnvironmentUtils } from '../../src/common/utils/environment.utils';

// EnvironmentUtils: an environment built without some names and prefixes, or of a few names only,
// the environment given left untouched.

const environment = new EnvironmentUtils();

describe('EnvironmentUtils.only', () => {
  test('Given an environment, when it is built of a few names, then only those are kept, the environment given untouched', () => {
    const env = { PATH: '/bin', DISPLAY: ':0', ANTHROPIC_API_KEY: 'sk-x', HOME: '/home/dev' };

    expect(environment.only(env, ['PATH', 'DISPLAY', 'XAUTHORITY'])).toStrictEqual({
      PATH: '/bin',
      DISPLAY: ':0',
    });
    expect(env.ANTHROPIC_API_KEY).toBe('sk-x');
  });
});
