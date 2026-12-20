import { join } from 'node:path';
import type { ApiReach, AppConfig } from './config.interface';
import {
  CREDENTIALS_KEY_FILE,
  DASHBOARD_DEV_PORTS,
  DEFAULT_DEV_USER_EMAIL,
  LOCAL_DASHBOARD_URL,
} from './config.constants';
import { TRUSTED_PROXY } from '../common/common.constants';
import type {
  ApiSecretsInput,
  AppEnvironment,
  CredentialsKeySource,
  SecretsSource,
} from './config.types';
import {
  apiEnvironmentSchemas,
  apiSecretsSchema,
  appEnvironmentSchema,
  credentialsKeySchema,
  databaseSocketSchema,
  devPasswordSchema,
  localEnvironmentSchema,
  secretsSourceSchema,
} from './config.validators';
import type { KeychainSecretsUtils } from './utils/keychain-secrets.utils';
import { SIGN_IN_COOKIE_NAMES } from '../sign-ins/sign-ins.constants';
import { LOCAL_HOST, LOOPBACK_NAMES } from './local.constants';
import { resolveDashboardDevPort, resolveDataDir, resolvePort } from './environment';
import { userEmailSchema } from '../users/users.validators';

// The API's configuration, `APP_CONFIG`, and `loadAppConfig`, which reads it once at start from the
// environment and its secrets' source.
export const APP_CONFIG = Symbol('APP_CONFIG');

