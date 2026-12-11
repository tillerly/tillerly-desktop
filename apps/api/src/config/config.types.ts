import type { z } from 'zod';
import type { TRUSTED_PROXY } from '../common/common.constants';
import type { KEYCHAIN_ACCOUNTS } from './config.constants';
import type {
  apiEnvironmentSchema,
  apiSecretsSchema,
  appEnvironmentSchema,
  localEnvironmentSchema,
  secretsSourceSchema,
} from './config.validators';
import type {
  AppConfig,
  CredentialsKeyFile,
  CredentialsKeyVariable,
  NoMailerSetup,
  SmtpMailerSetup,
} from './config.interface';

export type AppEnvironment = z.infer<typeof appEnvironmentSchema>;

// The API's environment variables, read (config.validators.ts).
export type ApiEnvironment = z.infer<ReturnType<typeof apiEnvironmentSchema>>;

// The variables every API reads, the one on a person's machine too: the pool, the rate limits.
export type LocalEnvironment = z.infer<ReturnType<typeof localEnvironmentSchema>>;

// How the service's emails are sent (AppConfig.mailer).
export type MailerSetup = SmtpMailerSetup | NoMailerSetup;

// Where the key of the stored credentials comes from (AppConfig.credentialsKey, D127).
export type CredentialsKeySource = CredentialsKeyFile | CredentialsKeyVariable;

// Whose X-Forwarded-* headers Express reads (AppConfig.trustProxy): the proxy's on loopback, or none.
export type TrustProxy = typeof TRUSTED_PROXY | false;

// What the HTTP edge is set up from (common/edge.ts): the ports and the origins the service is reached
// at, whose X-Forwarded-For it reads, and the sign-in's cookie, which a request may not carry beside a
// bearer.
export type EdgeSetup = Pick<
  AppConfig,
  'port' | 'dashboardDevPorts' | 'dashboardOrigins' | 'trustProxy' | 'signInCookie'
>;

// Where the API's secrets come from (TILLERLY_SECRETS): its environment — a hosted API's, and
// development's —, or the system's keychain, read in its process — the API on a person's machine.
export type SecretsSource = z.infer<typeof secretsSourceSchema>;

// The API's secrets, read from their source (config.validators.ts): the same rules for both.
export type ApiSecrets = z.infer<typeof apiSecretsSchema>;
// What they are read from, before their schema: a variable unset, or an item, is undefined.
export type ApiSecretsInput = Record<keyof ApiSecrets, string | undefined>;

// A secret of the keychain, by the name the code gives it (KEYCHAIN_ACCOUNTS).
export type KeychainAccount = keyof typeof KEYCHAIN_ACCOUNTS;

// Which keychain the API reads (KeychainChoiceUtils): the system's, or the end-to-end tests' file.
export type KeychainKind = 'system' | 'test_file';
