import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { loadAppConfig } from '../../src/config/app-config';
import { KeychainSecretsUtils } from '../../src/config/utils/keychain-secrets.utils';
import { MemoryKeychain, UntouchedKeychain } from './keychain-doubles';
import type { KeychainAccount } from '../../src/config/config.types';
import {
  CREDENTIALS_KEY_FILE,
  DASHBOARD_DEV_PORT,
  DATABASE_POOL_SIZE_DEFAULT,
  DEFAULT_DEV_MAIL_FROM,
  DEFAULT_DEV_USER_EMAIL,
  RATE_LIMIT_DEFAULTS,
} from '../../src/config/config.constants';
import {
  TEST_CREDENTIALS_KEY,
  TEST_DEV_PASSWORD,
  TEST_PLATFORM_TOKEN,
  TEST_SMTP_URL,
  TEST_TOKEN_KEY,
} from '../common/test-config';
import { TRUSTED_PROXY } from '../../src/common/common.constants';

// loadAppConfig over the variables of each environment: the development user, the public URL, the
// trusted proxy and the dashboard's ports, the keys, the platform token, the database and its pool,
// the rate limits, the development password, the sign-in's cookie and the mailer — what refuses to
// start, naming its variable —; and on a person's machine the secrets from the keychain (D184),
// made at the first start, the environment's never read.

// The variables a test sets, put back as they were after it: TILLERLY_TOKEN_KEY, TILLERLY_PLATFORM_TOKEN,
// TILLERLY_CREDENTIALS_KEY, TILLERLY_DEV_PASSWORD and TILLERLY_SMTP_URL are vitest.config.mts's.
// DATABASE_URL names a database no test opens: the configuration only reads it.
const NAMES = [
  'TILLERLY_ENV',
  'TILLERLY_SECRETS',
  'TILLERLY_DATABASE_SOCKET',
  'TILLERLY_DEV_USER_EMAIL',
  'TILLERLY_DEV_PASSWORD',
  'TILLERLY_PUBLIC_URL',
  'TILLERLY_TOKEN_KEY',
  'TILLERLY_PLATFORM_TOKEN',
  'TILLERLY_CREDENTIALS_KEY',
  'DATABASE_URL',
  'TILLERLY_SMTP_URL',
  'TILLERLY_MAIL_FROM',
  'TILLERLY_DATABASE_POOL_SIZE',
  'TILLERLY_PORT',
  'TILLERLY_DASHBOARD_PORT',
  'TILLERLY_RATE_LIMIT_PER_MINUTE',
  'TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE',
  'TILLERLY_RATE_LIMIT_AUTH_FAILURES',
  'TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES',
] as const;
type Variables = Partial<Record<(typeof NAMES)[number], string>>;

const saved: Variables = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]));

const setEnvironment = (variables: Variables): void => {
  NAMES.forEach((name) => {
    process.env[name] = variables[name];
    if (variables[name] === undefined) delete process.env[name];
  });
};

const DATABASE_URL = 'postgresql://atw:the-password@127.0.0.1:5432/atw';

// The configuration as ConfigModule reads it, its secrets the environment's: the keychain never asked.
const loaded = () => loadAppConfig(new KeychainSecretsUtils(new UntouchedKeychain()));

// The configuration read with these variables, and the test key, platform token, key of the stored
// credentials, developer's password and database unless they name others.
const withEnvironment = (variables: Variables) => {
  setEnvironment({
    TILLERLY_TOKEN_KEY: saved.TILLERLY_TOKEN_KEY,
    TILLERLY_PLATFORM_TOKEN: saved.TILLERLY_PLATFORM_TOKEN,
    TILLERLY_CREDENTIALS_KEY: saved.TILLERLY_CREDENTIALS_KEY,
    TILLERLY_DEV_PASSWORD: saved.TILLERLY_DEV_PASSWORD,
    DATABASE_URL,
    TILLERLY_SMTP_URL: saved.TILLERLY_SMTP_URL,
    TILLERLY_MAIL_FROM: MAIL_FROM,
    ...variables,
  });
  return loaded();
};

// Who the emails are from, required online: the tests about something else name it.
const MAIL_FROM = 'Tillerly <no-reply@acme.example>';

