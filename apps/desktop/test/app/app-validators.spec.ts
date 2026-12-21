import { describe, expect, test } from 'vitest';
import {
  machineChangeSchema,
  notWholeHomePathSchema,
  startNeutralNameSchema,
  unrecordedNameSchema,
} from '../../src/bridge/bridge.validators';
import { secondInstanceSchema } from '../../src/app/runner-app.validators';

// What the dashboard's page may ask to change of the machine (D206), read in the main process: a renderer is
// untrusted, the values are given to what runs the sessions, and a path is confirmed by its name.
const setting = (name: string, value = 'x') =>
  machineChangeSchema.safeParse({ kind: 'set_variable', name, value }).success;
const removing = (name: string) =>
  machineChangeSchema.safeParse({ kind: 'remove_variable', name }).success;
const caching = (path: string) =>
  machineChangeSchema.safeParse({ kind: 'add_cache', path }).success;

describe('the variables the page may change', () => {
  test.each(['GCP_PROJECT', 'HTTPS_PROXY', 'SSL_CERT_FILE', 'NODE_EXTRA_OPTS'])(
    'Given %s, when it is set, then it is taken',
    (name) => {
      expect(setting(name)).toBe(true);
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
    'BASH_ENV',
    'ZDOTDIR',
    'PYTHONSTARTUP',
    'PERL5OPT',
    'RUBYOPT',
    'JAVA_TOOL_OPTIONS',
    'ENV',
    'PYTHONPATH',
    'PERL5LIB',
    'RUBYLIB',
    '_JAVA_OPTIONS',
    'JDK_JAVA_OPTIONS',
    '1NAME',
  ])(
    'Given %s, which the service records itself, changes how a command runs or is no name, when it is set or removed, then it is refused',
    (name) => {
      expect([setting(name), removing(name)]).toEqual([false, false]);
    },
  );

  test.each([
    ['PATH', [false, true]],
    ['TILLERLY_DATA_DIR', [false, true]],
    ['NODE_OPTIONS', [true, false]],
    ['DYLD_INSERT_LIBRARIES', [true, false]],
    ['GCP_PROJECT', [true, true]],
  ])(
    'Given %s, then each reason holds or refuses it apart — the service records it, it changes how a command starts — so that the page says which',
    (name, held) => {
      expect([
        unrecordedNameSchema.safeParse(name).success,
        startNeutralNameSchema.safeParse(name).success,
      ]).toEqual(held);
    },
  );

  test('Given a value with a line break, when it is set, then it is refused', () => {
    expect(setting('GCP_PROJECT', 'a\nb')).toBe(false);
  });
});

describe('the paths the page may send', () => {
  test.each(['/opt/acme', '~/.cargo/registry'])('Given %s, then it is taken', (path) => {
    expect(caching(path)).toBe(true);
  });

  test.each([
    ['a relative one', 'acme'],
    ['the home itself, with no folder', '~/'],
    ['the home, as ~', '~'],
    ['the root', '/'],
    ['a line break, which would write another line in the dialog', '/opt/acme\n/etc'],
    ['a character that turns the text around it', '/opt/\u202eacme'],
  ])('Given %s, then it is refused', (_case, path) => {
    expect(caching(path)).toBe(false);
  });
});

describe('the home or the root typed whole, which no list of the sandbox takes (D227)', () => {
  test.each(['~', '~/', '/', '//', ' ~/ '])('Given %s, then it is the home or the root', (path) => {
    expect(notWholeHomePathSchema.safeParse(path).success).toBe(false);
  });

  test.each(['~/.cargo', '/opt', '~x', 'acme'])(
    'Given %s, then it is not: another rule says whether it is a path',
    (path) => {
      expect(notWholeHomePathSchema.safeParse(path).success).toBe(true);
    },
  );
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
