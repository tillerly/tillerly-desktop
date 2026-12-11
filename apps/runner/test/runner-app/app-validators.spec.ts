import { describe, expect, test } from 'vitest';
import {
  environmentChangeSchema,
  secondInstanceSchema,
} from '../../src/runner-app/runner-app.validators';

// What the window may ask to change of the sessions' environment, read in the main process: a
// renderer is untrusted, and the values are given to the Runner's command in its environment.
describe('the variables the window may change', () => {
  test.each(['GCP_PROJECT', 'HTTPS_PROXY', 'NODE_EXTRA_OPTS'])(
    'Given %s, when it is set, then it is taken',
    (name) => {
      expect(
        environmentChangeSchema.safeParse({ set: [{ name, value: 'x' }], unset: [] }).success,
      ).toBe(true);
    },
  );

  test.each([
    'PATH',
    'LANG',
    'TILLERLY_DATA_DIR',
    'NODE_OPTIONS',
    'DYLD_INSERT_LIBRARIES',
    'LD_PRELOAD',
    'ELECTRON_RUN_AS_NODE',
    'npm_config_prefix',
  ])(
    'Given %s, which the service records itself or which changes how the command runs, when it is set or unset, then it is refused',
    (name) => {
      expect(
        environmentChangeSchema.safeParse({ set: [{ name, value: 'x' }], unset: [] }).success,
      ).toBe(false);
      expect(environmentChangeSchema.safeParse({ set: [], unset: [name] }).success).toBe(false);
    },
  );

  test('Given a value with a line break, when it is set, then it is refused', () => {
    expect(
      environmentChangeSchema.safeParse({
        set: [{ name: 'GCP_PROJECT', value: 'a\nb' }],
        unset: [],
      }).success,
    ).toBe(false);
  });
});

describe('what a later start of the app tells the one that runs', () => {
  const NOTHING = { url: null, link: null };

  test('Given the control plane and the link it was given, or none, when it is read, then it is those (an app of 0.5.1 telling its url alone, no link)', () => {
    expect(
      secondInstanceSchema.parse({
        url: 'https://tillerly.acme.example',
        link: 'tillerly://join#token-1',
      }),
    ).toEqual({ url: 'https://tillerly.acme.example', link: 'tillerly://join#token-1' });
    expect(secondInstanceSchema.parse({ url: 'https://tillerly.acme.example' })).toEqual({
      url: 'https://tillerly.acme.example',
      link: null,
    });
    expect(secondInstanceSchema.parse(NOTHING)).toEqual(NOTHING);
  });

  test('Given anything else — another process wrote it —, when it is read, then it names no control plane and no link', () => {
    expect(secondInstanceSchema.parse('rm -rf')).toEqual(NOTHING);
    expect(secondInstanceSchema.parse({ url: 'file:///etc/passwd' })).toEqual(NOTHING);
    expect(secondInstanceSchema.parse(undefined)).toEqual(NOTHING);
    expect(secondInstanceSchema.parse({ url: null, link: 'https://evil.example' })).toEqual(
      NOTHING,
    );
  });
});