// Production needs its public URL (D93): the tests about something else name one.
const ONLINE = 'https://tillerly.acme.example';

afterEach(() => setEnvironment(saved));

describe('loadAppConfig, the environment', () => {
  test('Given TILLERLY_ENV=development, when the configuration is read, then it is development', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).environment).toBe('development');
  });

  test.each([
    ['no TILLERLY_ENV', undefined],
    ['an unknown TILLERLY_ENV', 'staging'],
  ])('Given %s, when the configuration is read, then it is production', (_case, env) => {
    expect(withEnvironment({ TILLERLY_ENV: env, TILLERLY_PUBLIC_URL: ONLINE }).environment).toBe(
      'production',
    );
  });

  test('Given no TILLERLY_DEV_USER_EMAIL, when the configuration is read, then the development user is the default one', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).devUserEmail).toBe(
      DEFAULT_DEV_USER_EMAIL,
    );
  });

  test.each([
    ['empty', ''],
    ['blank', '  '],
  ])(
    'Given a TILLERLY_DEV_USER_EMAIL set but %s, when the configuration is read, then the development user is the default one',
    (_case, email) => {
      expect(
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DEV_USER_EMAIL: email })
          .devUserEmail,
      ).toBe(DEFAULT_DEV_USER_EMAIL);
    },
  );

  test('Given TILLERLY_DEV_USER_EMAIL, when the configuration is read, then the development user is that email', () => {
    expect(
      withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DEV_USER_EMAIL: 'ada@example.com' })
        .devUserEmail,
    ).toBe('ada@example.com');
  });

  test('Given TILLERLY_DEV_USER_EMAIL with capitals and spaces, when the configuration is read, then the development user is that email trimmed and in lower case', () => {
    expect(
      withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DEV_USER_EMAIL: ' Ada@Example.COM ' })
        .devUserEmail,
    ).toBe('ada@example.com');
  });

  test('Given a TILLERLY_DEV_USER_EMAIL that is no email, when the configuration is read, then it is refused', () => {
    expect(() =>
      withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DEV_USER_EMAIL: 'ada' }),
    ).toThrow();
  });

  test('Given a TILLERLY_DEV_USER_EMAIL that is no email outside development (npm start), when the configuration is read, then it is not read and nothing stops', () => {
    expect(
      withEnvironment({ TILLERLY_PUBLIC_URL: ONLINE, TILLERLY_DEV_USER_EMAIL: 'ada' }).devUserEmail,
    ).toBe(DEFAULT_DEV_USER_EMAIL);
  });
});

describe('loadAppConfig, the public URL (D93, D106)', () => {
  test("Given development without TILLERLY_PUBLIC_URL, when the configuration is read, then the links open Vite's dashboard and no host is denied to a session (D94)", () => {
    const config = withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_PORT: '4100' });

    expect(config.dashboardUrl).toBe(`http://127.0.0.1:${DASHBOARD_DEV_PORT}`);
    expect(config.publicHosts).toEqual([]);
  });

  test("Given development without TILLERLY_PUBLIC_URL, when the configuration is read, then a Runner is started with the API's own port, not Vite's (D77)", () => {
    expect(
      withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_PORT: '4123' }).controlPlaneUrl,
    ).toBe('http://127.0.0.1:4123');
  });

  test('Given TILLERLY_PUBLIC_URL, when the configuration is read, then a Runner is started with that origin (D77)', () => {
    expect(withEnvironment({ TILLERLY_PUBLIC_URL: `${ONLINE}/` }).controlPlaneUrl).toBe(ONLINE);
  });

  test('Given TILLERLY_PUBLIC_URL, when the configuration is read, then the dashboard is that origin, and its name a host a confined session never reaches (D94)', () => {
    const config = withEnvironment({ TILLERLY_PUBLIC_URL: `${ONLINE}/` });

    expect(config.dashboardUrl).toBe(ONLINE);
    expect(config.publicHosts).toEqual(['tillerly.acme.example']);
  });

  test('Given production without TILLERLY_PUBLIC_URL, when the configuration is read, then it refuses to start, naming the variable: nothing would serve the dashboard', () => {
    expect(() => withEnvironment({})).toThrow(/TILLERLY_PUBLIC_URL/);
  });

  test.each([
    ['an http URL of another machine', 'http://tillerly.acme.example'],
    ['a path', 'https://tillerly.acme.example/atw'],
    ['a query', 'https://tillerly.acme.example?x=1'],
    ['no URL', 'tillerly.acme.example'],
    ['another scheme', 'ftp://tillerly.acme.example'],
    ['a password', 'https://:secret@tillerly.acme.example'],
    ['an IPv6 address, which no sandbox denies by name', 'https://[2001:db8::1]'],
  ])(
    'Given %s as TILLERLY_PUBLIC_URL, when the configuration is read, then it is refused',
    (_case, url) => {
      expect(() => withEnvironment({ TILLERLY_PUBLIC_URL: url })).toThrow(/TILLERLY_PUBLIC_URL/);
    },
  );

  test.each([
    ['https with a port', 'https://tillerly.acme.example:8443'],
    ['http on 127.0.0.1, a proxy tried on this machine', 'http://127.0.0.1:8080'],
    ['http on localhost', 'http://localhost:8080'],
  ])(
    'Given %s as TILLERLY_PUBLIC_URL, when the configuration is read, then it is that origin',
    (_case, url) => {
      expect(withEnvironment({ TILLERLY_PUBLIC_URL: url }).dashboardUrl).toBe(url);
    },
  );
});

