import { z } from 'zod';
import type { ApiEnvironment, AppEnvironment } from './config.types';
import {
  CREDENTIALS_KEY_BYTES,
  DATABASE_POOL_SIZE_DEFAULT,
  DEFAULT_DEV_MAIL_FROM,
  PLATFORM_TOKEN_BYTES,
  RATE_LIMIT_DEFAULTS,
  TOKEN_KEY_BYTES,
} from './config.constants';
import { SANDBOX_HOST } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../users/users.constants';
import { LOOPBACK_NAMES } from './local.constants';

// Where the service runs (D33): online, or on the machine of a person developing Tillerly. Anything else
// in TILLERLY_ENV reads as production, which seeds nobody: online, a person signs in with the password they
// chose when they joined (D115).
export const appEnvironmentSchema = z.enum(['development', 'production']);

const PUBLIC_URL_RULE =
  'TILLERLY_PUBLIC_URL, required outside development, must be an origin in https (https://<name>[:<port>]), or in http on 127.0.0.1 or localhost';

const API_PORT_RULE =
  "TILLERLY_PUBLIC_URL must not be the API's own port on this machine (TILLERLY_PORT): the proxy serves the dashboard and the API at a port of its own (D106)";

// The origins of the API's own port on this machine, which no public URL is: the API serves no page,
// so its port is never the dashboard's origin (D106).
const apiOriginsOf = (apiPort: number): readonly string[] =>
  LOOPBACK_NAMES.flatMap((name) => [`http://${name}:${apiPort}`, `https://${name}:${apiPort}`]);

// What a public URL that parses must hold, every row: an origin alone — no path, query, fragment, user
// or password —, in https or on this machine, at a host a session's sandbox can deny (D94).
const PUBLIC_ORIGIN_RULES: readonly ((url: URL) => boolean)[] = [
  (url) => url.pathname === '/',
  (url) => url.search === '',
  (url) => url.hash === '',
  (url) => url.username === '',
  (url) => url.password === '',
  (url) => url.protocol === 'https:' || LOOPBACK_NAMES.includes(url.hostname),
  (url) => SANDBOX_HOST.test(url.hostname),
];

const holdsEveryOriginRule = (url: URL): boolean =>
  PUBLIC_ORIGIN_RULES.every((holds) => holds(url));

// Whether the value parses as a URL and holds every rule of a public origin.
const isPublicOrigin = (value: string): boolean =>
  URL.canParse(value) && holdsEveryOriginRule(new URL(value));

// TILLERLY_PUBLIC_URL (D93): the origin the proxy serves the dashboard and the API at, read as that origin.
// An origin — no path, query, fragment, user or password; a default port written out is the same
// origin —, and http only on this machine, where a proxy is tried, at a port other than the API's. Its
// host is a name or an IPv4 address, which a session's sandbox can deny (D94): not an IPv6 literal.
// z.url's own check does not stop the refinement: a value that is no URL is refused there too.
export const publicUrlSchema = (apiPort: number) =>
  z
    .url({ protocol: /^https?$/, error: PUBLIC_URL_RULE })
    .refine(isPublicOrigin, { error: PUBLIC_URL_RULE })
    .transform((value) => new URL(value).origin)
    .refine((origin) => !apiOriginsOf(apiPort).includes(origin), { error: API_PORT_RULE });

const TOKEN_KEY_RULE = `TILLERLY_TOKEN_KEY must be ${TOKEN_KEY_BYTES} random bytes in base64, in apps/api/.env: make one with openssl rand -base64 ${TOKEN_KEY_BYTES}`;

// TILLERLY_TOKEN_KEY (D95): the key every hash of a secret the API checks is an HMAC with. Required, in
// development too.
export const tokenKeySchema = z
  .base64({ error: TOKEN_KEY_RULE })
  .transform((value) => Buffer.from(value, 'base64'))
  .refine((key) => key.length === TOKEN_KEY_BYTES, { error: TOKEN_KEY_RULE });

const PLATFORM_TOKEN_RULE = `TILLERLY_PLATFORM_TOKEN must be ${PLATFORM_TOKEN_BYTES} random bytes in base64, in apps/api/.env, and not TILLERLY_TOKEN_KEY: make one with openssl rand -base64 ${PLATFORM_TOKEN_BYTES}`;

// TILLERLY_PLATFORM_TOKEN (D114): what a super admin calls the platform API with. Required, in development
// too; kept as written, since it is compared as it is sent. Its refusal never repeats the value.
export const platformTokenSchema = z
  .base64({ error: PLATFORM_TOKEN_RULE })
  .refine((value) => Buffer.from(value, 'base64').length === PLATFORM_TOKEN_BYTES, {
    error: PLATFORM_TOKEN_RULE,
  });

