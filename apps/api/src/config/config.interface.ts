import type {
  AppEnvironment,
  CredentialsKeySource,
  KeychainKind,
  LocalEnvironment,
  MailerSetup,
  TrustProxy,
} from './config.types';

export interface AppConfig {
  // development in npm run dev (D33); production anywhere else.
  environment: AppEnvironment;
  // The development user the development seed creates, with this email at its first start.
  devUserEmail: string;
  // TILLERLY_DEV_PASSWORD (D115): the password the development seed gives the development user at every start of
  // development; empty outside it. Never logged, never in a view or an error.
  devPassword: string;
  // The cookie a sign-in's token travels in (D115): __Host- and Secure when the dashboard is served
  // over HTTPS (TILLERLY_PUBLIC_URL), plain on http://localhost in development.
  signInCookie: SignInCookie;
  dataDir: string;
  // Where the key of the stored credentials comes from (D127): TILLERLY_CREDENTIALS_KEY in production,
  // secret.key of the data directory in development, the keychain's on a person's machine (D184). Never logged, never in a view or an error.
  credentialsKey: CredentialsKeySource;
  databaseUrl: string;
  // TILLERLY_DATABASE_POOL_SIZE (D122): the most connections the pool to PostgreSQL holds at once.
  databasePoolSize: number;
  // TILLERLY_HARNESS_API_URL: where a harness's API key is tested in place of its vendor's API (the
  // end-to-end tests' fake); null: the vendor's own.
  harnessApiUrl: string | null;
  host: string;
  port: number;
  // Vite's port, in development only (DASHBOARD_DEV_PORTS): it proxies /api here with the browser's
  // Host and Origin, so the local access policy must know it. None online, where the proxy serves the
  // dashboard (D106).
  dashboardDevPorts: readonly number[];
  // Where a person opens the dashboard: the origin of an invitation's link, of a Runner's pairing link
  // and of a notification's. TILLERLY_PUBLIC_URL online (D93); Vite's in development without it;
  // Tillerly Desktop's own on a person's machine (LOCAL_DASHBOARD_URL), never an origin.
  dashboardUrl: string;
  // The origins a write of the dashboard may come from (the local access policy): the public URL's
  // online, Vite's in development; none on a person's machine, where the application's main process
  // alone calls the API, sending no Origin.
  dashboardOrigins: readonly string[];
  // Where a Runner reaches the control plane: the --url of the command Settings › This machine shows (D77).
  // TILLERLY_PUBLIC_URL online; this API's port in development, not Vite's.
  controlPlaneUrl: string;
  // The control plane's names a confined session's commands never reach (D94): TILLERLY_PUBLIC_URL's.
  // None without one, nor for a proxy on this machine: a sandbox denying the loopback would deny the
  // session's own servers, and the API takes a run token only with its Runner's token anyway.
  publicHosts: readonly string[];
  // TILLERLY_TOKEN_KEY (D95): the key of the hashes of the secrets the API checks (SecretTokenUtils).
  tokenKey: Buffer;
  // TILLERLY_PLATFORM_TOKEN (D114): what a super admin calls the platform API with (PlatformTokenGuard).
  // Never logged, never in a view or an error.
  platformToken: string;
  // The local secret (D185): what the application's main process presents to POST
  // /api/sign-ins/local — the keychain's, on a person's machine (TILLERLY_SECRETS=keychain); null on a
  // hosted API and in development. Its presence is the instance's fact (LocalInstanceUtils). Never
  // logged, never in a view or an error.
  localSecret: string | null;
  // How the service's emails are sent: by SMTP online and in development; on a person's
  // machine not at all, no route that sends one answering there.
  mailer: MailerSetup;
  rateLimits: RateLimits;
  // Whose X-Forwarded-For names the client the rate limits count by: the proxy's on loopback when
  // TILLERLY_PUBLIC_URL is set (D93), nobody's without one — no process on this machine names its own.
  trustProxy: TrustProxy;
}

// The rate limits of the API (D97, rate-limit/), per client address, each of a TILLERLY_RATE_LIMIT_*.
export interface RateLimits {
  // Requests a minute on each route, by address: the throttler counts each route apart.
  perMinute: number;
  // Requests a minute on each route reached before any token or sign-in (TokenlessRoute): a Runner's
  // pairing, signing in, an invitation's link read or joined (D115).
  pairingPerMinute: number;
  // Rejected run tokens and Runner tokens before the address is refused...
  authFailures: number;
  // ...within this window, which is also how long it is refused.
  authWindowMinutes: number;
}

// The key of the stored credentials in a file, made at the first start when there is none: development.
export interface CredentialsKeyFile {
  kind: 'file';
  path: string;
}

// The key of the stored credentials given in the environment, no file written: production (D127).
export interface CredentialsKeyVariable {
  kind: 'variable';
  key: Buffer;
}

// The sign-in's cookie, as AppConfig.signInCookie names it (SignInCookieUtils).
export interface SignInCookie {
  name: string;
  secure: boolean;
}

// The service's emails sent by SMTP: online and in development.
export interface SmtpMailerSetup {
  kind: 'smtp';
  // TILLERLY_SMTP_URL: the SMTP server — Mailpit's in development. It may hold a password, so it is
  // never logged nor answered.
  smtpUrl: string;
  // TILLERLY_MAIL_FROM: who the emails are from. Required online; DEFAULT_DEV_MAIL_FROM in development
  // when unset.
  mailFrom: string;
}

// No email sent: the API on a person's machine.
export interface NoMailerSetup {
  kind: 'none';
}

// Where the API is reached and how it sends its emails, by the source of its secrets (loadAppConfig):
// its public URL (null without one), the dashboard's URL and the origins its writes come from, its
// mailer, and the variables every API reads — the pool, the rate limits.
export interface ApiReach {
  publicUrl: string | null;
  dashboardUrl: string;
  dashboardOrigins: readonly string[];
  mailer: MailerSetup;
  limits: LocalEnvironment;
}

// What chooses the keychain (KeychainChoiceUtils): the test keychain's file the environment names,
// and the Electron the process is run by — none under plain Node, the end-to-end stack's.
export interface KeychainFacts {
  testKeychain: string | null;
  electron: string | null;
}

// A row of the keychain's choice: the kind of the first row that holds.
export interface KeychainChoiceRule {
  holds: (facts: KeychainFacts) => boolean;
  kind: KeychainKind;
}