describe("loadAppConfig, the public URL and the API's own port (D106)", () => {
  test.each([
    ['127.0.0.1', 'http://127.0.0.1:4100'],
    ['localhost', 'http://localhost:4100'],
  ])(
    "Given TILLERLY_PUBLIC_URL on %s at TILLERLY_PORT, which would make the API's own port the dashboard's origin, when the configuration is read, then it is refused",
    (_case, url) => {
      expect(() =>
        withEnvironment({
          TILLERLY_ENV: 'development',
          TILLERLY_PORT: '4100',
          TILLERLY_PUBLIC_URL: url,
        }),
      ).toThrow(/TILLERLY_PORT/);
    },
  );

  test("Given TILLERLY_PUBLIC_URL on this machine at another port than the API's, as a proxy tried here, when the configuration is read, then it is that origin, and the loopback is denied to no session: it would deny the session's own servers", () => {
    const config = withEnvironment({
      TILLERLY_PORT: '4100',
      TILLERLY_PUBLIC_URL: 'http://127.0.0.1:8080',
    });

    expect(config.dashboardUrl).toBe('http://127.0.0.1:8080');
    expect(config.publicHosts).toEqual([]);
  });
});

describe('loadAppConfig, the proxy trusted and the ports of the dashboard (D93, D106)', () => {
  test("Given development without TILLERLY_PUBLIC_URL, when the configuration is read, then no proxy is trusted and Vite's port is the dashboard's", () => {
    const config = withEnvironment({ TILLERLY_ENV: 'development' });

    expect(config.trustProxy).toBe(false);
    expect(config.dashboardDevPorts).toEqual([DASHBOARD_DEV_PORT]);
  });

  test("Given development with TILLERLY_PUBLIC_URL, a proxy tried, when the configuration is read, then the proxy on loopback is trusted and Vite's port is still the dashboard's", () => {
    const config = withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_PUBLIC_URL: ONLINE });

    expect(config.trustProxy).toBe(TRUSTED_PROXY);
    expect(config.dashboardDevPorts).toEqual([DASHBOARD_DEV_PORT]);
  });

  test("Given development with TILLERLY_DASHBOARD_PORT, as the end-to-end tests' stack starts it, when the configuration is read, then that port is the dashboard's, and 5173 is not (D131)", () => {
    const config = withEnvironment({
      TILLERLY_ENV: 'development',
      TILLERLY_DASHBOARD_PORT: '4191',
    });

    expect(config.dashboardDevPorts).toEqual([4191]);
    expect(config.dashboardUrl).toBe('http://127.0.0.1:4191');
  });

  test("Given production with TILLERLY_DASHBOARD_PORT, when the configuration is read, then no port of this machine is the dashboard's", () => {
    const config = withEnvironment({
      TILLERLY_PUBLIC_URL: ONLINE,
      TILLERLY_DASHBOARD_PORT: '4191',
    });

    expect(config.dashboardDevPorts).toEqual([]);
  });

  test("Given production, when the configuration is read, then the proxy on loopback is trusted and Vite's port is no dashboard's", () => {
    const config = withEnvironment({ TILLERLY_PUBLIC_URL: ONLINE });

    expect(config.trustProxy).toBe(TRUSTED_PROXY);
    expect(config.dashboardDevPorts).toEqual([]);
  });
});