// The API's configuration (the Runner has its own, apps/runner/src/config): it listens on this
// machine only, for it holds credentials and starts agents here. Read once, by ConfigModule: its
// secrets from their source (TILLERLY_SECRETS), the keychain read only when it is the source.
export const loadAppConfig = (keychain: KeychainSecretsUtils): AppConfig => {
  const dataDir = resolveDataDir();
  const environment = appEnvironmentSchema.catch('production').parse(process.env.TILLERLY_ENV);
  const source = secretsSourceSchema.parse(process.env.TILLERLY_SECRETS);
  // The secrets by their source, read by the same rules: the environment's as they always were; the
  // keychain's, made at the first start when missing, the database's URL built from its password and
  // PostgreSQL's socket (D184) — no secret in the environment.
  const secretsOf: Record<SecretsSource, () => ApiSecretsInput> = {
    environment: () => ({
      TILLERLY_TOKEN_KEY: process.env.TILLERLY_TOKEN_KEY,
      TILLERLY_PLATFORM_TOKEN: process.env.TILLERLY_PLATFORM_TOKEN,
      DATABASE_URL: process.env.DATABASE_URL,
    }),
    keychain: () => ({
      TILLERLY_TOKEN_KEY: keychain.secretOf('tokenKey'),
      TILLERLY_PLATFORM_TOKEN: keychain.secretOf('platformToken'),
      DATABASE_URL: keychain.databaseUrlOf(
        databaseSocketSchema.parse(process.env.TILLERLY_DATABASE_SOCKET),
      ),
    }),
  };
  const secrets = apiSecretsSchema.parse(secretsOf[source]());
  // The local secret (D185): the keychain's, on a person's machine — the instance's fact
  // (LocalInstanceUtils) —; none on a hosted API, nor in development.
  const localSecret: Record<SecretsSource, () => string | null> = {
    environment: () => null,
    keychain: () => keychain.secretOf('localSecret'),
  };
  const host = LOCAL_HOST;
  const port = resolvePort();
  const vitePort = resolveDashboardDevPort();
  // Where the API is reached and how it sends its emails, by the source of its secrets:
  // a hosted API and development as they always were; on a person's machine no public
  // URL, no SMTP server and no sender are read — none is handed to it —, the dashboard is Tillerly
  // Desktop's own, whose main process alone calls the API (no Origin admitted), and no email is sent.
  const reachOf: Record<SecretsSource, () => ApiReach> = {
    environment: () => {
      const variables = apiEnvironmentSchemas(port)[environment].parse(process.env);
      // Online the dashboard and the API are one origin, the proxy's (D93, D106); in development
      // without one, the dashboard is Vite's and the API this port.
      const dashboardUrl = variables.TILLERLY_PUBLIC_URL ?? `http://${host}:${vitePort}`;
      return {
        publicUrl: variables.TILLERLY_PUBLIC_URL ?? null,
        dashboardUrl,
        dashboardOrigins: [new URL(dashboardUrl).origin],
        mailer: {
          kind: 'smtp',
          smtpUrl: variables.TILLERLY_SMTP_URL,
          mailFrom: variables.TILLERLY_MAIL_FROM,
        },
        limits: variables,
      };
    },
    keychain: () => ({
      publicUrl: null,
      dashboardUrl: LOCAL_DASHBOARD_URL,
      dashboardOrigins: [],
      mailer: { kind: 'none' },
      limits: localEnvironmentSchema(port).parse(process.env),
    }),
  };
  const reach = reachOf[source]();
  const variables = reach.limits;
  // The development user the development seed signs in: read only in development. In production nobody is
  // signed in that way, and a value left in the shell stops nothing.
  const devUserEmail: Record<AppEnvironment, () => string> = {
    // Set but empty (TILLERLY_DEV_USER_EMAIL=) is unset, as a shell or an .env file often leaves it.
    development: () =>
      userEmailSchema.parse(process.env.TILLERLY_DEV_USER_EMAIL?.trim() || DEFAULT_DEV_USER_EMAIL),
    production: () => DEFAULT_DEV_USER_EMAIL,
  };
  // The development user's password (D115), read only in development, where it is required.
  const devPassword: Record<AppEnvironment, () => string> = {
    development: () => devPasswordSchema.parse(process.env.TILLERLY_DEV_PASSWORD),
    production: () => '',
  };
  // The key of the stored credentials (D127): online given in the environment, which the secret
  // manager fills at every start, and no file of it written; in development secret.key, made at the
  // first start.
  const credentialsKeyOfEnvironment: Record<AppEnvironment, () => CredentialsKeySource> = {
    development: () => ({ kind: 'file', path: join(dataDir, CREDENTIALS_KEY_FILE) }),
    production: () => ({
      kind: 'variable',
      key: credentialsKeySchema.parse(process.env.TILLERLY_CREDENTIALS_KEY),
    }),
  };
  // On a person's machine, the keychain's in every environment, no file written.
  const credentialsKey: Record<SecretsSource, () => CredentialsKeySource> = {
    environment: () => credentialsKeyOfEnvironment[environment](),
    keychain: () => ({
      kind: 'variable',
      key: credentialsKeySchema.parse(keychain.secretOf('credentialsKey')),
    }),
  };
  const secure = new URL(reach.dashboardUrl).protocol === 'https:';
  return {
    environment,
    devUserEmail: devUserEmail[environment](),
    devPassword: devPassword[environment](),
    signInCookie: {
      name: secure ? SIGN_IN_COOKIE_NAMES.secure : SIGN_IN_COOKIE_NAMES.plain,
      secure,
    },
    dataDir,
    credentialsKey: credentialsKey[source](),
    databaseUrl: secrets.DATABASE_URL,
    databasePoolSize: variables.TILLERLY_DATABASE_POOL_SIZE,
    harnessApiUrl: variables.TILLERLY_HARNESS_API_URL ?? null,
    host,
    port,
    dashboardDevPorts: DASHBOARD_DEV_PORTS[environment](vitePort),
    dashboardUrl: reach.dashboardUrl,
    dashboardOrigins: reach.dashboardOrigins,
    controlPlaneUrl: reach.publicUrl ?? `http://${host}:${port}`,
    publicHosts: [reach.publicUrl ?? `http://${host}`]
      .map((url) => new URL(url).hostname)
      .filter((name) => !LOOPBACK_NAMES.includes(name)),
    tokenKey: secrets.TILLERLY_TOKEN_KEY,
    platformToken: secrets.TILLERLY_PLATFORM_TOKEN,
    localSecret: localSecret[source](),
    mailer: reach.mailer,
    rateLimits: {
      perMinute: variables.TILLERLY_RATE_LIMIT_PER_MINUTE,
      pairingPerMinute: variables.TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE,
      authFailures: variables.TILLERLY_RATE_LIMIT_AUTH_FAILURES,
      authWindowMinutes: variables.TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES,
    },
    // A proxy is in front only when there is a public URL (D93): without one, X-Forwarded-For is
    // whatever a process on this machine wrote.
    trustProxy: reach.publicUrl === null ? false : TRUSTED_PROXY,
  };
};
