import { MINUTE_MS } from '../common/common.constants';
import { PAIRING_ASK_EVERY_MS } from '@tillerly/runner/protocol/runners/runners.constants';
import type { RateLimits } from './config.interface';
import type { AppEnvironment } from './config.types';

// The development user's email when TILLERLY_DEV_USER_EMAIL names none; the seed's user keeps the email of
// the first start.
export const DEFAULT_DEV_USER_EMAIL = 'developer@localhost';

// Who the service's emails are from in development when TILLERLY_MAIL_FROM names nobody: Mailpit
// takes any sender. Online the variable is required.
export const DEFAULT_DEV_MAIL_FROM = 'Tillerly <tillerly@localhost>';

// The port of Vite in development when TILLERLY_DASHBOARD_PORT names none (vite.config.ts serves on
// it, with strictPort). The end-to-end tests serve their own dashboard on another (D131).
export const DASHBOARD_DEV_PORT = 5173;

// The ports the dashboard is served from on this machine, by environment, given Vite's: Vite's in
// development only. Online the proxy serves it at the public URL (D106), and Vite's port is no origin
// of the API's.
export const DASHBOARD_DEV_PORTS: Record<AppEnvironment, (vitePort: number) => readonly number[]> =
  {
    development: (vitePort) => [vitePort],
    production: () => [],
  };

// The key of the hashes of the secrets the API checks (D95): TILLERLY_TOKEN_KEY, this many bytes in base64.
export const TOKEN_KEY_BYTES = 32;

// The platform's token (D114): TILLERLY_PLATFORM_TOKEN, this many random bytes in base64.
export const PLATFORM_TOKEN_BYTES = 32;

// The key of the stored credentials (AES-256-GCM): this many bytes, TILLERLY_CREDENTIALS_KEY in base64
// in production (D127), the file below in the data directory in development.
export const CREDENTIALS_KEY_BYTES = 32;
export const CREDENTIALS_KEY_FILE = 'secret.key';

// How many times a Runner's asking about its pairing (every PAIRING_ASK_EVERY_MS) the pairing's rate
// limit admits by default: room for a Runner restarted while another of the address asks.
const PAIRING_ASKING_HEADROOM = 3;

// The connections of the pool to PostgreSQL when TILLERLY_DATABASE_POOL_SIZE names none (D122): twice pg's
// default, which one request of the list of plans used to take whole; well under PostgreSQL's 100.
export const DATABASE_POOL_SIZE_DEFAULT = 20;

// The rate limits when their variables name none (D97). The throttler counts each route apart, by
// address: 1200 a minute is what one route takes from one address.
export const RATE_LIMIT_DEFAULTS: RateLimits = {
  perMinute: 1200,
  pairingPerMinute: PAIRING_ASKING_HEADROOM * (MINUTE_MS / PAIRING_ASK_EVERY_MS),
  authFailures: 10,
  authWindowMinutes: 10,
};

// The system's keychain of the API on a person's machine (D184): its
// service, and the account of each secret — the key of the hashes (D95), the key of the stored
// credentials (D127), the platform's token (D114) and the local secret (D185) — the database has no password.
// Made at the first start when missing, by the API's service or the API; read by the API, all of them,
// and by the application's main process, the local secret only.
export const KEYCHAIN_SERVICE = 'app.tillerly.desktop';
// On Linux the Secret Service or a refusal (D211): left to choose, @napi-rs/keyring falls back to the
// kernel's keyring, in memory, whose keys are gone at the machine's next start. Ignored on macOS.
export const KEYCHAIN_OPTIONS = { linux: { store: 'secret-service' } } as const;
export const KEYCHAIN_ACCOUNTS = {
  tokenKey: 'token-key',
  credentialsKey: 'credentials-key',
  platformToken: 'platform-token',
  localSecret: 'local-secret',
} as const;

// The keychain of the end-to-end tests: a JSON file of the items by their
// account, 0600, named by this variable — set only by the local end-to-end stack — and honoured only by an
// API not run by Electron's binary, which the installed API always is (KeychainChoiceUtils). The service
// never hands it on (the Runner's ApiEnvironmentUtils).
export const TEST_KEYCHAIN_VARIABLE = 'TILLERLY_TEST_KEYCHAIN';
// The test keychain's file: written for its owner alone.
export const TEST_KEYCHAIN_MODE = 0o600;

// The local secret, when the API makes it: this many random bytes, in base64url — nothing to escape in
// a JSON body.
export const LOCAL_SECRET_BYTES = 32;

// The API's PostgreSQL on a person's machine (D184): its role and its
// database, reached on the Unix socket of TILLERLY_DATABASE_SOCKET with no password — PostgreSQL
// authenticates by peer there, the socket's folder 0700 and no TCP —; the Runner's API service makes the same with initdb.
// The role is the API's own, `tillerly_api`: it owns nothing and only reads and writes rows;
// `tillerly`, which owns the tables, is the migrations' (the Runner's API service).
export const LOCAL_DATABASE_USER = 'tillerly_api';
export const LOCAL_DATABASE_NAME = 'tillerly';

// The dashboard of the API on a person's machine: Tillerly Desktop's own (D180), where the links the
// API writes — a notification's, a password link's — open. Never an origin the API admits: a URL of
// this scheme has none (its origin is the string "null"), and only the application's main process
// calls the API there.
export const LOCAL_DASHBOARD_URL = 'tillerly-app://dashboard';