describe('loadAppConfig, the public URL written with its default port', () => {
  test('Given https://<name>:443 as TILLERLY_PUBLIC_URL, when the configuration is read, then it is that origin, the port dropped as browsers send it', () => {
    expect(withEnvironment({ TILLERLY_PUBLIC_URL: `${ONLINE}:443` }).dashboardUrl).toBe(ONLINE);
  });
});

describe('loadAppConfig, a variable set but empty', () => {
  test.each([
    ['empty', ''],
    ['blank', '  '],
  ])(
    'Given TILLERLY_PUBLIC_URL and a rate limit set but %s, as an uncommented line of .env.example leaves them, when the configuration is read in development, then both are unset',
    (_case, value) => {
      const config = withEnvironment({
        TILLERLY_ENV: 'development',
        TILLERLY_PUBLIC_URL: value,
        TILLERLY_RATE_LIMIT_PER_MINUTE: value,
      });

      expect(config.dashboardUrl).toBe(`http://127.0.0.1:${DASHBOARD_DEV_PORT}`);
      expect(config.rateLimits.perMinute).toBe(RATE_LIMIT_DEFAULTS.perMinute);
    },
  );

  test('Given TILLERLY_PUBLIC_URL set but empty in production, when the configuration is read, then it is refused as missing', () => {
    expect(() => withEnvironment({ TILLERLY_PUBLIC_URL: '' })).toThrow(/TILLERLY_PUBLIC_URL/);
  });
});

describe('loadAppConfig, the key of the hashes (D95)', () => {
  test('Given TILLERLY_TOKEN_KEY, when the configuration is read, then the key is its 32 bytes', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).tokenKey.equals(TEST_TOKEN_KEY)).toBe(
      true,
    );
  });

  test.each([
    ['no TILLERLY_TOKEN_KEY, in development too', undefined],
    ['an empty TILLERLY_TOKEN_KEY', ''],
    ['a TILLERLY_TOKEN_KEY of 16 bytes', Buffer.alloc(16, 1).toString('base64')],
    ['a TILLERLY_TOKEN_KEY that is no base64', 'not a key!'],
  ])(
    'Given %s, when the configuration is read, then it refuses to start and says how to make one',
    (_case, key) => {
      setEnvironment({
        TILLERLY_ENV: 'development',
        TILLERLY_TOKEN_KEY: key,
        TILLERLY_PLATFORM_TOKEN: saved.TILLERLY_PLATFORM_TOKEN,
      });

      expect(() => loaded()).toThrow(/openssl rand -base64 32/);
    },
  );
});

describe('loadAppConfig, the key of the stored credentials (D127)', () => {
  test('Given production and TILLERLY_CREDENTIALS_KEY, when the configuration is read, then the key is its 32 bytes, and no file is named', () => {
    const config = withEnvironment({ TILLERLY_PUBLIC_URL: ONLINE });

    expect(config.credentialsKey).toEqual({ kind: 'variable', key: TEST_CREDENTIALS_KEY });
  });

  test('Given development, when the configuration is read, then the key is secret.key of the data directory, and TILLERLY_CREDENTIALS_KEY is not read', () => {
    const config = withEnvironment({
      TILLERLY_ENV: 'development',
      TILLERLY_CREDENTIALS_KEY: 'not a key!',
    });

    expect(config.credentialsKey).toEqual({
      kind: 'file',
      path: join(config.dataDir, CREDENTIALS_KEY_FILE),
    });
  });

  test.each([
    ['no TILLERLY_CREDENTIALS_KEY', undefined],
    ['an empty TILLERLY_CREDENTIALS_KEY', ''],
    ['a TILLERLY_CREDENTIALS_KEY of 16 bytes', Buffer.alloc(16, 5).toString('base64')],
    ['a TILLERLY_CREDENTIALS_KEY that is no base64', 'not a key!'],
  ])(
    'Given production and %s, when the configuration is read, then it refuses to start, says how to make one and never repeats the value',
    (_case, key) => {
      const read = () =>
        withEnvironment({ TILLERLY_PUBLIC_URL: ONLINE, TILLERLY_CREDENTIALS_KEY: key });

      expect(read).toThrow(/TILLERLY_CREDENTIALS_KEY.*openssl rand -base64 32/);
      expect(read).not.toThrow(Buffer.alloc(16, 5).toString('base64'));
    },
  );
});

