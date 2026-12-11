# Configuration and bootstrap

> **Owns** how the API and the Runner are configured — the API's `AppConfig` (`APP_CONFIG`) and its `ApiPaths` (`API_PATHS`), the Runner's `RunnerConfig` (`RUNNER_CONFIG`), the data directory and the port both resolve the same way (`resolveDataDir`, `resolvePort`, each package's own copy), the API's environment file (`apps/api/.env`) and the thirteen environment variables, the data directory and its layout — and what `BootstrapService` creates or updates at every start, with every default that is stated in more than one place.
> **Depends on** [persistence](persistence.md), [tenancy](tenancy.md).
> **Depended on by** [actors](actors.md), [prompts-and-permissions](prompts-and-permissions.md), [harness](harness.md), [connectors](connectors.md), [workspace](workspace.md), [http-edge](http-edge.md), [security](security.md), [build-and-tooling](build-and-tooling.md), [runner](runner.md), [tenancy](tenancy.md).

The service has one configuration file, `apps/api/.env`, which only sets environment variables. Thirteen of them (the table below) decide its environment, where it listens and is reached, the key of its hashes, its rate limits, the development seed and its password, and where it keeps its data — its database and the database's password among them; everything else the member chooses is a row — the settings of the [Workspace](../CONTEXT.md#workspace), the configuration of each [Actor](../CONTEXT.md#agent-runtime), each project's schedule. At every start `BootstrapService` asks the owner of each of those rows to make sure the ones the dashboard needs exist: the harnesses and their models, each member's built-in connectors, the four actors. Each owner only adds what is missing, so the member's changes survive restarts, with the exceptions listed below. This area belongs to no bounded context: it seeds three of them, and the defaults themselves live in each owner's constants.

## Environment variables

| Variable | Default | Read by | What it decides |
| --- | --- | --- | --- |
| `TILLERLY_ENV` | production | `loadAppConfig`, through `appEnvironmentSchema` ([`config.validators.ts`](../apps/api/src/config/config.validators.ts)): `development`, else `production` (unset or any other value) | what development adds: the development seed at every start — an organization, a team, a member and their password ([tenancy](tenancy.md#the-identity-port)) —, Vite's port admitted by the local access policy (`dashboardDevPorts`), `TILLERLY_PUBLIC_URL` optional; production seeds nothing and requires `TILLERLY_PUBLIC_URL`. It does not pick how a request is signed in: a sign-in with an email and a password in both (D115). `npm run dev` sets it (`apps/api/package.json`); `npm start` does not |
| `TILLERLY_DEV_USER_EMAIL` | `developer@localhost` (`DEFAULT_DEV_USER_EMAIL`, [`config.constants.ts`](../apps/api/src/config/config.constants.ts)) | `loadAppConfig` (the API only: the Runner does not parse it, so a bad value never stops a Runner) | the email of the development seed's person, made at the first start, and keeps afterwards: another email later changes nobody and signs nobody in (D115; a second person joins from an invitation's link, [tenancy](tenancy.md#the-identity-port)); read by `userEmailSchema` ([`users.validators.ts`](../apps/api/src/users/users.validators.ts)): trimmed and in lower case, as PostgreSQL stores a user's; set but empty or blank is unset (the default); a value that is no email stops the start — in development only: in production (`npm start`) it is not read, and stops nothing |
| `TILLERLY_DEV_PASSWORD` | none: **required in development** (D115) | `loadAppConfig` (`devPasswordSchema`, [`config.validators.ts`](../apps/api/src/config/config.validators.ts)), in development only | the development seed's person's password, which the development seed sets at every start (`UsersService.setPassword`): they sign in with it and `TILLERLY_DEV_USER_EMAIL`'s email of the first start; changed, it is theirs from the next start. 12 to 128 characters (`PASSWORD_MIN_LENGTH`, `PASSWORD_MAX_LENGTH` of the users); missing or outside them, the start stops with "TILLERLY_DEV_PASSWORD, required in development, must be 12 to 128 characters, in apps/api/.env: …", never the value. Not read in production (`devPassword: ''`): nobody is seeded online. The tests set their own (`vitest.config.mts`, `TEST_DEV_PASSWORD`) |
| `TILLERLY_PORT` | `4100` (`DEFAULT_PORT`, the API's [`local.constants.ts`](../apps/api/src/config/local.constants.ts) and the Runner's [`config.constants.ts`](../apps/runner/src/config/config.constants.ts)) | `resolvePort` (the API's [`environment.ts`](../apps/api/src/config/environment.ts), called by `loadAppConfig`, and the Runner's [`environment.ts`](../apps/runner/src/config/environment.ts), called by `loadRunnerConfig`: both `Number(process.env.TILLERLY_PORT ?? DEFAULT_PORT)`); [`vite.config.ts`](../apps/web/vite.config.ts) (the proxy target and the `wait-for-api` probe); [`wait-for-api.mjs`](../apps/runner/scripts/wait-for-api.mjs) | the port of the API, and the one a Runner started with no `--url` asks to be paired by (`localApiUrl`, `http://127.0.0.1:<port>`). Not validated |
| `TILLERLY_DASHBOARD_PORT` *(D131)* | `5173` (`DASHBOARD_DEV_PORT`, [`config.constants.ts`](../apps/api/src/config/config.constants.ts)) | `resolveDashboardDevPort` ([`environment.ts`](../apps/api/src/config/environment.ts), called by `loadAppConfig`); [`vite.config.ts`](../apps/web/vite.config.ts) (`server.port` and `preview.port`, with `strictPort`) | Vite's port in development: `dashboardDevPorts` (`DASHBOARD_DEV_PORTS[environment]` given Vite's port, none in production) and, without a public URL, `dashboardUrl` — the dashboard the local access policy accepts writes from. Another than 5173 only for the end-to-end tests' own stack (4192, [testing](testing.md#the-end-to-end-tests)), so that it runs beside `npm run dev`. Not validated, as `TILLERLY_PORT` |
| `TILLERLY_DATA_DIR` | `~/.tillerly` | `resolveDataDir` (the API's [`environment.ts`](../apps/api/src/config/environment.ts), called by `loadAppConfig`; the Runner's [`environment.ts`](../apps/runner/src/config/environment.ts), called by `loadRunnerConfig`: both `path.resolve(TILLERLY_DATA_DIR ?? ~/.tillerly)`) | the data directory, passed through `path.resolve`: the member's Runner on the machine sees the API's; a second Runner on one machine has its own (`runner/`: its credentials and journal; `runs/`, `plans/`: its sessions' folders) |
| `TILLERLY_PUBLIC_URL` | none in development; **required** otherwise | `loadAppConfig`, through `apiEnvironmentSchemas(port)[environment]` ([`config.validators.ts`](../apps/api/src/config/config.validators.ts), `publicUrlSchema(port)`) | the origin a proxy serves the dashboard and the API at (D93, D106): `dashboardUrl` and `apiUrl` are both it — the links of an invitation and of a pairing, the job's workflow MCP URL, and a host and an origin more for the local access policy ([http-edge](http-edge.md#behind-a-proxy-d93)). An origin (a trailing `/` and a default port are dropped; a path, a query, a fragment, a user or a password refused), `https`, or `http` only on `127.0.0.1` or `localhost`, where a proxy is tried — never at `TILLERLY_PORT` there, the API's own port, which serves no page (D106; refused naming `TILLERLY_PORT`). Set, it is also what makes the API trust the proxy's `X-Forwarded-For` (`trustProxy`) |
| `TILLERLY_TOKEN_KEY` | none: **required**, in development too | `loadAppConfig` (`tokenKeySchema`) | the key of the HMAC every hash of a secret the API checks is (D95, `SecretTokenUtils`, [security](security.md)): 32 bytes in base64, `openssl rand -base64 32`, kept in `apps/api/.env`. Missing, empty, not base64 or not 32 bytes, the start stops and the message says how to make one. Changed, every Runner pairs again and an open invitation stops working |
| `TILLERLY_PLATFORM_TOKEN` | none: **required**, in development too (D114) | `loadAppConfig` (`platformTokenSchema`, and `withPlatformTokenApart` over the whole environment) | what a super admin calls the platform API with ([tenancy](tenancy.md#the-platform)): 32 random bytes in base64 (`PLATFORM_TOKEN_BYTES`), `openssl rand -base64 32`, kept in `apps/api/.env` by hand; refused at start when missing, empty, of another length, not base64 or the same bytes as `TILLERLY_TOKEN_KEY`, the refusal saying how to make one and never repeating the value. Kept as written (`AppConfig.platformToken`), compared by `PlatformTokenGuard` as HMACs with `TILLERLY_TOKEN_KEY`; changed by a restart. The tests set their own (`vitest.config.mts`, `TEST_PLATFORM_TOKEN`) |
| `TILLERLY_CREDENTIALS_KEY` | none: **required in production**, not read in development (D127) | `loadAppConfig` (`credentialsKeySchema`, [`config.validators.ts`](../apps/api/src/config/config.validators.ts)), in production only | the key of the stored credentials on a server, where the service writes no key file: 32 bytes in base64 (`CREDENTIALS_KEY_BYTES`), `openssl rand -base64 32`, given in the environment the provider's secret manager fills at every start (the hosted setup, kept with the plans in `documents/plans/`). Missing, empty, not base64 or not 32 bytes, the start stops with "TILLERLY_CREDENTIALS_KEY, required outside development, must be 32 random bytes in base64, …", never the value. In development the key is `secret.key` of the data directory, and the variable is not read. Changed, every stored credential is unreadable (`CREDENTIAL_UNREADABLE`). The tests set their own (`vitest.config.mts`, `TEST_CREDENTIALS_KEY`) |
| `TILLERLY_SMTP_URL` | none: **required**, in development too — not read on a person's machine | `loadAppConfig` (`smtpUrlSchema`, an `smtp://` or `smtps://` URL; its refusal names the variable, never the value, which may hold a password) | the SMTP server the service's emails go through (`AppConfig.smtpUrl`, the `Mailer`'s adapter, [registrations](registrations.md#the-mailer)); in development Mailpit's, `smtp://127.0.0.1:1025` (`.env.example`) |
| `TILLERLY_MAIL_FROM` | `Tillerly <tillerly@localhost>` in development (`DEFAULT_DEV_MAIL_FROM`); **required in production** | `loadAppConfig` (`mailFromSchema`: an address, or a name and an address) | who the emails are from (`AppConfig.mailFrom`) |
| `TILLERLY_SECRETS` *(D184)* | unset: the environment's | `loadAppConfig` (`secretsSourceSchema`: unset or `keychain`, refused otherwise) | where the API's secrets come from: its environment (a hosted API, development), or the system's keychain, read in its process (a person's machine, [below](#a-persons-machine-d184)) |
| `TILLERLY_DATABASE_SOCKET` | none: **required when `TILLERLY_SECRETS` is `keychain`**, not read otherwise | `loadAppConfig` (`databaseSocketSchema`: an absolute path) | the folder of the socket of the API's own PostgreSQL on a person's machine, which `DATABASE_URL` is built from |
| `TILLERLY_RATE_LIMIT_PER_MINUTE` | `1200` (`RATE_LIMIT_DEFAULTS`, [`config.constants.ts`](../apps/api/src/config/config.constants.ts)) | `loadAppConfig` (`rateLimitSchema`) | requests a minute by client address on each route, each route counted apart (D97, [http-edge](http-edge.md#rate-limits-d97)) |
| `TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE` | `60` | `loadAppConfig` | requests a minute by address on each route reached without a token: the pairing's two — a Runner asks every 3 s, 20 a minute, and the default is three times that (`RATE_LIMIT_DEFAULTS`, from `PAIRING_ASK_EVERY_MS`) —, and `POST /api/sign-in`, `POST /api/invitations/lookup` and `/join` (D115) |
| `TILLERLY_RATE_LIMIT_AUTH_FAILURES` | `10` | `loadAppConfig` | rejected Runner, run or platform tokens of an address before its wrong ones are refused `429`; wrong passwords of an address, or of an email, before every sign-in of it is refused `429 TOO_MANY_ATTEMPTS` (D115) |
| `TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES` | `10` | `loadAppConfig` | the window those failures count in, and how long the address is refused |
| `DATABASE_URL` | none: required, in development too (D113) | `databaseUrlSchema` in `apiEnvironmentSchema` ([`config.validators.ts`](../apps/api/src/config/config.validators.ts)): a `postgres://` or `postgresql://` URL, refused otherwise with where to set it and never the value; app (`loadAppConfig`), CLI (`prisma.config.ts`, which reads `apps/api/.env` too) and the tests' setup | the PostgreSQL database ([persistence](persistence.md)), compose.yaml's in development: `postgresql://tillerly_user:<TILLERLY_DATABASE_PASSWORD>@127.0.0.1:5432/tillerly_db_postgres`; the key, `runs/` and `plans/` stay in the data directory |
| `TILLERLY_DATABASE_POOL_SIZE` | `20` (`DATABASE_POOL_SIZE_DEFAULT`, [`config.constants.ts`](../apps/api/src/config/config.constants.ts)) | `loadAppConfig` (`databasePoolSizeSchema`: a whole number above zero, refused otherwise; set but empty is unset) | the most connections `PrismaService`'s pool holds to PostgreSQL (`PrismaPg`'s `max`, D122): `pg`'s default of 10 is too few, one request of the list of plans taking all ten under load ([persistence](persistence.md)) |
| `TILLERLY_DATABASE_PASSWORD` | none | Docker Compose only (`compose.yaml`, handed it alone by `scripts/database.mjs`); the API never reads it | the development database's password, set when its volume is first created; the same as in `DATABASE_URL` |

Each `TILLERLY_RATE_LIMIT_*` is a whole number above zero, refused at start otherwise. A variable of `apiEnvironmentSchema` set but empty or blank (`NAME=`) is unset (`unsetWhenBlank`), as `TILLERLY_DEV_USER_EMAIL` is read. The eight variables of the API that a schema reads at once are `apiEnvironmentSchema`'s; `TILLERLY_ENV`, `TILLERLY_DEV_USER_EMAIL` and `TILLERLY_DEV_PASSWORD` have their own schemas, the last two read in development only (a table by environment in `loadAppConfig`), `TILLERLY_PORT`, `TILLERLY_DASHBOARD_PORT` and `TILLERLY_DATA_DIR` none.

**The environment file.** `main.ts` first calls `loadEnvironmentFile()` ([`paths.ts`](../apps/api/src/config/paths.ts), which imports nothing of a package so that `prisma.config.ts` can call it too): `apps/api/.env` (`ENV_FILE`, found from the API's code as `apps/api/prompts` is), when there is one, read by Node's own `process.loadEnvFile` — no dependency, and a variable the shell already set wins over the file. Git ignores it; [`apps/api/.env.example`](../apps/api/.env.example) lists what it may hold. `main.ts` and `prisma.config.ts` read it whole: `ConfigModule`'s second `loadAppConfig` sees the variables it set, and the migrations open the same database. Docker Compose reads it for `TILLERLY_DATABASE_PASSWORD` (`--env-file`). The tests take `DATABASE_URL` alone from it (`parseEnv`, in their global setup), never the service's other settings (`vitest.config.mts` sets the test key). The Runner reads no file of the API's, and no session reads any `.env` (D113). The person running the service writes the database's two lines in it by hand (README).

Not configurable: the host (`'127.0.0.1'`, `LOCAL_HOST` of the API's [`local.constants.ts`](../apps/api/src/config/local.constants.ts), with the comment "The API listens on this machine only: it holds credentials and starts agents here" — the file imports nothing, since `prisma.config.ts` reads it, through `environment.ts`, before any package is built —, and of the Runner's [`config.constants.ts`](../apps/runner/src/config/config.constants.ts), where its own server listens), the prompts folder (`apps/api/prompts`, `join(__dirname, '..', '..', 'prompts')` in `loadApiPaths`), `runs/`, `plans/`, `secret.key`, `runner/credentials.json`, `runner/journal.json` and `runner/unlisted-servers.json` (fixed names in the data directory).

Six files of the Runner's `src/` read `process.env` outside `config/`, all to give a child process its environment or to find a binary: [`claude-binary.utils.ts`](../apps/runner/src/harnesses/claude/utils/claude-binary.utils.ts) (`ClaudeBinaryUtils`, `PATH`, to find `claude`), and [`claude-harness.adapter.ts`](../apps/runner/src/harnesses/claude/claude-harness.adapter.ts) (`readUsage`), [`claude-server-list.service.ts`](../apps/runner/src/harnesses/claude/claude-server-list.service.ts) (`ClaudeServerListService`, the environment of `claude mcp list`), [`run-environment.utils.ts`](../apps/runner/src/sessions/utils/run-environment.utils.ts) (`RunEnvironmentUtils`), [`git.utils.ts`](../apps/runner/src/projects/utils/git.utils.ts) (every variable but `GIT_*`) and [`ticket-repository.utils.ts`](../apps/runner/src/projects/utils/ticket-repository.utils.ts), which copy it for child processes ([security](security.md)). The API reads it in `config/` only: it runs no CLI. Outside `src/`, `vite.config.ts` and `wait-for-api.mjs` read `TILLERLY_PORT`, and `vite.config.ts` `TILLERLY_DASHBOARD_PORT`.

## Two configurations

Each process has its own configuration (D96), read from the
same environment (`npm run dev` and `npm start` give both processes one): the API's `AppConfig` names
what the API opens and where it listens, the Runner's `RunnerConfig` the files it keeps on its
member's machine. Neither names a path of the other. What they must agree on — the data directory
and the port — each resolves with its own copy of the same two functions (`resolveDataDir`,
`resolvePort`, `config/environment.ts` of each package, D96), reading `TILLERLY_DATA_DIR`
and `TILLERLY_PORT` alike, so a Runner and an API started in one shell meet in one folder and on one port.

```mermaid
classDiagram
    direction LR
    class apiEnvironment {
        <<apps/api config/environment.ts>>
        +resolveDataDir() string
        +resolvePort() number
        LOCAL_HOST
        DEFAULT_PORT
    }
    class runnerEnvironment {
        <<apps/runner config/environment.ts>>
        +resolveDataDir() string
        +resolvePort() number
        LOCAL_HOST
        DEFAULT_PORT
    }
    class AppConfig {
        <<apps/api APP_CONFIG>>
        environment
        devUserEmail
        devPassword
        signInCookie
        dataDir
        credentialsKey
        databaseUrl
        host
        port
        dashboardDevPorts
        dashboardUrl
        controlPlaneUrl
        publicHosts
        tokenKey
        platformToken
        rateLimits
        trustProxy
    }
    class ApiPaths {
        <<apps/api API_PATHS>>
        promptsDir
        providersDir
    }
    class RunnerConfig {
        <<apps/runner RUNNER_CONFIG>>
        dataDir
        runsDir
        plansDir
        clonesDir
        credentialsPath
        journalPath
        unlistedServersPath
        controlSocketPath
        confirmationsPath
        localApiUrl
        version
        environment
    }
    AppConfig ..> apiEnvironment : loadAppConfig
    RunnerConfig ..> runnerEnvironment : loadRunnerConfig
    apiEnvironment .. runnerEnvironment : the same TILLERLY_DATA_DIR and TILLERLY_PORT
    ApiPaths .. AppConfig : beside it, from the API's code
```

## A person's machine (D184)

The API installed in Tillerly Desktop runs as `production`, a service of the person beside their
Runner's, and reads its secrets **from the system's keychain, inside its process**: never as
variables, since macOS's `ps eww` shows a process's environment to every process of its user, an
agent's session included. What its service hands it holds nothing secret — the database has no
password:

| Variable | What it decides there |
| --- | --- |
| `TILLERLY_ENV` | `production` |
| `TILLERLY_SECRETS` | `keychain`: the secrets are the keychain's. Unset — a hosted API, development — they are the environment's, as always; any other value refuses the start, naming it (`secretsSourceSchema`) |
| `TILLERLY_PORT` | the free port the API's service chose at the first start |
| `TILLERLY_DATA_DIR` | `<the application's folder>/api` |
| `TILLERLY_DATABASE_SOCKET` | the folder of PostgreSQL's Unix socket, an absolute path, required with the keychain (`databaseSocketSchema`) |

The keychain is a port, `Keychain` ([`keychain.port.ts`](../apps/api/src/config/keychain/keychain.port.ts)),
with one adapter, `KeyringKeychain` (`@napi-rs/keyring` 2.1.2, its first native dependency): the
service `app.tillerly.desktop` (`KEYCHAIN_SERVICE`), one account per secret (`KEYCHAIN_ACCOUNTS`).
An item made by the module trusts the binary that made it — the application's, which runs the API as
Node —, so a confined session that reads it is asked by a dialog, where an item made by the `security`
command would be read silently. The tests stand doubles in its place ([`keychain-doubles.ts`](../apps/api/test/config/keychain-doubles.ts)):
**no test reads or writes the system's keychain**. A second adapter, `FileKeychain`,
keeps the items in a JSON file `0600` the end-to-end tests' local stack names in
`TILLERLY_TEST_KEYCHAIN` (`TEST_KEYCHAIN_VARIABLE`), under the same accounts — Tillerly Desktop's main
process reads its `local-secret` there; [`KeychainChoiceUtils`](../apps/api/src/config/utils/keychain-choice.utils.ts)
chooses it only when that variable is set **and the process is not run by Electron's binary**
(`process.versions.electron`, `resolveKeychainFacts`), which the installed API always is — and the
API's service never hands the variable on (its environment is an allowlist, [runner](runner.md#the-applications-api-service-d184)).

| Account | Becomes | Made at the first start as |
| --- | --- | --- |
| `token-key` | `tokenKey` (D95) | 32 random bytes, base64 |
| `credentials-key` | `credentialsKey`, `{ kind: 'variable' }` — no file written (D127) | 32 random bytes, base64 |
| `platform-token` | `platformToken` (D114), never the key | 32 random bytes, base64 |
| `local-secret` | `localSecret` (D185): the instance's fact, and what `POST /api/sign-ins/local` compares | 32 random bytes, base64url |

`KeychainSecretsUtils` reads each, and makes and writes one that is missing: the service may start
before the application was ever opened. The secrets are parsed by the same schema whatever their
source (`apiSecretsSchema`): a keychain item that is no key refuses the start, never repeated. The
database is the role `tillerly_api`'s on the database `tillerly`, on the socket, **with no password**:
PostgreSQL authenticates by peer there, the socket's folder `0700`, no TCP —
`postgresql://tillerly_api@localhost/tillerly?host=<socket>` (`LOCAL_DATABASE_USER`). `tillerly_api` is
the API's own role: it owns nothing and only reads and writes the rows; `tillerly`, which
owns the tables, is the migrations' (the service's `migrate deploy`).

Nor does a person's machine read `TILLERLY_PUBLIC_URL`, `TILLERLY_SMTP_URL` or `TILLERLY_MAIL_FROM`
(`localEnvironmentSchema`), none of which the service hands — the SMTP URL may
hold a password. So `dashboardUrl` is Tillerly Desktop's own, `tillerly-app://dashboard`
(`LOCAL_DASHBOARD_URL`), where the links the API writes open; `dashboardOrigins` is empty — a URL of
that scheme has no origin (its `origin` is the string `"null"`, which must never be admitted), and
only the application's main process calls the API, with no Origin; `dashboardDevPorts` none;
`controlPlaneUrl` the API's own port; `trustProxy` false; and `mailer` none (`NoMailer`), no route
that sends an email answering there.

```mermaid
flowchart TD
    S[TILLERLY_SECRETS] -->|unset: a hosted API, development| E[the environment's secrets — TILLERLY_TOKEN_KEY, TILLERLY_PLATFORM_TOKEN, DATABASE_URL, TILLERLY_CREDENTIALS_KEY or secret.key — as always; no local secret]
    S -->|keychain: a person's machine| K[KeychainSecretsUtils over Keychain — KeyringKeychain]
    K --> M{an item missing?}
    M -->|yes, the first start| W[random bytes, written to the keychain]
    M -->|no| R[read]
    W --> P
    R --> P[apiSecretsSchema: the same rules]
    E --> P
    K --> D[DATABASE_URL: the role tillerly on TILLERLY_DATABASE_SOCKET, no password]
    K --> L[localSecret: the instance's fact, LocalInstanceUtils]
    S -->|keychain| N[no public URL, SMTP server nor sender read: tillerly-app://dashboard, no origin, no mailer]
```

`main.ts` reads the configuration `ConfigModule` loaded, once (`app.get(APP_CONFIG)`), so the keychain
is read once at a start. The service, PostgreSQL, the folders and `endpoint.json` are the API's
service's ([runner](runner.md#the-applications-api-service-d184)); `prisma migrate deploy` reads
`DATABASE_URL` through `prisma.config.ts`, which the service hands the URL without a password, the
database having none.

## AppConfig

[`config.interface.ts`](../apps/api/src/config/config.interface.ts) declares `AppConfig`; [`app-config.ts`](../apps/api/src/config/app-config.ts) declares `APP_CONFIG` and `loadAppConfig()`. It names no path of the API's code and none of the Runner's: the API's own — the actors' prompts and the providers' fragments of them; it serves no dashboard (D106) — is [`ApiPaths`](../apps/api/src/config/api-paths.interface.ts) (`promptsDir`, `apps/api/prompts`; `providersDir`, `apps/api/src/providers`, whose `<vendor>/prompts/` the guides are read from — the sources, since the compiler copies no markdown), loaded by [`loadApiPaths`](../apps/api/src/config/api-paths.ts) relative to the API's compiled code and provided as `API_PATHS` by the global [`ApiPathsModule`](../apps/api/src/config/api-paths.module.ts), which `PromptTemplatesService` reads.

| Field | Value | Injected into |
| --- | --- | --- |
| `environment` | `TILLERLY_ENV`: `development` or `production` | `DevelopmentSeedService.prepare` (the seed in development, nothing in production), and `loadAppConfig` itself (what each environment reads and requires) |
| `devUserEmail` | `TILLERLY_DEV_USER_EMAIL`, read in development only | `DevelopmentSeedService` (the development seed's person's email at the first start) |
| `devPassword` | `TILLERLY_DEV_PASSWORD`, read and required in development only; `''` in production (D115) | `DevelopmentSeedService` (the development seed's person's password, set at every start); never logged, never in a view or an error |
| `signInCookie` | `SignInCookie` (`{ name, secure }`): `__Host-tillerly_sign_in` and `secure` when `dashboardUrl` is `https` (`TILLERLY_PUBLIC_URL`), `tillerly_sign_in` and not `secure` otherwise (`SIGN_IN_COOKIE_NAMES` of the sign-ins, D115) | `SignInsService` (the cookie of a request), `SignInsController` and `InvitationsController` (`Set-Cookie`, through `SignInCookieUtils`, [tenancy](tenancy.md#signing-in)) |
| `dataDir` | `resolveDataDir()` | `main.ts` logs it |
| `credentialsKey` | `CredentialsKeySource`, by environment (D127): `{ kind: 'file', path: <dataDir>/secret.key }` (`CREDENTIALS_KEY_FILE`) in development, `{ kind: 'variable', key }` — `TILLERLY_CREDENTIALS_KEY`'s 32 bytes — in production | `CryptoService` (`keyOf`: the variable's bytes, or the file read or made, [security](security.md#credentials-at-rest)) |
| `databaseUrl` | `DATABASE_URL`, required | `PrismaService` |
| `databasePoolSize` | `TILLERLY_DATABASE_POOL_SIZE`, 20 by default | `PrismaService` (the pool's `max`) |
| `host` | `LOCAL_HOST`, `'127.0.0.1'` | `main.ts` (`listen`, and its log line) |
| `port` | `resolvePort()`: `TILLERLY_PORT` | `main.ts` (`listen`), `setUpEdge` (a port of the local access policy) |
| `dashboardDevPorts` | `DASHBOARD_DEV_PORTS[environment]` given Vite's port: `[TILLERLY_DASHBOARD_PORT]`, 5173 by default (`DASHBOARD_DEV_PORT`), in development, none outside it, where the proxy serves the dashboard (D106) | `setUpEdge`: the local access policy allows the `Host` and `Origin` of Vite's port, which proxies `/api` with the browser's headers ([security](security.md)). `vite.config.ts` serves on the same port with `strictPort` |
| `dashboardOrigins` | the origin of `dashboardUrl`; none on a person's machine | `setUpEdge`: the origins of the local access policy |
| `localSecret` | the keychain's `local-secret` on a person's machine (D185); null otherwise | `LocalInstanceUtils`, the instance's fact, read in one place; never logged, never in a view or an error |
| `mailer` | `MailerSetup`: `{ kind: 'smtp', smtpUrl, mailFrom }` from `TILLERLY_SMTP_URL` and `TILLERLY_MAIL_FROM`; `{ kind: 'none' }` on a person's machine | `MailerModule` (the adapter, `SmtpMailer` or `NoMailer`) |
| `dashboardUrl` | `TILLERLY_PUBLIC_URL`, else Vite's, `http://127.0.0.1:5173`; `tillerly-app://dashboard` on a person's machine | `InvitationsService` (the link of an invitation), `RunnersService` (the link a Runner prints), `setUpEdge` (a host and the origin of the local access policy) |
| `controlPlaneUrl` | `TILLERLY_PUBLIC_URL`, else this API's port, `http://127.0.0.1:<TILLERLY_PORT>` — never Vite's: a Runner talks to the API | `RunnersService.mine` (`MyRunnerView.controlPlaneUrl`: the `--url` of the command Settings › Runner shows, D77) |
| `publicHosts` | the name of `TILLERLY_PUBLIC_URL`, unless it is the loopback (`127.0.0.1`, `localhost`); none without it | `RunPlannerService`: the job's `unreachableHosts`, beside the code host's — a confined session's commands never reach the control plane (D94). None on the loopback, where a sandbox would deny the session's own servers, and where the API takes a run token only with its Runner's token anyway. The job names no workflow URL: a session reaches the workflow MCP server through its Runner's relay ([runner](runner.md#the-relay-of-the-workflow-mcp-server)) |
| `tokenKey` | `TILLERLY_TOKEN_KEY`, its 32 bytes | `SecretTokenUtils` (D95) |
| `platformToken` | `TILLERLY_PLATFORM_TOKEN`, as written | `PlatformTokenGuard` (D114) |
| `rateLimits` | `RateLimits`: the four `TILLERLY_RATE_LIMIT_*` | `RateLimitModule` (the two throttlers), `AuthFailuresService` (D97) |
| `trustProxy` | `TRUSTED_PROXY`, `'loopback'`, when `TILLERLY_PUBLIC_URL` is set; `false` without it | `setUpEdge` (`trust proxy`: whose `X-Forwarded-For` names the client, [http-edge](http-edge.md#startup)) |

`APP_CONFIG` is a `Symbol`. [`ConfigModule`](../apps/api/src/config/config.module.ts) is global and provides it with `useFactory: loadAppConfig`, over `KeychainSecretsUtils`. `main.ts` reads that one (`app.get(APP_CONFIG)`) after `loadEnvironmentFile()`: the configuration is read once per start of the API, the keychain with it on a person's machine; `loadApiPaths()` runs once, through `ApiPathsModule`.

## RunnerConfig

[`config.interface.ts`](../apps/runner/src/config/config.interface.ts) of the Runner declares `RunnerConfig`; [`runner-config.ts`](../apps/runner/src/config/runner-config.ts) declares `loadRunnerConfig()`, and [`config.constants.ts`](../apps/runner/src/config/config.constants.ts) its token `RUNNER_CONFIG` with `RUNNER_START_OPTIONS` and `RUNNER_HOST` (there because a harness's folder may import a constants file, D130), provided by the global [`RunnerConfigModule`](../apps/runner/src/config/config.module.ts), which `RunnerModule` imports as `RunnerConfigModule.startedWith(options)`, with `RUNNER_START_OPTIONS`, the control plane and the machine's name the Runner was started with ([runner](runner.md)). `runner-config.ts` declares `RUNNER_HOST` too (`loadRunnerHost`, `RunnerHost`), which `ServiceModule` alone provides, so that a Runner holds no copy of its environment: the platform, the user's home, id and name, the Node running it (`process.execPath`), the Runner's real path (`realpathSync(process.argv[1])`) and `process.env` — what the service of the user is written from ([runner](runner.md#the-service-of-the-user-d78)), read here so that `service/` reads no process. `credentialsPathOf(dataDir)` is where a Runner of that data directory keeps its credentials: its own, and the one its service records. Its paths are under (or beside) its own `TILLERLY_DATA_DIR`, so a second Runner on one machine has others. The Runner loads no `AppConfig` of the API's.

| Field | Value | Injected into |
| --- | --- | --- |
| `dataDir` | `resolveDataDir()` | `RunnerHarnessesService` (the working directory of `readUsage`, `claude -p /usage`), `LocalRunner` (the session's sandbox keeps it out of reach); `runner/main.ts` logs it |
| `runsDir` | `<dataDir>/runs` | `LocalRunner` (`runs/<runId>` as the run's files directory, [runs](runs.md)) |
| `plansDir` | `<dataDir>/plans` | `CheckoutLayoutUtils` (`plans/<planId>`, the working directory of the planner and publisher sessions of a plan, [workspace](workspace.md#checkouts)) |
| `clonesDir` | `<dataDir>-clones` | `CloneCheckout` and `ServedClonesUtils`: its own clones of a member's projects of the code host, `<host>/<owner>/<repository>`, and their worktrees beside them (D83) — beside the data directory, which a confined session cannot read ([workspace](workspace.md#checkouts)) |
| `credentialsPath` | `<dataDir>/runner/credentials.json` | `RunnerCredentialsUtils`: written once its member approved its pairing, read before every request, removed when the Runner is revoked ([runner](runner.md#pairing-d54-d75)) |
| `journalPath` | `<dataDir>/runner/journal.json` | `RunnerJournalService` ([runner](runner.md)) |
| `unlistedServersPath` | `<dataDir>/runner/unlisted-servers.json` | `ClaudeServerListService` ([harness](harness.md)) |
| `environment` | `process.env`, read once | `LocalRunner`, which hands it to its harness's start check (`HarnessStartInput.environment`): Claude Code's adapter finds its configuration folder by it (`CLAUDE_CONFIG_DIR`, [harness](harness.md#gotchas)) |
| `controlSocketPath` | `<dataDir>/runner/control.sock` | `ControlServer`: the Unix socket the Runner app reads the Runner's state on, its folder made `0700` (D157, [runner](runner.md#the-control-socket-d157)) |
| `confirmationsPath` | `<dataDir>/runner/confirmations.json` | `MachineConfirmationsService`: what this machine confirmed its member's Policy may run outside the sandbox, read before every job, `0600`, under the pairing it was confirmed in (D160, [policies](policies.md#the-machine-confirmations-d160)) |
| `localApiUrl` | `http://<LOCAL_HOST>:<resolvePort()>` | `runner/main.ts`: the control plane a Runner started with no `--url` asks to be paired by |

The Runner reaches the control plane its pairing names; not paired, the one it was started with (`--url`, in `https` but on `127.0.0.1` and `localhost`), else `localApiUrl` (D75); paired, started with a `--url` naming another, it refuses to start. How it was started is `RunnerStartOptions` (`RUNNER_START_OPTIONS`): `url`, `urlGiven`, `name`, `browser` (not `--no-browser`), `mode` (`RunnerMode`, [`config.types.ts`](../apps/runner/src/config/config.types.ts): `service` with `--service`, how its service of the user starts it, else `terminal`). Its member's repositories folder and harness paths it reads from the API (`GET /api/runner/configuration`, D56). `runner/main.ts` calls `loadRunnerConfig()` outside DI (for `--url` and its log line), and `RunnerConfigModule` once more: twice per start.

## The data directory

**By edition, the Runner's**: with no
`TILLERLY_DATA_DIR`, the Runner's data directory is its edition's (`dataDirOf`, the Runner's
[`environment.ts`](../apps/runner/src/config/environment.ts)): **development's** `~/.tillerly`, which the
API of `npm run dev` shares; **the application's** — a Runner whose code is inside an application's
archive (`editionOf`: a folder `app.asar` on its path; `RunnerConfig.edition`) — the application's own
folder (`APPLICATION_FOLDERS`: macOS `~/Library/Application Support/Tillerly`, Linux
`$XDG_DATA_HOME/tillerly`, else `~/.local/share/tillerly`). There the Runner's files sit beside the API's
service's — `api/` (the cluster, `endpoint.json`, `start-failure.json`, `migrations.json`), `backups/`
([runner](runner.md#the-applications-api-service-d184)) — and Electron's own, so that the sandbox's one
denial of the Runner's data directory covers them all; its clones are beside it, `<the application's
folder>-clones`. The API's service hands the API `TILLERLY_DATA_DIR=<the application's folder>/api`. An
installation and `npm run dev` run at once: other folders, other services' labels, another port.

| Path | Content | Created by | Mode |
| --- | --- | --- | --- |
| `<dataDir>/` | everything below | `CryptoService` (`mode: 0o700`) on the first start, unless it exists already — a directory made by an older installation, created with no mode, keeps the default | `0700` on a new installation; possibly `drwxr-xr-x` on an older one |
| `secret.key` | the base64 of 32 random bytes, the key of every stored credential — in development only: in production the key is `TILLERLY_CREDENTIALS_KEY`, and no file is written (D127) | `CryptoService.loadOrCreateKey`, on the first start | `0600` (`writeFile` mode, then `chmodSync`) |
| `runner/credentials.json` | a Runner's pairing: the control plane's URL and its token (D75); a `runner.token` file left by an older installation is not read | `RunnerPairingService` of the Runner, once its member approved it; read and removed by the Runner | `0600`, its folder `0700` ([security](security.md)) |
| `runs/<runId>/settings.json`, `mcp.json` | the permissions and the MCP servers (with credentials and the run token) of a session while it runs | `ClaudeHarnessAdapter.prepare` in the Runner process (directory `0o700`, files `0o600`); removed in `LocalRunner.run`'s `finally`, which the Runner's shutdown waits for | `runs/` observed `drwx------` |
| `runner/journal.json` | the runs the Runner process holds, with their run tokens, and its reports the API has not taken yet ([runner](runner.md)) | `RunnerJournalService` through `JsonFileService.write` (directory `0o700`; a file beside it renamed over it); written while reports come in and when the Runner stops | `0600` |
| `runner/unlisted-servers.json` | the MCP servers sessions met that `claude mcp list` does not name, by binary ([harness](harness.md)) | `ClaudeServerListService.remember`, through `JsonFileService.write` | `0600` |
| `plans/<planId>/` | the working directory of the planner and publisher sessions of a plan | `LocalRunner.run` in the Runner process (the `ensureDirs` of the working area its checkout resolved, `mkdir` with no mode) | the default |

The resolvers' worktrees (`../<repository>.auto-resolver/`) are next to each repository, outside the data directory (the checkout's, [workspace](workspace.md#checkouts)).

## What bootstrap does at every start

[`BootstrapService.onApplicationBootstrap`](../apps/api/src/bootstrap/bootstrap.service.ts) calls `DevelopmentSeedService.prepare()` first — in development, the development seed of the organization, the team and a member with their password (`TILLERLY_DEV_PASSWORD`, set at every start); in production nothing ([tenancy](tenancy.md#the-identity-port)) — then reads every member (`members.owners()`) and runs three seeding methods and the record of the prompts' revisions, awaited one after the other, with no transaction, then logs "Defaults ready": `HarnessesService.ensureDefaults`, `ConnectorsService.ensureDefaults(owners)`, `ActorsService.ensureDefaults`, `PromptRevisionsService.recordDefaults` — "in the order each part needs the one before". A member who joins later, by accepting an invitation, is given the connectors at once, for that owner alone ([tenancy](tenancy.md#invitations)); the others are not per member. The settings seed nothing: a default repositories folder of the API's machine would be, online, the server's home; the API reads no folder of a member's (D85), and a member types theirs ([workspace](workspace.md#no-defaults-at-start)). It touches no table itself; each owner writes through its own repository. [`BootstrapModule`](../apps/api/src/bootstrap/bootstrap.module.ts) imports `HarnessesModule`, `ActorsModule`, `MembersModule` (for `members.owners()`) and `CustomPromptsModule` (for `PromptRevisionsService`; it imports no module) — `ConnectorsModule`, `forPlugins`, and `TenancyModule` are global. `RunReconciliationService.onApplicationBootstrap` runs in the same Nest phase: it registers the queue with the Runner and returns at once, then waits for the Runner's hello or 20 s (`RUNNER_GRACE_MS`) before it marks the `running` runs the Runner did not report failed and dispatches ([runner](runner.md#restarts)); Nest orders the two hooks by module, and the code does not pin which comes first.

**1. Harnesses** — `HarnessesService.ensureDefaults`, for each plug-in of `HARNESS_PLUGINS` ([`harness-plugins.ts`](../apps/api/src/harnesses/harness-plugins.ts), read through `HarnessCatalogueUtils`, D105): `claude` (available) and `codex` ("Coming soon", not available):

- the harness of the catalogue is upserted by `key` (`HarnessRepository.ensureHarness`); on an existing row only `available` is updated;
- each of its plug-in's models (Claude Code's `CLAUDE_MODELS`: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-fable-5-1`, `claude-haiku-4-5-20251001`) is upserted by `(harness, key)` with an empty update — never renamed, never removed;
- nothing of a member: their configuration and their choice of the models are written by their first change, and read as the defaults until then — `DEFAULT_HARNESS_KEY` (`claude`) is the harness of a member who selected none, its plug-in's `defaultModelKey` (`claude-opus-5-5`) their default model, every model enabled (D44, [harness](harness.md)).

**2. Connectors** — `ConnectorsService.ensureDefaults(owners)`, for every member (`MembersService.owners()`, oldest first, [tenancy](tenancy.md#the-owner-of-a-row): the built-in connectors are each member's, D30) and each connector of the catalogue — the plug-ins', in the order of their list, `CONNECTOR_CATALOGUE` ([connectors](connectors.md#plug-ins-one-folder-per-vendor)): `atlassian`, `datadog`, `slack` (MCP servers authorized in the harness by default) and `bitbucket`, `buildkite`, `jira` (APIs with a stored credential). `ConnectorRepository.ensureDefault` upserts by `(member_id, key)`: created with every default field but `minimumTools` (the catalogue's, never a column), the member and their organization as its owner and `builtIn: true`; on an existing row only `builtIn: true`, `kind`, `tracker` and `description` are written.

| Key | Kind | Auth mode | Scheme | URL | Harness server name |
| --- | --- | --- | --- | --- | --- |
| `atlassian` | mcp | harness | basic | `https://mcp.atlassian.com/v2/mcp` | `Atlassian` |
| `datadog` | mcp | harness | key_pair | `https://mcp.datadoghq.eu/api/unstable/mcp-server/mcp` | `claude_ai_Datadog` |
| `slack` | mcp | harness | bearer | `https://mcp.slack.com/mcp` | `claude_ai_Slack` |
| `bitbucket` | api | credential | basic | `https://api.bitbucket.org/2.0` | — |
| `buildkite` | api | credential | bearer | — (`https://api.buildkite.com/v2/organizations/<slug>`, set by the member) | — |
| `jira` | api | credential | basic | — (its Site URL, set by the member) | — |

**3. Actors** — `ActorsService.ensureDefaults`, for each type in `ACTOR_ORDER` (planner, publisher, triage, resolver) with its `ACTOR_PROFILES` ([`actor-definitions.constants.ts`](../apps/api/src/actors/actor-definitions.constants.ts)). `ActorRepository.ensure` upserts the actor by `type` (created with name and description, both rewritten on an existing row); no configuration is written: an organization with none runs the profile's `instances` (D45, [actors](actors.md)); the timeout and the policy are read from `ACTOR_PROFILES`, never stored.

| Actor | Timeout | Instances | Policy ([prompts-and-permissions](prompts-and-permissions.md#permissions)) |
| --- | --- | --- | --- |
| Triage | 30 min | 1 | reads files, no shell, no git |
| Resolver | 60 min | 1 | edits its worktrees, a confined shell, git on its tickets' branches (D136) |
| Planner | 30 min | 1 | reads files, no shell, the git history |
| Publisher | 30 min | 1 | reads files, no shell, no git |

Each actor is one definition (`actors/definitions/<actor>.actor.ts`, listed in `ACTOR_DEFINITIONS`, [actors](actors.md#the-actors-definitions)), and every table of `actor-definitions.constants.ts` is derived from the list (D177): `ACTOR_PROFILES`, `WORKFLOW_TOOLS` (the workflow MCP tools each actor is allowed, by name), `PROJECT_ACTOR_TYPES` (`['triage', 'resolver']`, "The actors a project schedules", read by [workspace](workspace.md)), `ACTOR_NAMES`, `MULTI_INSTANCE_ACTOR`, `ROLE_ACCESS`, `REQUIRED_ROLES`, `CODE_HOST_ACTORS` and `MAX_RESOLVERS`.

**4. The prompts' revisions** — `PromptRevisionsService.recordDefaults` ([prompts-and-permissions](prompts-and-permissions.md#the-default-prompts)): each part of each actor's Default prompt, its Core instructions and its Default instructions, as its file holds it now, recorded by its hash in `prompt_revisions` in one statement, a hash already there skipped — eight rows on a first start, none on the next, one more for each part a release edited. Nothing of a member's or an organization's: the code's text.

**What an upgrade changes, and what it never changes.** At every start: the actors' names and descriptions, `harnesses.available`, `connectors.built_in`, `kind`, `tracker` and `description`, the default harnesses, models and connectors that are missing, and a revision for each part of a prompt whose text is new. Never: the actors' instances, connector names, URLs, auth modes and server names, harness names and descriptions, model names. An actor's timeout, permissions and prompt are the code's and read at every run ([actors](actors.md)), so a change of them reaches every installation at once.

## Defaults stated in more than one place

| Value | Where it is stated |
| --- | --- |
| an actor's timeout | `ACTOR_PROFILES` (30, 60, 30, 30), its one home |
| an actor's instances | `@default(1)` (`actors_configurations.instances`) · `ACTOR_PROFILES` (1 ×4), read by `ActorMapper.toRecord` for an organization with no row (`configurations[0]?.instances ?? ACTOR_PROFILES[type].instances`) · `ActorRulesUtils.instancesOf` (1 for every actor but `MULTI_INSTANCE_ACTOR`) · `MAX_RESOLVERS = 5` in `actors.constants.ts`, imported by the actors' form ([`form.ts`](../apps/web/src/features/actors/form.ts)), whose fields are on Settings › Harness |
| a triage's interval | stated once: `DEFAULT_TRIAGE_INTERVAL_HOURS` (`triage-schedules.constants.ts`), the interval `ScheduleUtils.triageChange` gives a member's first schedule and the Schedule dialog starts at; `triage_schedules.interval_hours` has no default |
| how far back a triage reads | `@default(24)` of `triage_schedules.max_window_hours` (no write relies on it: every write states the value) · `DEFAULT_TRIAGE_WINDOW_HOURS` (24, `triage-schedules.constants.ts`, beside `TRIAGE_WINDOW_HOURS`, which `triageWindowHoursSchema` of `triage-schedules.validators.ts` reads), read by `ScheduleUtils.windowOf` for a member with no schedule and by `triageChange` for a first one, and by the New triage dialog's sentence ([triage](triage.md)) |
| a harness's auth mode | `@default(account)` · `DEFAULT_AUTH_MODE`, read by `HarnessMapper` for a member with no configuration row (the page keeps no copy: the view's configuration is never null) |
| a ticket draft's priority | `@default("Medium")` · `DEFAULT_PRIORITY` (`plans.constants.ts`), read by `ticketDraftBodySchema` (`prioritySchema.default(DEFAULT_PRIORITY)`) and by `PlannerTools` for `save_ticket_draft` · the ticket form of a plan, which imports `DEFAULT_PRIORITY` ([`form/ticket-draft.ts`](../apps/web/src/features/plans/form/ticket-draft.ts)) and `PRIORITIES` ([`TicketForm.tsx`](../apps/web/src/features/plans/components/TicketForm.tsx)) |
| the port | `DEFAULT_PORT` (the API's `local.constants.ts` and the Runner's `config.constants.ts`, each read through its own `resolvePort`) · `vite.config.ts` · `wait-for-api.mjs` · the README |
| the host | `LOCAL_HOST` (the API's `local.constants.ts`, read by `loadAppConfig`; the Runner's `config.constants.ts`, read by `loadRunnerConfig`) · `vite.config.ts` (proxy target, `apiListens`) · `wait-for-api.mjs` |
| Vite's port | `TILLERLY_DASHBOARD_PORT`, else `DASHBOARD_DEV_PORT` (the API's `config.constants.ts`) · `vite.config.ts` (`server.port`, `preview.port`) |
| the workflow tool names | each actor's definition's `workflowTools` (`WORKFLOW_TOOLS`, the allow rules) · the `registerTool` names in `mcp/tools/*.tools.ts`; neither reads the other, and [`workflow-tools.spec.ts`](../apps/api/test/mcp/workflow-tools.spec.ts) fails when they differ |
| the connector keys | each plug-in's, in its `<vendor>.constants.ts`: `ATLASSIAN_CONNECTOR_KEY`, `DATADOG_CONNECTOR_KEY`, Slack's literal, `BITBUCKET_CONNECTOR_KEY`, `BUILDKITE_CONNECTOR_KEY`, `JIRA_CONNECTOR_KEY` |
| the actor types and names | the Prisma enum · `actorTypeSchema` and `projectActorTypeSchema` (`actors.validators.ts`) · `ACTOR_DEFINITIONS` and the `profile.name` of each definition, from which `PROJECT_ACTOR_TYPES`, `ACTOR_NAMES`, `ACTOR_ORDER` and `ACTOR_PROFILES` are derived (`actors.constants.ts`; the list proven total by the compiler, `PROJECT_ACTOR_TYPES` checked against `projectActorTypeSchema` by [`actor-tables.spec.ts`](../apps/api/test/actors/actor-tables.spec.ts)) |

**The mailer's variables**: `TILLERLY_SMTP_URL` is required everywhere, so an `apps/api/.env` without it stops the API at the start, naming it; the end-to-end stack hands its API development's Mailpit (`MAILPIT.smtpUrl`), and the API's tests a URL nothing is sent to (`TEST_SMTP_URL`, `vitest.config.mts`), their Mailer a fake.

## Where it lives

| File | Role |
| --- | --- |
| [`apps/api/src/config/app-config.ts`](../apps/api/src/config/app-config.ts) | `APP_CONFIG`, `loadAppConfig` |
| [`apps/api/.env.example`](../apps/api/.env.example) | what `apps/api/.env` may hold: `TILLERLY_TOKEN_KEY`, `TILLERLY_PLATFORM_TOKEN`, `TILLERLY_DEV_PASSWORD`, `TILLERLY_DATABASE_PASSWORD` and `DATABASE_URL`, `TILLERLY_PUBLIC_URL`, the rate limits |
| [`apps/api/src/config/config.interface.ts`](../apps/api/src/config/config.interface.ts) | `AppConfig`, `RateLimits`, `SignInCookie` |
| [`apps/api/src/config/config.module.ts`](../apps/api/src/config/config.module.ts) | the global module that provides `APP_CONFIG`, read once over `KeychainSecretsUtils`, the `Keychain` port bound by `KeychainChoiceUtils` to `KeyringKeychain` or, for the end-to-end tests, `FileKeychain`, and `LocalInstanceUtils` |
| [`apps/api/src/config/keychain/`](../apps/api/src/config/keychain/) | the keychain's port, `Keychain`, its adapter `KeyringKeychain` (`@napi-rs/keyring`) and the end-to-end tests' `FileKeychain` |
| [`apps/api/src/config/utils/keychain-choice.utils.ts`](../apps/api/src/config/utils/keychain-choice.utils.ts), `environment.ts`'s `resolveKeychainFacts`, [`test-keychain.spec.ts`](../apps/api/test/config/test-keychain.spec.ts) | which keychain the API reads, and its tests |
| [`apps/api/src/config/utils/`](../apps/api/src/config/utils/) | `KeychainSecretsUtils` (a secret read, made when missing; the database's URL on its socket), `LocalInstanceUtils` (the instance's fact, D185) |
| [`apps/api/test/config/keychain-doubles.ts`](../apps/api/test/config/keychain-doubles.ts), [`keychain-secrets.spec.ts`](../apps/api/test/config/keychain-secrets.spec.ts) | `MemoryKeychain`, `UntouchedKeychain`: no test reaches the system's keychain; the secrets made and read |
| [`apps/api/src/config/paths.ts`](../apps/api/src/config/paths.ts) | `ENV_FILE`, `loadEnvironmentFile`: `apps/api/.env`, read by `main.ts` and `prisma.config.ts`; `cliDatabaseUrl`, the CLI's database; importing nothing of a package |
| [`apps/api/src/config/config.validators.ts`](../apps/api/src/config/config.validators.ts), [`config.types.ts`](../apps/api/src/config/config.types.ts), [`config.constants.ts`](../apps/api/src/config/config.constants.ts) | `appEnvironmentSchema` and `AppEnvironment`; `publicUrlSchema`, `tokenKeySchema`, `devPasswordSchema` (D115), `apiEnvironmentSchema` and `apiEnvironmentSchemas` (by environment: the public URL required outside development), `ApiEnvironment`; `DEFAULT_DEV_USER_EMAIL`, `DASHBOARD_DEV_PORT`, `ENV_FILE_NAME`, `TOKEN_KEY_BYTES`, `RATE_LIMIT_DEFAULTS` |
| [`apps/api/src/config/api-paths.ts`](../apps/api/src/config/api-paths.ts), [`api-paths.interface.ts`](../apps/api/src/config/api-paths.interface.ts), [`api-paths.module.ts`](../apps/api/src/config/api-paths.module.ts) | `API_PATHS`, `loadApiPaths`; `ApiPaths` (`promptsDir`, `providersDir`); the global `ApiPathsModule` |
| [`apps/api/src/config/environment.ts`](../apps/api/src/config/environment.ts), [`local.constants.ts`](../apps/api/src/config/local.constants.ts) | the API's `resolveDataDir`, `resolvePort`; `LOCAL_HOST`, `DEFAULT_PORT`, importing nothing (read by `prisma.config.ts`) |
| [`apps/runner/src/config/environment.ts`](../apps/runner/src/config/environment.ts), [`config.constants.ts`](../apps/runner/src/config/config.constants.ts) | the Runner's copies: `resolveDataDir`, `resolvePort`; `LOCAL_HOST`, `DEFAULT_PORT`; the edition: `editionOf`, `dataDirOf`, `applicationFolderOf`, `DATA_DIR_VARIABLE`, `DEVELOPMENT_DATA_DIR`, `APPLICATION_ARCHIVE`, `APPLICATION_FOLDERS` |
| [`apps/runner/src/config/runner-config.ts`](../apps/runner/src/config/runner-config.ts), [`config.interface.ts`](../apps/runner/src/config/config.interface.ts), [`config.types.ts`](../apps/runner/src/config/config.types.ts), [`config.module.ts`](../apps/runner/src/config/config.module.ts), [`config.constants.ts`](../apps/runner/src/config/config.constants.ts) | the Runner's `loadRunnerConfig`, `credentialsPathOf`, `loadRunnerHost`; the tokens `RUNNER_CONFIG`, `RUNNER_START_OPTIONS`, `RUNNER_HOST` (`config.constants.ts`); `RunnerConfig`, `RunnerHost`, `RunnerStartOptions`; the global `RunnerConfigModule` |
| [`apps/api/test/config/app-config.spec.ts`](../apps/api/test/config/app-config.spec.ts) | `loadAppConfig`: the environment, the development seed's person's email and password, the sign-in's cookie, the public URL, the key, the platform token, the rate limits |
| [`apps/api/src/bootstrap/bootstrap.module.ts`](../apps/api/src/bootstrap/bootstrap.module.ts) | the module of `BootstrapService`: imports the harnesses, the actors, the members and the Custom prompts (the connectors are global) |
| [`apps/api/src/bootstrap/bootstrap.service.ts`](../apps/api/src/bootstrap/bootstrap.service.ts) | `DevelopmentSeedService.prepare()`, the members, then the three seeding calls and the prompts' revisions, in order |
| [`apps/api/src/harnesses/harnesses.constants.ts`](../apps/api/src/harnesses/harnesses.constants.ts) | `DEFAULT_HARNESS` and `DEFAULT_HARNESS_KEY`, `DEFAULT_AUTH_MODE`; the catalogue itself is the harnesses' plug-ins, `HARNESS_PLUGINS` (owned by [harness](harness.md)) |
| [`apps/api/src/connectors/connectors.constants.ts`](../apps/api/src/connectors/connectors.constants.ts) | `CONNECTOR_CATALOGUE`, the token of the plug-ins' catalogue (owned by [connectors](connectors.md)) |
| [`apps/api/src/actors/actors.constants.ts`](../apps/api/src/actors/actors.constants.ts) | `ACTOR_PROFILES` and their permissions, `WORKFLOW_TOOLS`, `PROJECT_ACTOR_TYPES`, derived from the actors' definitions (owned by [actors](actors.md)) |

## Gotchas

- **A keychain item made by `security` is read by any session, silently**: the API's items are made by `@napi-rs/keyring` in the application's own process, never by a script with `security add-generic-password` — whose item a confined session reads with no dialog.
- **`TILLERLY_SECRETS=keychain` in development reaches the keychain of the person running it.** Nothing in `npm run dev`, the tests or the end-to-end stack sets it; a shell that exports it makes the API read and write the items of `app.tillerly.desktop`, the installed application's.
- **`tillerly-app://dashboard` has no origin.** `new URL(...).origin` is the string `"null"`, which a sandboxed frame sends: a person's machine admits no origin at all (`dashboardOrigins: []`), never one derived from its dashboard's URL.
- **A cleared default model reads as the catalogue's.** `PATCH /api/harnesses/:id/configuration` accepts `defaultModelId: null`, and deleting the default model sets it to null (`SetNull`); nothing writes it back, but `HarnessMapper` reads a member's configuration with no default model as `DEFAULT_MODEL_KEY` (`claude-opus-5-5`), when that model exists.
- **Defaults do not upgrade, the actors' profiles do.** Editing the URL of a default connector changes nothing on an existing installation; the policies and timeouts of `ACTOR_PROFILES` and the tools of `WORKFLOW_TOOLS` are read at every run, and reach every installation at once.
- **A description is refreshed from the code.** The actors' names and descriptions in `ACTOR_PROFILES` are rewritten at every start.
- **A custom connector can become built in.** If a later version adds a default connector whose key a member already used, the upsert marks that connector `builtIn: true` (it can no longer be deleted) and keeps its own URL and auth mode.
- **A failing step stops the service.** A step that throws (the database unreachable, a malformed row) rejects `app.listen`; `main.ts` calls `void bootstrap()`, so the process exits on the unhandled rejection. The steps before it stay written. A member who joins is given their defaults after the acceptance commits, and a failure there is logged, not thrown: the next start gives them ([tenancy](tenancy.md#invitations)).
- **Two processes, one environment, two configurations.** The Runner process reads `TILLERLY_DATA_DIR` and `TILLERLY_PORT` as the API does, through its own copy of the same two functions — a change to how one reads them is made in both; started by hand with other values and no `--url`, it asks to be paired by an API that is not there, or keeps its credentials in another data directory. A path the Runner keeps is in `RunnerConfig`, never in `AppConfig`: the API's `APP_CONFIG` does not exist in the Runner's process.
- **`DATABASE_URL` moves the database, not the key.** The key stays in the data directory; a database copied or moved without it holds credentials nobody can read.
- **The CLI and the app see the same database.** `prisma.config.ts` reads `apps/api/.env` as `main.ts` does, so a `prisma` command run by hand opens the development database unless the shell names another `DATABASE_URL`.
- **The database's password is set once.** Postgres takes `TILLERLY_DATABASE_PASSWORD` when the volume `db-postgres` is created; changed in the file afterwards, it no longer matches, and `DATABASE_URL` is refused ([persistence](persistence.md#gotchas)).
- **`npm run dev` stops at start without `apps/api/.env`.** `TILLERLY_TOKEN_KEY`, `TILLERLY_PLATFORM_TOKEN` and `DATABASE_URL` are required in development too, and `TILLERLY_DEV_PASSWORD` in development only (D115), and Compose refuses to start the database without `TILLERLY_DATABASE_PASSWORD`; `npm start` needs `TILLERLY_PUBLIC_URL` as well. The error names the variable.
- **The shell wins over `apps/api/.env`.** A variable exported in the shell (an old `TILLERLY_TOKEN_KEY`, an `TILLERLY_PUBLIC_URL` left from a try) is not replaced by the file's.
- **Paths are relative to the compiled file.** `promptsDir`, `providersDir` and the environment file are found from `__dirname`; they hold for `dist/config/` and for `src/config/` (tests), not for another layout — the end-to-end stack links `prompts/` and `src/` beside its build for it. `providersDir` reads the sources: a deployment of `dist/` alone would find no guide.
- **`TILLERLY_PORT` is not validated.** A non-numeric value gives `NaN` to `listen` and to the Vite proxy.
- **A provider default in the defaults.** The `datadog` connector's URL is Datadog's EU endpoint, a provider default rather than a company value: a new installation starts with it, whatever its Datadog site.

## Against the standards

- **`loadAppConfig` builds its tables of sources inside one function** (`reachOf`, `secretsOf`, `localSecret`, `credentialsKey` by source): every table exhaustive, but the function is long → its sources as named functions of their own, when it is next touched.
- **A default lives in `@default()`, and the code asks the row** — the five values of "Defaults stated in more than one place" that the schema also states (instances, interval, triage window, auth mode, priority) are restated in the constants, mappers, utils, services and the web → one statement in the owning module, read by the others; the web imports it from the contract.
- **A rule is declared once and read twice** — the port and host (the API's `local.constants.ts` and the Runner's `config.constants.ts`, a copy each by D96, `vite.config.ts`, `wait-for-api.mjs`); Vite's port (`DASHBOARD_DEV_PORT`, `vite.config.ts`); the workflow tool names (`WORKFLOW_TOOLS`, the `registerTool` calls of `mcp/tools/`, now held together by a test); the connector keys (literals and three constants); `PROJECT_ACTOR_TYPES` beside `projectActorTypeSchema` (now derived from the actors' definitions and checked against the schema by a test; `ACTOR_NAMES` is the definitions' `profile.name`) → one exported constant each (the tool names read by the registrars), imported by every reader.
- **Never trust input** — the API's variables go through schemas (`apiEnvironmentSchema`: the public URL, the key, the rate limits), but `resolvePort` reads `TILLERLY_PORT` with none (it can be `NaN`), in both packages → `TILLERLY_PORT` in a schema of each package's `config/`, failing at start with a message.
- **Read `process.env` only in `config/`** — in the Runner, `ClaudeBinaryUtils` (`PATH`), `ClaudeHarnessAdapter.readUsage`, `ClaudeServerListService`, `RunEnvironmentUtils` and `GitUtils` read it → `RUNNER_CONFIG` carries what they need (`PATH`, the variables a harness or git may receive).
- **Defaults that upgrade are a decision** — no owner updates a default connector's URL, auth mode or server name, a harness's name or a model's name once written, so a fix to one never reaches an existing installation (the actors' policies are the code's, and do) → ask the user how a changed default reaches existing installations (a migration, an explicit "restore defaults"), and record it.
- **"No team in the code"** (`CONTEXT.md`) — the defaults name no company's site or tools, but the `datadog` connector's URL is Datadog's EU endpoint, a provider default rather than a company value → how a default connector names its provider's site is a decision for the user.

## Tests

On a person's machine: [`app-config.spec.ts`](../apps/api/test/config/app-config.spec.ts) reads the service's environment over a keychain in memory — its secrets the keychain's, nothing written when all are there; every one made and written at the first start, the same read at the next; the database the role `tillerly_api`'s on the socket with no password; no public URL, SMTP server nor sender read, even left in the environment; a socket missing or relative, an item that is no key, another `TILLERLY_SECRETS` refused; and with no `TILLERLY_SECRETS` the keychain never reached (`UntouchedKeychain` throws on any read). [`keychain-secrets.spec.ts`](../apps/api/test/config/keychain-secrets.spec.ts): an item read, a missing one made of 32 random bytes in its encoding and kept, two machines' different. [`test-keychain.spec.ts`](../apps/api/test/config/test-keychain.spec.ts): the test keychain chosen only by a file named under plain Node, never under Electron's binary; its items written under the keychain's own accounts, the last kept, the file `0600`. [`mailer-module.spec.ts`](../apps/api/test/mailer/mailer-module.spec.ts): the mailer the configuration names.

[`app-config.spec.ts`](../apps/api/test/config/app-config.spec.ts), `loadAppConfig`: `TILLERLY_ENV=development` is development, none or an unknown one production; the development seed's person's default email, also when the variable is set empty or blank, and outside development whatever it is; one given, one with capitals and spaces read trimmed and in lower case, one that is no email refused. The public URL: in development without it the links are Vite's and the jobs reach the API's port; with it both are its origin (a trailing `/` dropped); production without it refused; an `http` URL of another machine, a path, a query, no URL, another scheme refused; `https` with a port and `http` on `127.0.0.1` or `localhost` taken. The key: its 32 bytes; missing (in development too), empty, 16 bytes or not base64 refused with the `openssl` command. The key of the stored credentials (D127): in production `TILLERLY_CREDENTIALS_KEY`'s bytes and no file named; in development `secret.key` of the data directory, the variable not read; in production missing, empty, 16 bytes or not base64 refused with the `openssl` command, never the value. [`crypto.service.spec.ts`](../apps/api/test/common/crypto.service.spec.ts): the variable's key opens what is encrypted and no file is written; with no `secret.key` one of 32 bytes is made `0600`, and read again at the next start. The rate limits: the defaults, each variable read, zero, negative, a fraction or no number refused. The development seed's person's password (D115): `TILLERLY_DEV_PASSWORD` read in development; missing, too short or too long refused, naming the variable and never the value; not needed in production. The sign-in's cookie: plain `tillerly_sign_in` in development without a public URL, `__Host-` and `Secure` with an `https` one. The platform token (D114): `TILLERLY_PLATFORM_TOKEN` kept as written; missing (in development too), empty, of 16 bytes, not base64 or equal to `TILLERLY_TOKEN_KEY` refused, saying how to make one, never naming the key. The database: `DATABASE_URL` read; missing (in development too), empty, of another engine or a SQLite file refused, the value never in the refusal. [`invitations.spec.ts`](../apps/api/test/integration/invitations.spec.ts): a joiner given their connectors at once. [`prompt-revisions.spec.ts`](../apps/api/test/custom-prompts/prompt-revisions.spec.ts): `PromptRevisionsService.recordDefaults` records eight revisions, none on a second start, one for an edited part (owned by [prompts-and-permissions](prompts-and-permissions.md)). [`tenancy.spec.ts`](../apps/api/test/integration/tenancy.spec.ts): `DevelopmentSeedService.prepare` runs the seed with the configuration's email and password in development, and writes nothing in production; a start with another `TILLERLY_DEV_PASSWORD` changes the development seed's person's password. [`runner-config.spec.ts`](../apps/runner/test/config/runner-config.spec.ts), `serviceApiDirOf`: the API of a checkout found from the Runner's build and from its sources, none for a Runner installed on its own — each case on a checkout made in a temporary folder, none on this repository, so that they pass outside it too (D172). [`runner-edition.spec.ts`](../apps/runner/test/config/runner-edition.spec.ts): the edition by an `app.asar` on the path; the data directory of each edition and platform, `XDG_DATA_HOME` read, `TILLERLY_DATA_DIR` over all; the application's services' labels apart from development's. Nothing tests `resolveDataDir` or `resolvePort` with and without the variables, `loadEnvironmentFile`, `loadApiPaths`, `loadRunnerConfig`, the order of `BootstrapService`, the idempotency of the three `ensureDefaults` (a second start changes nothing), the upgrade of an existing installation, or the preservation of the member's changes across a start.