const CREDENTIALS_KEY_RULE = `TILLERLY_CREDENTIALS_KEY, required outside development, must be ${CREDENTIALS_KEY_BYTES} random bytes in base64, given in the service's environment (README, On a server): make one with openssl rand -base64 ${CREDENTIALS_KEY_BYTES}`;

// TILLERLY_CREDENTIALS_KEY (D127): the key of the stored credentials in production, where the service
// writes no key file. Read in production only; its refusal never repeats the value.
export const credentialsKeySchema = z
  .base64({ error: CREDENTIALS_KEY_RULE })
  .transform((value) => Buffer.from(value, 'base64'))
  .refine((key) => key.length === CREDENTIALS_KEY_BYTES, { error: CREDENTIALS_KEY_RULE });

const DEV_PASSWORD_RULE = `TILLERLY_DEV_PASSWORD, required in development, must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters, in apps/api/.env: the password the developer of the development seed signs in with`;

// TILLERLY_DEV_PASSWORD (D115): the password the development seed gives the development user, at every start of
// development. Read in development only; its refusal never repeats the value.
export const devPasswordSchema = z
  .string({ error: DEV_PASSWORD_RULE })
  .min(PASSWORD_MIN_LENGTH, { error: DEV_PASSWORD_RULE })
  .max(PASSWORD_MAX_LENGTH, { error: DEV_PASSWORD_RULE });

const DATABASE_URL_RULE =
  'DATABASE_URL must be the PostgreSQL database of the service, postgresql://<user>:<password>@<host>:<port>/<database>, in apps/api/.env (README, Development)';

// DATABASE_URL (D109, D113): the service's PostgreSQL database. Required, in development too, where it
// names the database of compose.yaml. Its refusal never repeats the value, which holds a password.
export const databaseUrlSchema = z.url({ protocol: /^postgres(ql)?$/, error: DATABASE_URL_RULE });

const SMTP_URL_RULE =
  "TILLERLY_SMTP_URL, required in development too, must be the SMTP server the emails go through, smtp://<host>:<port> or smtps://<user>:<password>@<host>:<port>, in apps/api/.env: in development Mailpit's, smtp://127.0.0.1:1025 (README, Development)";

// TILLERLY_SMTP_URL: the SMTP server of the service's emails, any provider behind it. Required
// everywhere; its refusal never repeats the value, which may hold a password.
export const smtpUrlSchema = z.url({ protocol: /^smtps?$/, error: SMTP_URL_RULE });

const MAIL_FROM_RULE =
  'TILLERLY_MAIL_FROM, required outside development, must be who the emails are from, an address or a name and an address (Tillerly <no-reply@example.com>)';

// TILLERLY_MAIL_FROM: who the service's emails are from, as SMTP writes it.
export const mailFromSchema = z
  .string({ error: MAIL_FROM_RULE })
  .trim()
  .regex(/^(?:[^<>@\s][^<>@]*<[^\s<>@]+@[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+)$/, {
    error: MAIL_FROM_RULE,
  });

// A variable set but empty or blank (`NAME=`, as a shell or an .env file often leaves it) is unset, as
// TILLERLY_DEV_USER_EMAIL is read.
const unsetWhenBlank = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema,
  );

// A rate limit (D97): a whole number above zero, its default when the variable names none.
const rateLimitSchema = (fallback: number) =>
  unsetWhenBlank(z.coerce.number().int().positive().default(fallback));

// TILLERLY_DATABASE_POOL_SIZE (D122): how many connections the API holds to PostgreSQL at most, sized for
// the machine; a whole number above zero, its default when the variable names none.
const databasePoolSizeSchema = unsetWhenBlank(
  z.coerce.number().int().positive().default(DATABASE_POOL_SIZE_DEFAULT),
);

// TILLERLY_HARNESS_API_URL: where a harness's API key is tested, in place of its vendor's own API —
// the end-to-end tests' fake; unset, the vendor's.
const harnessApiUrlSchema = unsetWhenBlank(z.url({ protocol: /^https?$/ }).optional());

const SECRETS_SOURCE_RULE =
  "TILLERLY_SECRETS, when set, must be keychain: the API on a person's machine, its secrets in the system's keychain";