describe('loadAppConfig, the platform token (D114)', () => {
  test('Given TILLERLY_PLATFORM_TOKEN, when the configuration is read, then the token is kept as written', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).platformToken).toBe(
      TEST_PLATFORM_TOKEN,
    );
  });

  test.each([
    ['no TILLERLY_PLATFORM_TOKEN, in development too', undefined],
    ['an empty TILLERLY_PLATFORM_TOKEN', ''],
    ['a TILLERLY_PLATFORM_TOKEN of 16 bytes', Buffer.alloc(16, 9).toString('base64')],
    ['a TILLERLY_PLATFORM_TOKEN that is no base64', 'not a token!'],
    ['a TILLERLY_PLATFORM_TOKEN equal to TILLERLY_TOKEN_KEY', TEST_TOKEN_KEY.toString('base64')],
  ])(
    'Given %s, when the configuration is read, then it refuses to start, says how to make one and never repeats the value',
    (_case, token) => {
      expect(() =>
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_PLATFORM_TOKEN: token }),
      ).toThrow(
        /TILLERLY_PLATFORM_TOKEN must be 32 random bytes in base64.*openssl rand -base64 32/,
      );
      expect(() =>
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_PLATFORM_TOKEN: token }),
      ).not.toThrow(TEST_TOKEN_KEY.toString('base64'));
    },
  );
});

describe('loadAppConfig, the database (D109, D113)', () => {
  test('Given DATABASE_URL, when the configuration is read, then the service opens that database', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).databaseUrl).toBe(DATABASE_URL);
  });

  test.each([
    ['no DATABASE_URL, in development too', undefined],
    ['an empty DATABASE_URL', ''],
    ['a DATABASE_URL of another engine', 'mysql://atw:the-password@127.0.0.1:3306/atw'],
    ['a DATABASE_URL that is a SQLite file', 'file:/tmp/ai-triage-workflow.db'],
  ])(
    'Given %s, when the configuration is read, then it refuses to start, says where to set it and never repeats the value',
    (_case, url) => {
      setEnvironment({
        TILLERLY_ENV: 'development',
        TILLERLY_TOKEN_KEY: saved.TILLERLY_TOKEN_KEY,
        TILLERLY_PLATFORM_TOKEN: saved.TILLERLY_PLATFORM_TOKEN,
        DATABASE_URL: url,
      });

      expect(() => loaded()).toThrow(/DATABASE_URL must be the PostgreSQL database/);
      expect(() => loaded()).not.toThrow(/the-password/);
    },
  );
});

describe('loadAppConfig, the pool of connections (D122)', () => {
  test('Given no TILLERLY_DATABASE_POOL_SIZE, when the configuration is read, then the pool holds the default', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).databasePoolSize).toBe(
      DATABASE_POOL_SIZE_DEFAULT,
    );
  });

  test('Given TILLERLY_DATABASE_POOL_SIZE, when the configuration is read, then the pool holds that many', () => {
    expect(
      withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DATABASE_POOL_SIZE: '40' })
        .databasePoolSize,
    ).toBe(40);
  });

  test.each(['0', '-3', '2.5', 'many'])(
    'Given TILLERLY_DATABASE_POOL_SIZE=%s, when the configuration is read, then it refuses to start',
    (value) => {
      expect(() =>
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DATABASE_POOL_SIZE: value }),
      ).toThrow(/TILLERLY_DATABASE_POOL_SIZE/);
    },
  );
});

