import type { AppConfig } from '../../src/config/config.interface';
import {
  DASHBOARD_DEV_PORT,
  DEFAULT_DEV_MAIL_FROM,
  RATE_LIMIT_DEFAULTS,
} from '../../src/config/config.constants';
import { SecretTokenUtils } from '../../src/common/utils/secret-token.utils';
import { RunTokensService } from '../../src/runs/dispatch/run-tokens.service';
import { RunFollowersService } from '../../src/runs/remote-runner/run-followers.service';

// The configuration the API's tests run with: the keys, the platform's token, the development
// password and the SMTP server vitest.config.mts sets in the environment, a test's configuration
// beside its paths, and the token services built over the test key.
//
// The key of the hashes in the tests (D95): vitest.config.mts sets TILLERLY_TOKEN_KEY to the same bytes,
// which app-config.spec.ts checks.
export const TEST_TOKEN_KEY = Buffer.alloc(32, 7);

// The platform's token in the tests (D114): vitest.config.mts sets TILLERLY_PLATFORM_TOKEN to it.
export const TEST_PLATFORM_TOKEN = Buffer.alloc(32, 9).toString('base64');

// The key of the stored credentials in production in the tests (D127): vitest.config.mts sets
// TILLERLY_CREDENTIALS_KEY to the same bytes, which app-config.spec.ts checks.
export const TEST_CREDENTIALS_KEY = Buffer.alloc(32, 5);

// The development password in the tests (D115): vitest.config.mts sets TILLERLY_DEV_PASSWORD to it.
export const TEST_DEV_PASSWORD = 'a development password';

// The SMTP server in the tests: vitest.config.mts sets TILLERLY_SMTP_URL to it. Nothing is sent
// there: a spec that sends replaces the Mailer with FakeMailer.
export const TEST_SMTP_URL = 'smtp://127.0.0.1:1025';

// What a test's configuration holds beside its paths: the development's URLs on this machine, without a
// proxy, the test key and platform token (vitest.config.mts sets both) and the default limits.
export const TEST_EDGE_CONFIG = {
  dashboardDevPorts: [DASHBOARD_DEV_PORT],
  dashboardUrl: 'http://127.0.0.1:5173',
  dashboardOrigins: ['http://127.0.0.1:5173'],
  controlPlaneUrl: 'http://127.0.0.1:4100',
  publicHosts: [] as readonly string[],
  tokenKey: TEST_TOKEN_KEY,
  platformToken: TEST_PLATFORM_TOKEN,
  mailer: { kind: 'smtp', smtpUrl: TEST_SMTP_URL, mailFrom: DEFAULT_DEV_MAIL_FROM },
  rateLimits: RATE_LIMIT_DEFAULTS,
  trustProxy: false,
  signInCookie: { name: 'tillerly_sign_in', secure: false },
} satisfies Partial<AppConfig>;

// The secrets of the API (the key of their hashes is the caller's: TEST_TOKEN_KEY in the tests).
export const testSecretTokens = (): SecretTokenUtils => new SecretTokenUtils();

// The runs' tokens, hashed with the test key (D94), resolved for the Runner whose followers hold the
// run (D175).
export const testRunTokens = (followers = new RunFollowersService()): RunTokensService =>
  new RunTokensService({ tokenKey: TEST_TOKEN_KEY } as AppConfig, testSecretTokens(), followers);