// TILLERLY_SECRETS: unset, the API's secrets are its environment's, as a hosted API and
// development have them; `keychain`, the system's keychain's, read in its process — the API on a
// person's machine (D184). Any other value is refused: a secret read from the wrong place is no
// default.
export const secretsSourceSchema = unsetWhenBlank(
  z.enum(['environment', 'keychain'], { error: SECRETS_SOURCE_RULE }).default('environment'),
);

const DATABASE_SOCKET_RULE =
  "TILLERLY_DATABASE_SOCKET, required when TILLERLY_SECRETS is keychain, must be the absolute path of the folder of PostgreSQL's Unix socket";

// TILLERLY_DATABASE_SOCKET (D184): the folder of the socket of the API's own
// PostgreSQL on a person's machine. No secret: the database's password is the keychain's.
export const databaseSocketSchema = z
  .string({ error: DATABASE_SOCKET_RULE })
  .regex(/^\/\S/, { error: DATABASE_SOCKET_RULE });

// The API's secrets, by the same rules whatever their source (TILLERLY_SECRETS): the key of the hashes
// (D95), the platform's token, never the key — one leaked would give the other away (D114) —, and the
// database (D113).
export const apiSecretsSchema = z
  .object({
    TILLERLY_TOKEN_KEY: tokenKeySchema,
    TILLERLY_PLATFORM_TOKEN: platformTokenSchema,
    DATABASE_URL: databaseUrlSchema,
  })
  .refine(
    (secrets) =>
      !Buffer.from(secrets.TILLERLY_PLATFORM_TOKEN, 'base64').equals(secrets.TILLERLY_TOKEN_KEY),
    // Only once both are read: a key that is no key was refused already, by its own rule.
    {
      error: PLATFORM_TOKEN_RULE,
      path: ['TILLERLY_PLATFORM_TOKEN'],
      when: (payload) => payload.issues.length === 0,
    },
  );

// The variables of the API's environment that a schema reads and that hold no secret of the API's
// (TILLERLY_ENV, TILLERLY_SECRETS and TILLERLY_DEV_USER_EMAIL have their own; TILLERLY_PORT and
// TILLERLY_DATA_DIR are environment.ts'; the secrets apiSecretsSchema's), for an API on this port.
export const apiEnvironmentSchema = (apiPort: number) =>
  z.object({
    TILLERLY_PUBLIC_URL: unsetWhenBlank(publicUrlSchema(apiPort).optional()),
    TILLERLY_SMTP_URL: smtpUrlSchema,
    TILLERLY_MAIL_FROM: unsetWhenBlank(mailFromSchema.default(DEFAULT_DEV_MAIL_FROM)),
    TILLERLY_DATABASE_POOL_SIZE: databasePoolSizeSchema,
    TILLERLY_HARNESS_API_URL: harnessApiUrlSchema,
    TILLERLY_RATE_LIMIT_PER_MINUTE: rateLimitSchema(RATE_LIMIT_DEFAULTS.perMinute),
    TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE: rateLimitSchema(RATE_LIMIT_DEFAULTS.pairingPerMinute),
    TILLERLY_RATE_LIMIT_AUTH_FAILURES: rateLimitSchema(RATE_LIMIT_DEFAULTS.authFailures),
    TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES: rateLimitSchema(RATE_LIMIT_DEFAULTS.authWindowMinutes),
  });

// The variables of the API on a person's machine (TILLERLY_SECRETS=keychain): none
// of the public URL, the SMTP server and the sender is read — the service hands none, and the SMTP server's URL may hold a password.
export const localEnvironmentSchema = (apiPort: number) =>
  apiEnvironmentSchema(apiPort).omit({
    TILLERLY_PUBLIC_URL: true,
    TILLERLY_SMTP_URL: true,
    TILLERLY_MAIL_FROM: true,
  });

// Online the public URL is required: nothing serves the dashboard but the proxy (D106). In development
// it is set only to try one. Who the emails are from is required online too.
export const apiEnvironmentSchemas = (apiPort: number) =>
  ({
    development: apiEnvironmentSchema(apiPort),
    production: apiEnvironmentSchema(apiPort).extend({
      TILLERLY_PUBLIC_URL: unsetWhenBlank(publicUrlSchema(apiPort)),
      TILLERLY_MAIL_FROM: unsetWhenBlank(mailFromSchema),
    }),
  }) satisfies Record<AppEnvironment, z.ZodType<ApiEnvironment>>;

// The end-to-end tests' keychain file (TILLERLY_TEST_KEYCHAIN): each item's secret by its
// account, as the system's keychain names them (KEYCHAIN_ACCOUNTS).
export const testKeychainFileSchema = z.record(z.string(), z.string());