describe('loadAppConfig, the rate limits (D97)', () => {
  test('Given no TILLERLY_RATE_LIMIT_*, when the configuration is read, then the limits are the defaults', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).rateLimits).toEqual(
      RATE_LIMIT_DEFAULTS,
    );
  });

  test('Given each TILLERLY_RATE_LIMIT_*, when the configuration is read, then each limit is its number', () => {
    expect(
      withEnvironment({
        TILLERLY_ENV: 'development',
        TILLERLY_RATE_LIMIT_PER_MINUTE: '300',
        TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE: '30',
        TILLERLY_RATE_LIMIT_AUTH_FAILURES: '5',
        TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES: '15',
      }).rateLimits,
    ).toEqual({ perMinute: 300, pairingPerMinute: 30, authFailures: 5, authWindowMinutes: 15 });
  });

  test.each([
    ['zero', '0'],
    ['a negative number', '-5'],
    ['a fraction', '1.5'],
    ['no number', 'many'],
  ])('Given %s as a limit, when the configuration is read, then it is refused', (_case, value) => {
    expect(() =>
      withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_RATE_LIMIT_PER_MINUTE: value }),
    ).toThrow(/TILLERLY_RATE_LIMIT_PER_MINUTE/);
  });
});

describe("loadAppConfig, the development user's password and the sign-in's cookie (D115)", () => {
  test('Given development, when the configuration is read, then the development user signs in with TILLERLY_DEV_PASSWORD', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).devPassword).toBe(TEST_DEV_PASSWORD);
  });

  test.each([
    ['missing', undefined],
    ['too short', 'short one'],
    ['too long', 'x'.repeat(129)],
  ])(
    'Given development with TILLERLY_DEV_PASSWORD %s, when the configuration is read, then it refuses to start, naming the variable and never its value',
    (_case, password) => {
      expect(() =>
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DEV_PASSWORD: password }),
      ).toThrow(/TILLERLY_DEV_PASSWORD, required in development, must be 12 to 128 characters/);
      expect(() =>
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_DEV_PASSWORD: password }),
      ).not.toThrow(/short one/);
    },
  );

  test('Given production without TILLERLY_DEV_PASSWORD, when the configuration is read, then it starts: nobody is seeded online', () => {
    expect(
      withEnvironment({ TILLERLY_PUBLIC_URL: ONLINE, TILLERLY_DEV_PASSWORD: undefined })
        .devPassword,
    ).toBe('');
  });

  test("Given development without a public URL, when the configuration is read, then the sign-in's cookie is plain: Vite's http://localhost", () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).signInCookie).toEqual({
      name: 'tillerly_sign_in',
      secure: false,
    });
  });

  test("Given a public URL in https, when the configuration is read, then the sign-in's cookie is __Host- and Secure", () => {
    expect(withEnvironment({ TILLERLY_PUBLIC_URL: ONLINE }).signInCookie).toEqual({
      name: '__Host-tillerly_sign_in',
      secure: true,
    });
  });

  describe('the mailer', () => {
    test('Given TILLERLY_SMTP_URL and TILLERLY_MAIL_FROM, when the configuration is read, then it holds both', () => {
      const config = withEnvironment({ TILLERLY_ENV: 'development' });

      expect(config.mailer).toEqual({ kind: 'smtp', smtpUrl: TEST_SMTP_URL, mailFrom: MAIL_FROM });
    });

    test.each(['development', 'production'])(
      'Given %s without TILLERLY_SMTP_URL, when the configuration is read, then it refuses to start, naming the variable',
      (env) => {
        expect(() =>
          withEnvironment({
            TILLERLY_ENV: env,
            TILLERLY_PUBLIC_URL: ONLINE,
            TILLERLY_SMTP_URL: undefined,
          }),
        ).toThrow(/TILLERLY_SMTP_URL/);
      },
    );

    test.each([
      ['no URL', 'mail.acme.example'],
      ['another scheme', 'https://mail.acme.example'],
    ])(
      'Given %s as TILLERLY_SMTP_URL, when the configuration is read, then it is refused without repeating it',
      (_case, url) => {
        expect(() =>
          withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_SMTP_URL: url }),
        ).toThrow(/TILLERLY_SMTP_URL/);
      },
    );

    test('Given an SMTP URL with a user and a password, when the configuration is read, then it is taken, in smtps too', () => {
      const url = 'smtps://acme:the-password@mail.acme.example:465';

      expect(
        withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_SMTP_URL: url }).mailer,
      ).toMatchObject({ smtpUrl: url });
    });

    test.each(['', '   '])(
      'Given development with TILLERLY_MAIL_FROM unset or blank (%j), when the configuration is read, then it is the development default',
      (blank) => {
        expect(
          withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_MAIL_FROM: blank }).mailer,
        ).toMatchObject({ mailFrom: DEFAULT_DEV_MAIL_FROM });
        expect(
          withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_MAIL_FROM: undefined }).mailer,
        ).toMatchObject({ mailFrom: DEFAULT_DEV_MAIL_FROM });
      },
    );

    test('Given production without TILLERLY_MAIL_FROM, when the configuration is read, then it refuses to start, naming the variable', () => {
      expect(() =>
        withEnvironment({
          TILLERLY_ENV: 'production',
          TILLERLY_PUBLIC_URL: ONLINE,
          TILLERLY_MAIL_FROM: undefined,
        }),
      ).toThrow(/TILLERLY_MAIL_FROM/);
    });

    test.each([
      ['an address', 'no-reply@acme.example'],
      ['a name and an address', 'Acme Tillerly <no-reply@acme.example>'],
    ])(
      'Given %s as TILLERLY_MAIL_FROM, when the configuration is read, then it is taken',
      (_case, from) => {
        expect(
          withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_MAIL_FROM: from }).mailer,
        ).toMatchObject({ mailFrom: from });
      },
    );

    test.each([
      ['a name alone', 'Tillerly'],
      ['two addresses', 'a@acme.example, b@acme.example'],
    ])(
      'Given %s as TILLERLY_MAIL_FROM, when the configuration is read, then it is refused',
      (_case, from) => {
        expect(() =>
          withEnvironment({ TILLERLY_ENV: 'development', TILLERLY_MAIL_FROM: from }),
        ).toThrow(/TILLERLY_MAIL_FROM/);
      },
    );
  });
});

describe("loadAppConfig, on a person's machine: the secrets from the keychain (D184)", () => {
  const SOCKET = '/Users/ada/Library/Application Support/Tillerly/pg';

  // What the API's service hands the API: nothing secret, and no public
  // URL, SMTP server nor sender — none of the variables the tests set elsewhere. What a test leaves
  // beside it, or sets otherwise, is named in its own.
  const handed = (left: Variables = {}): Variables => ({
    TILLERLY_ENV: 'production',
    TILLERLY_SECRETS: left.TILLERLY_SECRETS ?? 'keychain',
    TILLERLY_PORT: '43517',
    TILLERLY_DATABASE_SOCKET:
      'TILLERLY_DATABASE_SOCKET' in left ? left.TILLERLY_DATABASE_SOCKET : SOCKET,
    TILLERLY_PUBLIC_URL: left.TILLERLY_PUBLIC_URL,
    TILLERLY_SMTP_URL: left.TILLERLY_SMTP_URL,
    TILLERLY_TOKEN_KEY: left.TILLERLY_TOKEN_KEY,
    DATABASE_URL: left.DATABASE_URL,
  });

  // The keychain of a machine whose API started before: every secret there.
  const items = new Map<KeychainAccount, string>([
    ['tokenKey', TEST_TOKEN_KEY.toString('base64')],
    ['credentialsKey', TEST_CREDENTIALS_KEY.toString('base64')],
    ['platformToken', TEST_PLATFORM_TOKEN],
    ['localSecret', 'the local secret of this machine'],
  ]);

  const loadedFrom = (keychain: MemoryKeychain) => {
    setEnvironment(handed());
    return loadAppConfig(new KeychainSecretsUtils(keychain));
  };

  test("Given the service's environment and a keychain holding every secret, when the configuration is read, then the secrets are the keychain's, the local secret among them, and nothing is written", () => {
    const keychain = new MemoryKeychain(items);

    const config = loadedFrom(keychain);

    expect(config.environment).toBe('production');
    expect(config.tokenKey.equals(TEST_TOKEN_KEY)).toBe(true);
    expect(config.platformToken).toBe(TEST_PLATFORM_TOKEN);
    expect(config.credentialsKey).toEqual({ kind: 'variable', key: TEST_CREDENTIALS_KEY });
    expect(config.localSecret).toBe('the local secret of this machine');
    expect(config.port).toBe(43517);
    expect(keychain.written).toEqual([]);
  });

  test("Given TILLERLY_DATABASE_SOCKET, when the configuration is read, then the database is the API's own role tillerly_api's on that socket, with no password", () => {
    expect(loadedFrom(new MemoryKeychain(items)).databaseUrl).toBe(
      `postgresql://tillerly_api@localhost/tillerly?host=${encodeURIComponent(SOCKET)}`,
    );
  });

  test('Given an empty keychain, at the first start, when the configuration is read, then every secret is made and written, and they are the ones read at the next start', () => {
    const keychain = new MemoryKeychain();

    const first = loadedFrom(keychain);
    const next = loadedFrom(keychain);

    expect(keychain.written.toSorted()).toEqual(
      ['credentialsKey', 'localSecret', 'platformToken', 'tokenKey'].toSorted(),
    );
    expect(next.tokenKey.equals(first.tokenKey)).toBe(true);
    expect(next.localSecret).toBe(first.localSecret);
    expect(first.platformToken).not.toBe(first.tokenKey.toString('base64'));
  });

  test("Given no public URL, SMTP server nor sender, as the service hands none, when the configuration is read, then it starts: Tillerly Desktop's dashboard, no origin admitted, no proxy, no mailer", () => {
    const config = loadedFrom(new MemoryKeychain(items));

    expect(config.dashboardUrl).toBe('tillerly-app://dashboard');
    expect(config.dashboardOrigins).toEqual([]);
    expect(config.dashboardDevPorts).toEqual([]);
    expect(config.controlPlaneUrl).toBe('http://127.0.0.1:43517');
    expect(config.publicHosts).toEqual([]);
    expect(config.trustProxy).toBe(false);
    expect(config.mailer).toEqual({ kind: 'none' });
  });

  test('Given a public URL, an SMTP server and secrets left in the environment, when the keychain is the source, then none of them is read', () => {
    setEnvironment(
      handed({
        TILLERLY_PUBLIC_URL: ONLINE,
        TILLERLY_SMTP_URL: TEST_SMTP_URL,
        TILLERLY_TOKEN_KEY: Buffer.alloc(32, 1).toString('base64'),
        DATABASE_URL,
      }),
    );

    const config = loadAppConfig(new KeychainSecretsUtils(new MemoryKeychain(items)));

    expect(config.dashboardUrl).toBe('tillerly-app://dashboard');
    expect(config.mailer).toEqual({ kind: 'none' });
    expect(config.tokenKey.equals(TEST_TOKEN_KEY)).toBe(true);
    expect(config.databaseUrl).not.toBe(DATABASE_URL);
  });

  test.each([
    ['no TILLERLY_DATABASE_SOCKET', undefined],
    ['a relative TILLERLY_DATABASE_SOCKET', 'pg'],
  ])(
    'Given %s, when the configuration is read, then it refuses to start, naming it',
    (_case, socket) => {
      setEnvironment(handed({ TILLERLY_DATABASE_SOCKET: socket }));

      expect(() => loadAppConfig(new KeychainSecretsUtils(new MemoryKeychain(items)))).toThrow(
        /TILLERLY_DATABASE_SOCKET/,
      );
    },
  );

  test('Given a keychain item that is no key, when the configuration is read, then it refuses to start, never repeating it', () => {
    const keychain = new MemoryKeychain(
      new Map<KeychainAccount, string>([['tokenKey', 'not a key of this machine!']]),
    );

    const read = () => loadedFrom(keychain);

    expect(read).toThrow(/TILLERLY_TOKEN_KEY/);
    expect(read).not.toThrow(/not a key of this machine/);
  });

  test('Given TILLERLY_SECRETS of another value, when the configuration is read, then it refuses to start, naming it: a secret read from the wrong place is no default', () => {
    setEnvironment(handed({ TILLERLY_SECRETS: 'file' }));

    expect(() => loadAppConfig(new KeychainSecretsUtils(new UntouchedKeychain()))).toThrow(
      /TILLERLY_SECRETS/,
    );
  });

  test('Given no TILLERLY_SECRETS, as a hosted API and development, when the configuration is read, then the keychain is never reached and there is no local secret', () => {
    expect(withEnvironment({ TILLERLY_ENV: 'development' }).localSecret).toBeNull();
  });
});
