# HTTP edge

> **Owns** how a request reaches the API and how it is answered: `main.ts` and `setUpEdge` (`edge.ts`: host, port, the proxy it trusts, the `/api` prefix with `/mcp` outside it, the shutdown hooks; no dashboard, D106), the rate limits (`rate-limit/`, D97), `ZodValidationPipe`, the exception filter and the `{ code, message }` bodies on the wire, the cursor pages of `PaginationUtils`, and `GET /api/health` (`health/`, D125).
> **Depends on** [api-architecture](api-architecture.md), [configuration-and-bootstrap](configuration-and-bootstrap.md), [tenancy](tenancy.md).
> **Depended on by** [delivery](delivery.md), [security](security.md), [api-boundary](api-boundary.md), [server-state](server-state.md), [builder](builder.md), [runner](runner.md), [tenancy](tenancy.md).

Every page of the dashboard, every Runner and every agent session talks to the API over HTTP: on the member's machine, or through the HTTPS proxy in front of it ([D93](../CONTEXT.md#decisions), below). This node describes the edge they all go through, whatever the bounded context behind it: the paths, how input is parsed before a service sees it, what a refusal looks like, and how the long lists are paged (the [Pages policy](../CONTEXT.md#policies) of `CONTEXT.md`). The endpoints themselves, their bodies and their refusals are in the feature nodes; the threat model of this edge is in [security](security.md).

## Startup

[`main.ts`](../apps/api/src/main.ts) does six things, in order:

1. `loadEnvironmentFile()`: `apps/api/.env`, when there is one, read with Node's own `process.loadEnvFile` (no dependency; a variable the shell already set wins over the file). `TILLERLY_TOKEN_KEY` lives there ([D95](../CONTEXT.md#decisions)); `apps/api/.env.example` lists what the file may hold.
2. `loadAppConfig()` ([configuration-and-bootstrap](configuration-and-bootstrap.md)): it refuses to start without `TILLERLY_TOKEN_KEY`, in development too, and outside development without `TILLERLY_PUBLIC_URL`, saying which variable and how to make the key.
3. `NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, forceCloseConnections: true })`: the Express platform (`@nestjs/platform-express` 12, Express 5) and the default Nest logger, **without** Nest's default body parsers (which include `express.urlencoded`). `forceCloseConnections` makes `app.close()` destroy the open connections instead of waiting for them: the dashboard polls through Vite's keep-alive connection, which otherwise kept a stopping process alive and the restart of `npm run dev` (`node --watch`, [build-and-tooling](build-and-tooling.md)) waiting for it.
4. `setUpEdge(app, config)` ([`edge.ts`](../apps/api/src/common/edge.ts)), which the integration tests call too, so that they try the edge `main.ts` builds:
   1. `app.set('trust proxy', config.trustProxy)`: with `TILLERLY_PUBLIC_URL` set, `TRUSTED_PROXY`, `'loopback'` — Express reads `X-Forwarded-For` and `X-Forwarded-Proto` from a peer on loopback only, the proxy on this machine (below), so `req.ip` is the client's address the rate limits count by; without it, `false`, and no peer's are read, since no proxy is in front and any process on this machine could write them. The service listens on `127.0.0.1` anyway.
   2. `app.use(localAccessMiddleware(localAccessPolicy({ apiPort, dashboardDevPorts, dashboardUrl })))`, **before anything else**: the local access policy of [security](security.md) — the `Host` allowlist (this machine's names on the API's port, and on Vite's in development only, and the public URL's host), the cross-site refusal, the Runner's token on `/api/runner`, the `Origin` check on writes (Vite's origin in development only, and the public URL), JSON bodies only. (No token file is written here: a Runner's token is given by its pairing and checked by `RunnerTokenGuard`, [runner](runner.md#pairing-d54-d75).)
   3. `app.useBodyParser('json', { limit: JSON_BODY_MAX_BYTES })`: the JSON parser alone, its limit `JSON_BODY_MAX_BYTES`, 1,000,000 bytes (the Runner's protocol, [`common.constants.ts`](../apps/runner/src/protocol/common/common.constants.ts), which the Runner's relay reads too; one bound, no second spelling of it beside; body-parser's default, 100 kB, is under a Runner's listing of a folder of a few hundred clones, [workspace](workspace.md#scanning-the-repositories-folder)). A client that could send more cuts what it sends below it: the Runner cuts its listing of its worktrees to half of it ([runner](runner.md#the-worktrees-d84)).
   4. `app.setGlobalPrefix(API_PREFIX, { exclude: [MCP_PATH] })`: `api` and `mcp`, the routes of the protocol named once in the Runner's protocol, [`remote-runner.constants.ts`](../apps/runner/src/protocol/runs/remote-runner/remote-runner.constants.ts), read by the controllers, the local access policy and the Runner's client.
5. `app.enableShutdownHooks()`, with no argument: Nest listens to every signal of its `ShutdownSignal` list (SIGINT and SIGTERM among them) and runs the destroy hooks. The `onModuleDestroy` hooks run first — `PrismaService` (`$disconnect`), and the Runner's presence timers and the remote Runner's subscriptions ended; then `RunDispatchService.beforeApplicationShutdown` makes the runs that end meanwhile record nothing ([runs](runs.md)), and closing the server closes the Runner's stream (`forceCloseConnections`). The harnesses are the Runner process's: it stops them on its own signal ([runner](runner.md)).
6. `app.listen(config.port, config.host)` — `127.0.0.1` and `TILLERLY_PORT` (4100), behind a proxy too — then logs `API on http://127.0.0.1:<port> · data in <dataDir>` (the API's address: it serves no dashboard, D106).

One middleware is registered (the local access policy), one global exception filter, `DomainExceptionFilter`, which `CommonModule` provides as `APP_FILTER` ([api-architecture](api-architecture.md)), and two global guards, both `APP_GUARD`: `ThrottlerGuard`, which `RateLimitModule` provides (the rate limits, below), and `MemberGuard`, which `TenancyModule` provides: every route but those of the Runner, of the agents and of the platform (`@SignedInByToken()`) and those reached before signing in (`@BeforeSignIn()`: a person's ways in, D115, and `GET /api/health`, D125) is a member's, or `401 NOT_SIGNED_IN` ([tenancy](tenancy.md#the-member-guard)). No global pipe or interceptor, and `enableCors` is never called.

**The policy's origins**: `setUpEdge` builds the local access policy from
`AppConfig.dashboardOrigins` — the public URL's origin online, Vite's in development, none on a
person's machine, where only Tillerly Desktop's main process calls (D184) — and the hosts from them;
no origin is derived from `tillerly-app://dashboard`, whose `origin` is the string `"null"`.

## Behind a proxy (D93)

Online — and when it is tried on this machine — the service is reached through a reverse proxy, **Caddy**, which terminates HTTPS at `TILLERLY_PUBLIC_URL` and forwards to `127.0.0.1:<TILLERLY_PORT>`, where the service still listens alone. The proxy also serves the dashboard: the files `vite build` writes in `apps/web/dist`, with `index.html` for every path of the single-page app, so that the dashboard and the API are **one origin** — no CORS, and the `Origin` check holds ([D106](../CONTEXT.md#decisions)). Its configuration — tried on this machine, and on a server with the service under systemd — is kept with the plans of the hosted service, in `documents/plans/`. Both `Caddyfile`s set `keepalive 4s` on the `reverse_proxy`: Node closes a connection idle for 5 s (its default `keepAliveTimeout`, which `main.ts` leaves as it is), and Caddy, keeping its connections to the upstream 2 minutes by default, could send a request on one the moment Node closes it — the request gets no answer, status 0 at the client (a bottleneck the load tests found). Caddy closing first removes the race.

```mermaid
flowchart LR
    B["Browser"] -- "https://&lt;TILLERLY_PUBLIC_URL&gt;" --> C
    R["A member's Runner"] -- "https:// … /api/runner, /mcp" --> C
    subgraph Host["The control plane's host"]
        C["Caddy: TLS, X-Forwarded-For, X-Forwarded-Proto"]
        D[("apps/web/dist")]
        A["The API on 127.0.0.1:4100<br/>trust proxy = loopback, TILLERLY_PUBLIC_URL set"]
        C -- "every other path" --> D
        C -- "/api/*, /mcp, on loopback" --> A
    end
```

What the service takes from the public URL (`AppConfig.dashboardUrl`, `TILLERLY_PUBLIC_URL` when it is set, and `publicHosts`, its name, [configuration-and-bootstrap](configuration-and-bootstrap.md)):

| What | Without `TILLERLY_PUBLIC_URL` (development) | With it |
| --- | --- | --- |
| the link of an invitation, the link a Runner prints to be paired | `http://127.0.0.1:5173/…`, Vite | `<TILLERLY_PUBLIC_URL>/…` |
| the hosts a confined session's commands never reach (`RunPlannerService`, the job's `unreachableHosts`, D94) | the code host's only | the code host's and the public URL's name (none when it is the loopback) |
| the hosts and origins the local access policy admits | this machine's names, on 4100 and 5173 | the same in development, and the public URL's host and origin; outside development Vite's port is none (`dashboardDevPorts` empty) |
| the client's address the rate limits count by | `127.0.0.1`, everyone's: `X-Forwarded-For` is read from nobody (`trust proxy` off) | `X-Forwarded-For`, given by the proxy on loopback |

`TILLERLY_PUBLIC_URL` is never the API's own port on this machine (`http://127.0.0.1:<TILLERLY_PORT>`, `localhost` too): it would make the API's port the dashboard's origin, which serves no page (D106), and the configuration refuses it at start, naming `TILLERLY_PORT`.

A session never reaches `/mcp` itself (D94): it calls its Runner's relay on `127.0.0.1`, which sends the call to the URL the Runner was paired with — `<TILLERLY_PUBLIC_URL>/mcp` online — with its own token beside the run's ([workflow-mcp](workflow-mcp.md), [runner](runner.md#the-relay-of-the-workflow-mcp-server)). The public URL must be a name or an IPv4 address (an IPv6 literal is refused at start): it is a host a sandbox denies by name.

## Rate limits (D97)

[`RateLimitModule`](../apps/api/src/rate-limit/rate-limit.module.ts), with `@nestjs/throttler` (6.7.1, D97): in memory, as one instance of the service holds (D23), so a restart forgets them; by the client's address, `req.ip` normalized (`ClientAddressUtils`: an IPv4 mapped in IPv6 as the IPv4, an IPv6 by its /64), which both the throttler (its `getTracker`) and the rejected tokens read.

| Limit | Variable, default | Counts | Refusal |
| --- | --- | --- | --- |
| each route | `TILLERLY_RATE_LIMIT_PER_MINUTE`, 1200 a minute | the requests of one address to one route — the throttler's key is the controller, the handler, the throttler and the address, so each route counts apart: the dashboard, the Runner and the agents; in development they are all `127.0.0.1` | `429 TOO_MANY_REQUESTS` "Too many requests: try again in a minute." (`RateLimitGuard`, the filter's `HTTP_CODES`), with the standard `Retry-After` in seconds beside the throttler's own `Retry-After-requests` (`Retry-After-tokenless` for the row below) |
| the tokenless routes | `TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE`, 60 a minute, on each | the requests to the controllers and handlers marked `@TokenlessRoute()`, which anyone who reaches the service can send: the pairing's request and claim — a Runner asks every 3 s (`PAIRING_ASK_EVERY_MS`), 20 times a minute —, and, through `@BeforeSignIn()` (D115), `POST /api/sign-in`, `POST /api/invitations/lookup` and `POST /api/invitations/join`, `POST /api/password-links/lookup` and `POST /api/password-links/use`, and `GET /api/health` (D125), which a check from outside calls every 2 minutes: one tier for every route reached before any token or sign-in, shared by the user's choice, the wrong passwords' own count (below) being what stops a guess | the same |
| rejected tokens | `TILLERLY_RATE_LIMIT_AUTH_FAILURES`, 10, within `TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES`, 10 | a Runner's token `RunnerTokenGuard` refuses (an `UnauthenticatedError`: no Runner has it, or it is revoked), a run token `McpController` does not know for the member of the Runner that relays it, a token `PlatformTokenGuard` refuses as not the platform's (D114) ([`AuthFailuresService`](../apps/api/src/rate-limit/auth-failures.service.ts)); each kind of token apart (`FAILURE_KINDS`), and any other failure of a check — a database busy — not at all (`COUNTED_FAILURES`) | past the limit, every **rejected** token of the address of that kind, until a whole window passes from the last: `429 TOO_MANY_AUTH_FAILURES` in place of its own `401` (a `TooManyError`, `{ code, message }` through the filter, on `/mcp` too). A right token passes, whatever its address's failures |
| wrong passwords (D115) | the same two variables; a super admin's email `STRICT_FAILURE_LIMITS`, 5 within 30 minutes, constants of the code (D116) | a sign-in's password `UsersService.userWithPassword` does not match (`SIGN_IN_REFUSED`, `unauthenticated`), or a change of password's current one (`CURRENT_PASSWORD_WRONG`), counted on two keys at once — its address (`password:<address>`) and the email it named (`password:account:<email>`), each a `GuardedKey` with its strictness, `standard` or `strict` (the email's by its user's kind, `FAILURE_STRICTNESS` of the sign-ins), which `guarding` turns into a `LimitedKey` with its limits — by `AuthFailuresService.guarding`, each attempt counted before its check and given back when it was no failure, so attempts sent at once count each other; any other failure not at all | past the limit of **either** key, **every** attempt, the right password too, until that key's window ends: `429 TOO_MANY_ATTEMPTS` "Too many attempts: try again in N minutes." (`TooManyAttempts`, the longest wait of the two keys) |

Each variable is a whole number above zero, refused at start otherwise. The two throttlers are `ThrottlerModule`'s named throttlers, `requests` and `tokenless`; the second skips every route not marked (`skipIf`, reading the `TOKENLESS_ROUTE` metadata with Nest's `Reflector`). The rejected tokens are not the throttler's: it counts requests before a route runs, never their outcome, so `AuthFailuresService` keeps its own windows (`FailureWindowUtils`, which holds every decision over them), by `<kind>:<address>` (`ClientAddressUtils.failureKeyOf`). **A right token is never refused**: a token of 256 bits is not guessed, so refusing a right one protects nothing, while it let anyone sharing a Runner's address — an office's NAT, an IPv6 /64 — keep it out with ten wrong tokens every ten minutes, and the run tokens a restart of the API forgets until the Runner's hello brings them back refuse every session of the address. The token is read first and its rejection counted after, so concurrent wrong tokens cannot all pass a check made before the first is counted. **A password is the opposite** (D115): a person chooses it and it can be guessed, so past the limit the right one is refused too — a guess learns nothing —, and the email is counted beside the address, so that many addresses against one person are stopped as well; `guarding` refuses before the check (`FailureWindowUtils.attemptsRefusal`) and counts a rejection after it on every key (`recordIfRejected`), each key held to its own limits. It keeps at most `FAILURE_WINDOWS_MAX` (10,000) addresses: past it, the ended windows go, then those touched longest ago.

```mermaid
sequenceDiagram
    autonumber
    participant C as A client (one address)
    participant T as ThrottlerGuard
    participant G as RunnerTokenGuard / McpController / PlatformTokenGuard
    participant F as AuthFailuresService
    C->>T: a request with a token
    T->>T: past the requests a minute? → 429 TOO_MANY_REQUESTS
    T->>G: on
    G->>G: the token: the Runner's hash (HMAC, D95), the run's context, or the platform's (D114)
    alt it matches
        G-->>C: the route answers, whatever the address's failures
    else it matches nothing
        G->>F: counting / recordFailure(kind:address)
        alt the address was past TILLERLY_RATE_LIMIT_AUTH_FAILURES in its window
            F-->>G: TooManyAuthFailures (the window renewed)
            G-->>C: 429 TOO_MANY_AUTH_FAILURES
        else
            G-->>C: 401, its own refusal
        end
    end
```

**The codes sent to an email**: `CodeSendsService` counts the codes a registration or a reset asks for each email, three in 15 minutes (`CODE_SEND_LIMITS`), by `FailureWindowUtils.attempt` — which takes the refusal to answer, `TooManyAttempts` by default —, and refuses the fourth `429 TOO_MANY_CODES_SENT`. Its refusal is a `TooManyUntilError`, which says its wait: the exception filter answers it, as a `BusyError`, with `Retry-After` in seconds ([registrations](registrations.md#the-codes)).

## Three kinds of paths

| Path | Served by |
| --- | --- |
| `/api/…` | the routes of the modules' controllers. A controller of the work is a `@TenantController(path)` and its routes are under `/api/tenants/:tenantId/<path>` alone ([tenancy](tenancy.md#the-member-guard), D174); those of an empty path (harnesses, overview, follow-up, work) put theirs straight under the tenant (`/api/tenants/:tenantId/harnesses`, `…/models/:id`, `…/alerts`, `…/tickets/:id/resume`…). The person's own, the Runner's, the agents' and the platform's are `@Controller()`s outside a tenant. Four controllers share a prefix with another module's (`ProjectTriageController` under `projects`, `ReassignController` under `plans`, the password links' `MemberPasswordLinkController` under `members` and the sign-ins' `PasswordController` under `me`). `/api/runner/…` is the Runner process's, not the dashboard's: [`RunnerController`](../apps/api/src/runs/remote-runner/runner.controller.ts), its stream of Server-Sent Events (`GET /api/runner/events`, Nest's `@Sse`, the one route that answers `text/event-stream`), its configuration and its seven POSTs, admitted with the Runner's token only ([runner](runner.md#the-protocol)); and `RunnerPairingController`'s two POSTs (`/api/runner/pairings`, `/api/runner/pairings/claim`), a Runner's before it has a token. |
| `/mcp` | [`McpController`](../apps/api/src/mcp/mcp.controller.ts): `POST` is the workflow MCP server, `GET` and `DELETE` answer 405. See [workflow-mcp](workflow-mcp.md). |
| anything else | `404 ROUTE_NOT_FOUND`: the API serves no dashboard (below). |

**The dashboard.** The API never serves it, in any environment ([D106](../CONTEXT.md#decisions)): its port answers `/api` and `/mcp` only, and a page of that port is no origin the [local access policy](security.md) admits. In development the dashboard runs on Vite at 5173, which proxies `/api` to `http://127.0.0.1:<TILLERLY_PORT>` and holds each call up to 30 s while the API restarts ([`vite.config.ts`](../apps/web/vite.config.ts), plugin `wait-for-api`).

## Input validation

[`ZodValidationPipe<T>`](../apps/api/src/common/pipes/zod-validation.pipe.ts) takes a zod schema, runs `safeParse` on the value and returns `result.data` — so `.trim()`, `.default()` and `z.coerce` take effect before the handler runs. On failure it throws [`RequestRejected`](../apps/api/src/common/common.errors.ts) with `z.prettifyError(result.error)` as its message and the issues as `{ path, message }` (the path joined with dots). It is instantiated per parameter (`@Body(new ZodValidationPipe(schema))`); there is no global pipe. Every schema is in the module's `<module>.validators.ts`; `ConnectorsController` and `HarnessesController` take the credential bodies from `credentials/credentials.validators.ts`, since a connector's credential and the harness API key are credentials.

| Controller | Routes | Bodies through the pipe | Queries through the pipe | Path parameters |
| --- | --- | --- | --- | --- |
| [`ActorsController`](../apps/api/src/actors/actors.controller.ts) `/api/actors` | 3 | 2 of 2 | — | `:id` validated (`actorIdParamSchema`) |
| [`BuilderController`](../apps/api/src/builder/builder.controller.ts) `/api/builder-tickets` | 5 | 1 of 1 | 1 of 1 | `:id` raw |
| [`ConnectorsController`](../apps/api/src/connectors/connectors.controller.ts) `/api/connectors` | 8 | 4 of 4 | — | `:id` raw |
| [`FollowUpController`](../apps/api/src/follow-up/follow-up.controller.ts) `/api` | 1 | — | — | `:id` raw |
| [`HarnessesController`](../apps/api/src/harnesses/harnesses.controller.ts) `/api` | 9 | 3 of 3 | — | `:id` raw |
| [`InvitationsController`](../apps/api/src/invitations/invitations.controller.ts) `/api/invitations` | 5 | 2 of 2 | — | `:id` validated (`invitationIdParamSchema`) |
| [`MeController`](../apps/api/src/members/me.controller.ts) `/api/me` | 1 | — | — | — |
| [`MembersController`](../apps/api/src/members/members.controller.ts) `/api/members` | 2 | 1 of 1 | — | `:id` validated (`memberIdParamSchema`) |
| [`OverviewController`](../apps/api/src/overview/overview.controller.ts) `/api` | 1 | — | — | — |
| [`PlansController`](../apps/api/src/plans/plans.controller.ts) `/api/plans` | 19 | 9 of 9 | 1 of 1 | `:id`, `:ticketId`, `:adrId`, `:termId` raw |
| [`ProjectTicketsController`](../apps/api/src/builder/project-tickets/project-tickets.controller.ts) `/api/project-tickets` | 1 | — | 1 of 1 | — |
| [`ProjectTriageController`](../apps/api/src/runs/views/project-triage.controller.ts) `/api/projects` | 1 | — | — | `:id` raw |
| [`ProjectsController`](../apps/api/src/projects/projects.controller.ts) `/api/projects` | 6 | 3 of 3 | 1 of 1 | `:id` raw |
| [`ReassignController`](../apps/api/src/reassign/reassign.controller.ts) `/api/plans` | 2 | 1 of 1 | — | `:id` raw |
| [`RunnerController`](../apps/api/src/runs/remote-runner/runner.controller.ts) `/api/runner` | 9 | 6 of 6 | — | `:id` raw |
| [`RunnerPairingController`](../apps/api/src/runners/runner-pairing.controller.ts) `/api/runner/pairings` | 2 | 2 of 2 | — | — |
| [`RunnersController`](../apps/api/src/runners/runners.controller.ts) `/api/runners` | 3 | 1 of 1 | — | — |
| [`RunsController`](../apps/api/src/runs/views/runs.controller.ts) `/api/runs` | 5 | — | 2 of 2 | `:id` raw |
| [`SettingsController`](../apps/api/src/settings/settings.controller.ts) `/api/tenants/:tenantId/workspace` | 2 | 1 of 1 | — | — |
| [`TeamsController`](../apps/api/src/teams/teams.controller.ts) `/api/teams` | 5 | 3 of 3 | — | `:id` and `:memberId` validated (`teamIdParamSchema`, `memberIdParamSchema`) |
| [`TriagesController`](../apps/api/src/runs/views/triages.controller.ts) `/api/triages` | 2 | — | 1 of 1 | `:id` raw |
| [`WorkController`](../apps/api/src/work/work.controller.ts) `/api` | 7 | 1 of 1 | 2 of 2 | `:id` raw |
| [`McpController`](../apps/api/src/mcp/mcp.controller.ts) `/mcp` | 3 | none: `req.body` (parsed by `express.json`) goes to the MCP transport, and each tool's zod `inputSchema` (`mcp.validators.ts`) checks its arguments | — | — |

Every body and every query string of `/api` goes through the pipe. Of the path parameters, only some are validated — by `idParamSchema` (`common.validators.ts`: `z.string().min(1).max(128)`), which the actors, the invitations, the members and the teams name after their id; the others are ids passed to the repositories as raw strings. An unknown id is refused by the service: a read then `assertFound` (`404 RUN_NOT_FOUND` "Run x not found"), or a conditional write then `assertAffected` (`MembersService.setRole` answers `404 MEMBER_NOT_FOUND`).

Query conventions: a boolean arrives as `booleanFlagSchema` (`z.enum(['true', 'false'])`) and the controller compares it with `=== 'true'` (`includeDone`, `open`, `done`; each is `false` when absent). A number arrives through `z.coerce.number()`. A paged list extends its schema with `pageQuerySchema.shape`, or is `pageQuerySchema` itself (`listTriagesQuerySchema`).

**`POST` routes with no body** (no `@Body` parameter at all), 15 of them: `/api/connectors/:id/check`, `/api/harnesses/:id/select`, `/api/harnesses/:id/check`, `/api/harnesses/:id/usage/refresh`, `/api/plans/:id/tickets/:ticketId/implement`, `/api/plans/:id/publish`, `/api/plans/:id/implement`, `/api/projects/scan`, `/api/projects/:id/triage`, `/api/runs/:id/cancel`, `/api/builder-tickets/:id/qa-done`, `/api/tickets/:id/resume`, `/api/human-actions/:id/done`, `/api/human-actions/:id/reopen`, and the Runner's `/api/runner/runs/:id/accepted`. Why it matters is in [security](security.md).

## Errors on the wire

A service refuses by throwing a domain error: a class of its module's `*.errors.ts` that extends one of the seven kinds — `NotFoundError`, `ConflictError`, `RejectedError`, `ForbiddenError`, `UnauthenticatedError`, `TooManyError` and `BusyError` of the API's [`domain-error.ts`](../apps/api/src/common/domain-error.ts) (the Runner has its own copy of the first three, [`domain-error.ts`](../apps/runner/src/common/domain-error.ts), D96) — and carries a stable `code` and an English `message`. No `HttpException` is constructed anywhere in `src/`. [`DomainExceptionFilter`](../apps/api/src/common/filters/domain-exception.filter.ts) (`@Catch()`, every exception) maps the kind to a status through `DOMAIN_ERROR_STATUS` ([`common.constants.ts`](../apps/api/src/common/common.constants.ts)), the table the MCP endpoint reads too, and answers `{ code, message }`:

| What reached the filter | Status | Body |
| --- | --- | --- |
| a `NotFoundError` | 404 | `{ "code": "RUN_NOT_FOUND", "message": "Run x not found" }` |
| a `ConflictError` | 409 | e.g. `{ "code": "CONNECTOR_KEY_TAKEN", … }`; `ACCOUNT_EXISTS` "You already have an account with this email: sign in, then join." (a join of an email that has a user, D115, [tenancy](tenancy.md#joining-with-a-password)); `SUPER_ADMIN_NOT_A_MEMBER`, `SUPER_ADMIN_EMAIL_TAKEN` (D116) |
| a `RejectedError` | 400 | e.g. `TRACKER_REQUEST_FAILED`, `BITBUCKET_REQUEST_FAILED` (the clients' errors carry Jira's or Bitbucket's `status` beside, not on the wire); `PASSWORD_IS_EMAIL` "Choose a password that is not your email." (D115) |
| a `ForbiddenError` | 403 | e.g. `TICKET_HELD_BY_ANOTHER`, and the guard's `NOT_A_MEMBER`, `NOT_IN_A_TEAM` ([tenancy](tenancy.md#the-member-guard)); `NOT_A_SUPER_ADMIN`, a sign-in on the platform's routes that is no super admin's (D116, [tenancy](tenancy.md#the-control-panel)) |
| a `TooManyError` | 429 | `TOO_MANY_AUTH_FAILURES`, `TOO_MANY_ATTEMPTS` (the rate limits, above) |
| a `BusyError` | 503, with `Retry-After` (its `retryAfterSeconds`; `RETRY_AFTER_HEADER`, [`common.constants.ts`](../apps/api/src/common/common.constants.ts)) | `BUSY_TRY_AGAIN` "The service is busy with the same data: try again in a moment.", `Retry-After: 1` — a transaction PostgreSQL refused for a conflict at each of its attempts (D122, [persistence](persistence.md)); the same request passes when asked again. The dashboard shows its own sentence for it, the errors bundle's one entry (below); a read of the dashboard asks again once, as for any 5xx, a write never; a Runner's `POST` is `failed`, and its outbox sends it again |
| an `UnauthenticatedError` | 401 | `NOT_SIGNED_IN` "Sign in to use the service." ([tenancy](tenancy.md#the-identity-port)); `SIGN_IN_REFUSED` "Email or password is wrong." — the same for an email nobody has, a user with no password and a wrong one (D115, [tenancy](tenancy.md#signing-in)); `CURRENT_PASSWORD_WRONG` "Your current password is wrong."; `PLATFORM_TOKEN_REQUIRED` from `PlatformTokenGuard` (D114); a Runner's `RUNNER_NOT_PAIRED`, `RUNNER_REVOKED`, `PAIRING_EXPIRED` ([runner](runner.md)) |
| `RequestRejected`, from the pipe | 400 | `{ "code": "REQUEST_REJECTED", "message": <z.prettifyError: one line per issue, marked with a cross glyph, each followed by "→ at <path>">, "issues": [{ "path", "message" }] }`. A path parameter has no path: its issue says `"path": ""` |
| a Nest `HttpException` Nest raises itself | its status | `{ code, message }` with `code` from the filter's `HTTP_CODES`: `404 ROUTE_NOT_FOUND` "Cannot GET /api/…" (no route matched), `400 REQUEST_REJECTED` with the parser's text and no `issues` (a malformed JSON body, or a malformed percent-encoding in the path: the Express adapter turns both into a `BadRequestException`), `429 TOO_MANY_REQUESTS` from `ThrottlerGuard`, `HTTP_ERROR` for any other status |
| a refusal of body-parser that is no `HttpException`, read by `parserErrorSchema` (an `http-errors` error with a 4xx `status`) | its status | `{ code, message }` with `code` from `HTTP_CODES`: `413 PAYLOAD_TOO_LARGE` "request entity too large" for a body over `JSON_BODY_MAX_BYTES` (1,000,000 bytes), `HTTP_ERROR` for another status (`415` for an unsupported charset) |
| anything else: a `ZodError` from a `.parse` in a service or a client, a Prisma error, any `Error` | 500 | `INTERNAL_ERROR`: `{ "code": "INTERNAL", "message": "Internal error" }`; the filter logs `Unexpected failure: <message>` with the stack |
| a handler marked `@HttpCode(204)` (39 of them at the last count: the deletes and revokes — the platform's included —, a run's cancel, publish, the two implements, Reassign, a member's deactivation, the Runner's `POST`s, signing in and out, `POST` and `DELETE /api/sign-in`, D115, a password link used and a password changed, `POST /api/password-links/use` and `POST /api/me/password`) | 204 | no body |
| a handler marked `@HttpCode(202)` (a harness's check and its usage's refresh: the member's Runner is asked, and answers on its own) or `@HttpCode(200)` (the five `POST`s that answer what they found: accepting an invitation, reading one's offer and joining with it — `lookup`, `join`, D115 —, reading whose a password link is — its `lookup` —, a Runner's claim of its pairing) | that status | the handler's answer |
| a request the local access policy refuses, before any route ([security](security.md)) | 400, 403, 401 or 415 | `{ "code": "PATH_TARGET_REQUIRED" \| "HOST_NOT_ALLOWED" \| "CROSS_SITE_REQUEST" \| "RUNNER_TOKEN_REQUIRED" \| "PLATFORM_LOCAL_ONLY" \| "PLATFORM_TOKEN_REQUIRED" \| "ORIGIN_NOT_ALLOWED" \| "JSON_REQUIRED", "message": … }`, answered by the middleware itself |

**Where they are.** Each module's `*.errors.ts`, every class of one of the seven kinds (not found, conflict, rejected, forbidden, unauthenticated, too many, busy); two abstract kinds of `connectors.errors.ts`, `TrackerError` and `CodeHostError`, have one subclass each, `JiraError` and `BitbucketError`. Planning has the most (`plans.errors.ts`). `ALREADY_INVITED` is the one code two classes share (`AlreadyInvited`, `AlreadyInvitedUnseen`). Several are thrown outside their module: `ResolversNeedEnabledProject` (`projects/projects.errors.ts`) by the Builder, the follow-up and the plans; `UnknownRepository` by the Builder; `PlanAlreadyPublishing` (`runs/runs.errors.ts`) by the plans; `TicketNotFound` and `TicketNotYours` (`work/work.errors.ts`) by the follow-up; `TeamNotFound` and `AlreadyInAnOrganization` by the invitations; `MemberNotFound` by the teams, the password links and deactivation; `ConnectorNotFound` by the projects; `NotSignedIn` (`members/members.errors.ts`) by the sign-ins (`SignInsService.userOf`, which the identity port asks); `AccountExists` (`users/users.errors.ts`) by the invitations' join, `BusyTryAgain` (`prisma/prisma.errors.ts`) by `PrismaTransactions`, for any unit of work, `TooManyAttempts` (`rate-limit/rate-limit.errors.ts`) by `AuthFailuresService` for the sign-ins; and `RequestRejected` (`common/common.errors.ts`) by the pipe. The Runner throws domain errors of its own (`HarnessUsageNotTold`, `HarnessBinaryNotFound` of its `harnesses.errors.ts`; `HarnessAdapterMissing`, `HARNESS_ADAPTER_MISSING`, of its harness registry, which the API's registry of descriptors throws too, from its own `harnesses.errors.ts`); a refusal of the Runner's never reaches this filter, which is the API's alone. `ClaudeUsageError` (the Runner's `harnesses/claude/claude.errors.ts`) is a plain `Error`, caught by the Runner's usage reading (`RunnerHarnessesService`): it never reaches the filter.

**The sign-in's cookie** (D115, [tenancy](tenancy.md#signing-in)). Four handlers set a header of their own, with `@Res({ passthrough: true })` so that Nest still answers: `POST /api/sign-in`, `POST /api/invitations/join` and `POST /api/password-links/use` `Set-Cookie: <name>=<token>; Path=/; HttpOnly; SameSite=Strict; Max-Age=<seconds>` (2592000, a super admin's 28800) (`; Secure` and the name `__Host-tillerly_sign_in` when `TILLERLY_PUBLIC_URL` is `https`, `tillerly_sign_in` otherwise), `DELETE /api/sign-in` the same name emptied with `Max-Age=0` (`SignInCookieUtils`). A refused request sets no cookie: the refusal is thrown before the header is written. Every request of the dashboard then carries `Cookie`, which the member guard hands to the identity port; no route reads another cookie, and the API registers no cookie parser — `SignInCookieUtils.tokenOf` reads its own from the header.

The dashboard reads `{ code, message }` into `ApiError` ([`client.ts`](../apps/web/src/lib/http/client.ts), [api-boundary](api-boundary.md)) and leaves the `issues` out, since its forms check a body with the same schema first: a refusal without `code` and `message`, or a body that is not JSON, is `UNREADABLE_RESPONSE`, a request that never reached the API `NETWORK`. `ErrorNotice` shows the errors bundle's sentence for the `code`, else the API's `message` ([`error-sentence.ts`](../apps/web/src/lib/http/error-sentence.ts)); the bundle holds a code only when its refusal carries no names or values, so every other domain error's `message` is user-facing copy, in English (row "A refusal is shown in the API's own English message", [CONTEXT.md](../CONTEXT.md#decisions)). Its one entry is `BUSY_TRY_AGAIN`, "The service is busy with other work right now. Try again in a moment." (D122).

**On `/mcp`** the transport errors are JSON-RPC objects, `{ "jsonrpc": "2.0", "error": { "code": -32000, "message": … }, "id": null }`: 401 "Unknown or expired run token", 405 "Method not allowed", (the refusals before the handler are no JSON-RPC: `{ code, message }` — a `429` from `ThrottlerGuard` or `TOO_MANY_AUTH_FAILURES`, a request without its Runner's token `401 RUNNER_TOKEN_REQUIRED` from the policy or `RUNNER_NOT_PAIRED`, `RUNNER_REVOKED` from `RunnerTokenGuard`, D94), and for a request that fails (logged as `Request of run <id> failed: …`) the status of `DOMAIN_ERROR_STATUS` with its message when it is a domain error, else 500 "Internal error". A tool that fails returns a tool result through `ToolResultUtils.guarded`: `isError: true`, the domain error's message as text and `_meta: { code }` — the same words the dashboard shows; any other failure answers "Internal error" with `_meta: { code: 'INTERNAL' }` and is logged as `Tool failed: …` ([workflow-mcp](workflow-mcp.md)).

## Pages

[`PaginationUtils`](../apps/api/src/common/utils/pagination.utils.ts) implements the cursor of the Pages policy: a page names its last item and the next page starts after it.

- `PAGE_SIZE = 50`, `MAX_PAGE_SIZE = 200` ([`common.constants.ts`](../apps/api/src/common/common.constants.ts)).
- `pageQuerySchema` ([`common.validators.ts`](../apps/api/src/common/common.validators.ts)): `before` (string, at least one character, optional) and `limit` (`z.coerce` integer 1..200, optional).
- `Page<T>` is `{ items: T[]; next: string | null }`; `next` is null on the last page ([`common.interface.ts`](../apps/api/src/common/common.interface.ts)).
- `args({ before, limit })` gives the Prisma arguments: `take: (limit ?? 50) + 1`, and with a cursor `cursor: { id: before }, skip: 1`. Reading one row more than the page tells whether another follows.
- `pageOf(rows, { limit })` cuts the extra row into a `PageSlice` `{ rows, next }`: more rows than the page → the first `size` rows and `next` = the id of the last one kept; otherwise all rows and `next: null`.
- `slice(items, { before, limit })` does the same over a list already in memory. A `before` that is no longer in the list returns `{ rows: [], next: null }`: the list ends instead of starting over.

| Endpoint | Reader | Order (with its tiebreaker) | Mechanism |
| --- | --- | --- | --- |
| `GET /api/runs` | `RunsService.list` → `RunViewsRepository.page` | `queuedAt` desc, `id` desc | `args` + `pageOf` in SQL |
| `GET /api/tickets` | `TicketsService.list` → `TicketRepository.page` | `updatedAt` desc, `id` desc | `args` + `pageOf` in SQL |
| `GET /api/human-actions?done=true` | `HumanActionsService.list` → `HumanActionRepository.pageDone` | `doneAt` desc, `id` desc | `args` + `pageOf` in SQL. With `done` false or absent, the open items are listed in full (`listOpen`, `createdAt` asc, `id` asc) with `next: null` |
| `GET /api/triages` | `RunsService.triages` → `RunViewsRepository.pageTriages` | `queuedAt` desc, `id` desc | `args` + `pageOf` in SQL |

The tickets and the human actions are the viewer's own, the runs and the triages the organization's. `slice` serves no endpoint today. The dashboard sends `before` from the previous `next` and never sends `limit` (`usePagedQuery`, [`use-paged-query.ts`](../apps/web/src/lib/query/use-paged-query.ts)), so its pages are always 50. `GET /api/runs/:id/logs` is not paged this way: it takes `afterSeq` (default 0) and `limit` (default 1,000, at most `MAX_LOG_LINES`, 2,000). `GET /api/projects/import` pages the code host's repositories by its own page number (`page`, 1 to 1,000), not by this cursor ([workspace](workspace.md)).

## Whether the service answers (D125)

`GET /api/health` ([`health.controller.ts`](../apps/api/src/health/health.controller.ts)) is what
the monitoring's synthetic check calls from outside, through the proxy, every 2 minutes.
No sign-in and no token:
`@BeforeSignIn()` leaves it to the tight throttler, and the local access policy lets it through as it
is — a `GET` with the public `Host` and no `Sec-Fetch-Site` needs no `Origin`. It sends `SELECT 1` on
a connection of the pool and races it against `DATABASE_ANSWER_TIMEOUT_MS` (2 s): the answer is
`200 {"status":"ok"}`, and a refusal or no answer in time — the database down, unreachable, or every
connection of the pool taken — is `503 {"status":"unavailable"}`. Nothing else: no version, no
figure, nothing of an organization. Its door is in the isolation audit with the scope `none`
([tenancy](tenancy.md#the-doors)).

```mermaid
sequenceDiagram
    participant G as Synthetic check
    participant C as Caddy
    participant A as API: GET /api/health
    participant P as PostgreSQL
    G->>C: GET https://<public name>/api/health
    C->>A: 127.0.0.1:4100, X-Forwarded-For
    A->>P: SELECT 1
    alt answered within 2 s
        P-->>A: 1
        A-->>G: 200 {"status":"ok"}
    else refused, or 2 s past
        A-->>G: 503 {"status":"unavailable"}
    end
```

## A Tillerly Desktop under the minimum (D173)

Tillerly Desktop names its version on every request (`Tillerly-Client: desktop/<version>`, D175). A
version stays supported for ninety days after a newer one is released (`DESKTOP_SUPPORT_DAYS`); the
minimum is the oldest still supported, read from
[`DESKTOP_RELEASES`](../apps/api/src/desktop-versions/desktop-versions.constants.ts) — a row per
release, written at each release of the server, which is released first (D126), and empty
until the first: no version is under a minimum yet. A version newer than the server knows is
supported. [`desktopVersionMiddleware`](../apps/api/src/desktop-versions/desktop-version.middleware.ts),
the second middleware of `setUpEdge` after the local access policy, answers any request of an older
one `426` with the protocol's `updateRequiredAnswerSchema` — `{ code: 'UPDATE_REQUIRED', message,
minimum }` —, on any route, before the routes and the body parser; the dashboard shows the update
screen for it ([runner-app](runner-app.md)). The fake control plane answers the same once a test
sets its minimum (`POST /_control/desktop-minimum`, [fake-control-plane](fake-control-plane.md)):
the API's constant stays its releases' alone, so the screen is proven against the fake, the rule by
the tests below.

## Where it lives

| File | Role |
| --- | --- |
| [`apps/api/src/main.ts`](../apps/api/src/main.ts) | the bootstrap: `apps/api/.env`, the configuration, no default parsers, the edge, shutdown hooks, listen |
| [`apps/api/src/common/edge.ts`](../apps/api/src/common/edge.ts) | `setUpEdge`: the proxy trusted on loopback with a public URL (`AppConfig.trustProxy`: `TRUSTED_PROXY` or `false`), the local access middleware first, then the minimum of Tillerly Desktop, JSON only, the prefix; `main.ts` and the integration tests call it |
| [`apps/api/src/desktop-versions/`](../apps/api/src/desktop-versions/desktop-version.middleware.ts) | the minimum of Tillerly Desktop (D173): `DESKTOP_RELEASES`, `DESKTOP_SUPPORT_DAYS`, `DesktopVersionsUtils` (a header's version, the minimum at a moment, two versions compared), `desktopVersionMiddleware`; the `426`'s code and answer are the protocol's (`protocol/desktop/`) |
| [`apps/api/src/rate-limit/rate-limit.module.ts`](../apps/api/src/rate-limit/rate-limit.module.ts), [`rate-limit.guard.ts`](../apps/api/src/rate-limit/rate-limit.guard.ts) | the two named throttlers (`THROTTLERS`, `RATE_WINDOW_MS`, `RATE_LIMITED_MESSAGE`, `rate-limit.constants.ts`; `RETRY_AFTER_HEADER` in `common.constants.ts`, which the exception filter sets too) and `RateLimitGuard` as `APP_GUARD` — `ThrottlerGuard`, which names its `Retry-After` after each named throttler, with the standard `Retry-After` set too; global, exporting `AuthFailuresService` and `ClientAddressUtils` — Nest builds `RunnerTokenGuard` in the module of each controller that uses it |
| [`apps/api/src/rate-limit/tokenless-route.decorator.ts`](../apps/api/src/rate-limit/tokenless-route.decorator.ts) | `@TokenlessRoute()`: the tight throttler counts the controller (`RunnerPairingController`) or the handler — the six of `@BeforeSignIn()` ([`members/before-sign-in.decorator.ts`](../apps/api/src/members/before-sign-in.decorator.ts), D115, D125) |
| [`apps/api/src/health/`](../apps/api/src/health/health.controller.ts) | `GET /api/health` (D125): `HealthController` (`@BeforeSignIn()`, the status set from `SERVICE_STATUS_HTTP`), `HealthRepository` and `PrismaHealthRepository` (`SELECT 1` raced against `DATABASE_ANSWER_TIMEOUT_MS`), `ServiceHealthView` (`z.infer` of `serviceHealthViewSchema`, D177), `serviceStatusSchema`, `SERVICE_HEALTH` |
| [`apps/api/test/integration/health.spec.ts`](../apps/api/test/integration/health.spec.ts) | the route over HTTP with the database answering, refusing and silent (owned by [testing](testing.md)) |
| [`apps/api/src/rate-limit/auth-failures.service.ts`](../apps/api/src/rate-limit/auth-failures.service.ts), [`utils/failure-window.utils.ts`](../apps/api/src/rate-limit/utils/failure-window.utils.ts) | the rejected tokens per kind and address: `recordFailure` (the refusal of a failure past the limit, or null), `counting` (a check: its value when the token is right; a rejected token, thrown at once or rejected later, counted and failing with its own refusal or, past the limit, `TooManyAuthFailures`); the wrong passwords per address and email (D115): `guarding` (every attempt refused `TooManyAttempts` past the limit of any key, a rejection counted on every key, each key with its own limits: `GuardedKey`, `LimitedKey`, `FailureStrictness`, `STRICT_FAILURE_LIMITS`, D116), the util's `attemptsRefusal` and `recordIfRejected`, `ACCOUNT_KEY` and the kind `password` of `FAILURE_KINDS`; the util's `fail`, `failIfRejected` (rejected tokens only) and `record` (the key moved to the newest end, room made at the bound, `FailureLimits.maxWindows`); the window of a key (`FailureWindow`, `FailureLimits`, `rate-limit.interface.ts`) and its refusal, `TooManyAuthFailures` (`rate-limit.errors.ts`); `FAILURE_KINDS`, `COUNTED_FAILURES`, `FAILURE_WINDOWS_MAX` (`rate-limit.constants.ts`), `FailureKind` (`rate-limit.types.ts`) |
| [`apps/api/src/rate-limit/utils/client-address.utils.ts`](../apps/api/src/rate-limit/utils/client-address.utils.ts) | `ClientAddressUtils`: the address of a request normalized (`normalizeIp` of `@nestjs/throttler`), and the key of its failures with a kind of token (`failureKeyOf`, `failureKeyOfAddress`), or of an email's (`failureKeyOfAccount`, D115); exported to the Runners' guard, the workflow MCP server and the sign-ins |
| [`apps/api/test/rate-limit/auth-failures.spec.ts`](../apps/api/test/rate-limit/auth-failures.spec.ts), [`failure-window.spec.ts`](../apps/api/test/rate-limit/failure-window.spec.ts), [`rate-limit-fixtures.ts`](../apps/api/test/rate-limit/rate-limit-fixtures.ts) | the tests of the rejected tokens' windows and of their bound |
| [`apps/api/test/integration/edge.spec.ts`](../apps/api/test/integration/edge.spec.ts) | the edge over HTTP, behind a proxy stood in: the public `Host`, the three limits, the forwarded address (owned by [testing](testing.md)) |
| [`apps/api/src/common/pipes/zod-validation.pipe.ts`](../apps/api/src/common/pipes/zod-validation.pipe.ts) | the pipe of every body, query and validated parameter |
| [`apps/api/src/common/common.errors.ts`](../apps/api/src/common/common.errors.ts) | `RequestRejected`, with its `issues` |
| [`apps/api/src/common/filters/domain-exception.filter.ts`](../apps/api/src/common/filters/domain-exception.filter.ts) | kind → status, a `BusyError`'s `Retry-After`, Nest's own exceptions, the logged 500 |
| [`apps/api/src/common/utils/pagination.utils.ts`](../apps/api/src/common/utils/pagination.utils.ts) | the cursor pages |
| [`apps/api/test/common/pagination.spec.ts`](../apps/api/test/common/pagination.spec.ts) | the tests of the cursor pages |
| [`apps/api/test/common/domain-exception.filter.spec.ts`](../apps/api/test/common/domain-exception.filter.spec.ts) | the tests of the exception filter |
| [`apps/api/src/common/domain-error.ts`](../apps/api/src/common/domain-error.ts), [`apps/runner/src/common/domain-error.ts`](../apps/runner/src/common/domain-error.ts) | the seven kinds, the API's; the Runner's own copy of the three it throws (owned by [api-architecture](api-architecture.md) and [runner](runner.md)) |
| [`apps/api/src/common/common.constants.ts`](../apps/api/src/common/common.constants.ts) | `JSON_BODY_MAX_BYTES`, `INTERNAL_ERROR` (owned by [api-architecture](api-architecture.md)) |
| [`apps/api/src/app.module.ts`](../apps/api/src/app.module.ts) | the modules, `RateLimitModule` among them; no dashboard (owned by [api-architecture](api-architecture.md)) |
| `apps/api/src/*/*.controller.ts`, `apps/api/src/*/*.errors.ts` | the routes and the refusal codes (each owned by its feature node) |

## Gotchas

- **Only JSON bodies exist.** There is no URL-encoded parser, and the local access policy answers `415 JSON_REQUIRED` to a `POST`, `PUT` or `PATCH` under `/api` or `/mcp` whose `Content-Type` is not `application/json` — before the route runs. A client that posts with no body must still send `Content-Type: application/json` (the dashboard's `http.post` sends `{}` by default, [`client.ts`](../apps/web/src/lib/http/client.ts)); a `DELETE` needs none.
- **A write from a tool other than the dashboard is refused** (`403 ORIGIN_NOT_ALLOWED`): `curl -X POST http://127.0.0.1:4100/api/…` needs `-H 'Origin: http://localhost:5173'`, the dashboard's origin (the API's own port is none, D106). That is the point — see [security](security.md). `/api/runner/…` is the exception: no `Origin`, the Runner's token instead; and `/api/platform/…` with the platform's token, on the server only (D114) — the same routes from the dashboard, with a super admin's sign-in, need the dashboard's `Origin` like any other (D116).
- **The SSE stream refuses before its headers.** Nest commits the headers of `GET /api/runner/events` on the next tick after it subscribes; a refusal thrown when it subscribes (a second Runner) still reaches the exception filter and answers `409 RUNNER_ALREADY_CONNECTED` as JSON. The stream is closed by `forceCloseConnections` when the API stops.
- **The Runner's log lines stay well under the body.** The Runner sends at most 200 lines and 64 kB of JSON per `POST …/logs`, a line cut at 8,000 characters ([runner](runner.md)).
- **A body over 1,000,000 bytes (`JSON_BODY_MAX_BYTES`) is `413 PAYLOAD_TOO_LARGE` "request entity too large".** body-parser refuses it with an error that is neither an `HttpException` (the Express adapter wraps only a `SyntaxError` or a `URIError`) nor a domain error; the filter reads its 4xx `status` (`parserErrorSchema` of `common.validators.ts`) and keeps it. The same holds on `/mcp`: a tool call larger than 1 MB gets that JSON body, not a JSON-RPC error, before the token is even read.
- **A cursor on a column that changes.** Tickets are paged by `updatedAt` and done human actions by `doneAt`. A ticket updated between two **Load more** clicks moves to the top of the first page, so the later pages can skip or repeat rows. Runs and triages (`queuedAt`) do not move.
- **A cursor whose row was deleted.** `slice` ends the list (tested), but no endpoint uses it. For the four SQL-paged lists the outcome is Prisma's handling of a `cursor` that matches no row — a triage removed from the Triage page keeps its row (`removed_at`), a ticket deleted does not; no test covers it here. Open question.
- **The socket is `127.0.0.1`, never `::1`.** A client that resolves `localhost` to `::1` first has to fall back to IPv4; the log names `127.0.0.1`.
- **`npm run dev` does not start without `apps/api/.env`.** `TILLERLY_TOKEN_KEY` is required in development too (D95): the error says `openssl rand -base64 32`. A variable set in the shell wins over the file.
- **In development everyone is `127.0.0.1`.** Without a proxy, the dashboard, the Runner and its sessions share one address, so one count per route: a test that hammers a route, or several tabs polling it, can reach `TILLERLY_RATE_LIMIT_PER_MINUTE` on it together. Raise it in `apps/api/.env`.
- **Behind a proxy, a process on its machine can name any address.** With `TILLERLY_PUBLIC_URL` set, `X-Forwarded-For` is read from every loopback peer, Caddy and any local process alike: such a process can spread its requests over invented addresses. On the control plane's host only the proxy and the service run; trusting the proxy alone (a port or a header of its own) was left for when that changes. Without `TILLERLY_PUBLIC_URL`, nobody's is read.
- **One address behind a NAT is one count.** The members of an office behind one public address share the limits: past ten wrong tokens from there, a Runner of the office whose own token is wrong too (revoked, say) is answered `429 TOO_MANY_AUTH_FAILURES` rather than its `401` until the window ends, so it forgets its credentials only then. A right token is never refused.
- **The limits are forgotten at a restart**, as the throttler and the windows are in memory (D23).
- **A guard's dependencies must be seen in every module that uses it.** `@UseGuards(RunnerTokenGuard)` makes Nest build the guard in the controller's module (the runs', the worktrees'…), so `AuthFailuresService` must come from a global module: imported by `RunnersModule` alone, the API would stop at start, and no test would see it, since none boots `AppModule` (a start on a copy of the data does).
- **The two global guards run in the order `AppModule` meets their modules.** `RateLimitModule` comes before `TenancyModule`, so a request is throttled before `MemberGuard` reads who sent it; moved after, a request the member guard refuses would never be counted. Nothing but that order holds it.
- **A run token after a restart of the API is unknown until the Runner's hello.** A session calling a tool in that gap is refused 401 and counts as a rejected run token of its Runner's address (in development, `127.0.0.1`): past the limit, a call in such a gap is answered `429` instead, and once the hello is back every session's token passes again. The run token's stored hash does not close the gap: it checks the token the hello reports against its run's row (D94), and a call before the hello is still unknown.
- **An unexpected Jira answer is a 500.** `JiraClient.request` turns a refused or unreachable call into a `JiraError` (`400 TRACKER_REQUEST_FAILED`), but parses the body with `schema.parse`: an answer of an unexpected shape throws a `ZodError`, and the dashboard shows "Internal error".

## Against the standards

**Errors** ([`SKILL.md`](../.claude/skills/nestjs-backend/SKILL.md#errors), `references/architecture.md` §8)


**Input**

- **Every input is parsed by a schema** — 58 path parameters reach the repositories unparsed (the `:id` of every controller but the actors', the invitations', the members' and the teams', and the plans' `:ticketId`, `:adrId`, `:termId` too), while `idParamSchema` is there → `new ZodValidationPipe(idParamSchema)`, or a module's name for it, on every `:id`.
- **No logic in a controller** — `WorkController.listHumanActions` splits `done` out and defaults it; `ProjectTicketsController.list` and `WorkController.listTickets` turn `'true'` into a boolean → the transforms and defaults in the query schemas (`booleanFlagSchema` transformed to a boolean).
- **A bound is checked once** — `logsQuerySchema` bounds `limit` with `MAX_LOG_LINES`, and `PrismaRunViewsRepository.logs` clamps it again with `Math.min(limit, MAX_LOG_LINES)` → the schema's bound only.

## Tests

- [`desktop-versions.spec.ts`](../apps/api/test/desktop-versions/desktop-versions.spec.ts): no release, no minimum; a newer release 89 days old leaves the older supported, 90 days passes it (seen failing with `<=`); versions of two digits compared by their numbers; a header's version. [`desktop-version.middleware.spec.ts`](../apps/api/test/desktop-versions/desktop-version.middleware.spec.ts), over real HTTP: an older Tillerly Desktop answered `426` parsed by `updateRequiredAnswerSchema`, the minimum itself, a newer version and a browser reaching the handler.
- [`pagination.spec.ts`](../apps/api/test/common/pagination.spec.ts) covers `PaginationUtils.args` (first page, cursor), `pageOf` (one row more, no row more) and `slice` (pages over a list in memory, a cursor no longer in the list), on a `new PaginationUtils()`.
- [`domain-exception.filter.spec.ts`](../apps/api/test/common/domain-exception.filter.spec.ts), on a `new DomainExceptionFilter(new ErrorUtils())` and a stand-in response: a domain error answered with its kind's status, its code and message (`404 RUN_NOT_FOUND`), and no header; `BusyTryAgain` answered `503 BUSY_TRY_AGAIN` with `Retry-After: 1` (D122); a `RequestRejected` with its `issues`; a route Nest does not know, `404 ROUTE_NOT_FOUND`; body-parser's 413 kept as `PAYLOAD_TOO_LARGE`; any other failure `500 INTERNAL` without its cause, the cause logged as `Unexpected failure: …`.
- [`auth-failures.spec.ts`](../apps/api/test/rate-limit/auth-failures.spec.ts), `guarding` (D115): under the limit the right password passes; at the limit it is refused too; an email past it refused from another address, an address past it for another email; a failure that is no rejected secret counts nothing; once the window has passed the right password passes again; twice the limit sent at once has only the limit checked; a super admin's email (`strict`, D116) refuses the right password at 5 from many addresses, and still past the standard window, until 30 minutes have passed. [`route-access.spec.ts`](../apps/api/test/members/route-access.spec.ts): the five routes of `@BeforeSignIn()` are counted by the tight throttler. The `Set-Cookie` over HTTP: [`sign-ins-http.spec.ts`](../apps/api/test/integration/sign-ins-http.spec.ts) ([tenancy](tenancy.md#tests)).
- [`edge.spec.ts`](../apps/api/test/integration/edge.spec.ts) runs `setUpEdge` and `RateLimitModule` in a Nest app over HTTP, sending as Caddy does — from `127.0.0.1`, the public URL's `Host`, `X-Forwarded-For`: the public `Host` answered and another refused; past the requests a minute `429 TOO_MANY_REQUESTS` with a standard `Retry-After` (it fails with `ThrottlerGuard` alone), and another forwarded address answered (it fails with `trust proxy` off); the tight limit on the pairing only; past the rejected Runner tokens a wrong one refused `TOO_MANY_AUTH_FAILURES` and the right one let through, from that address and from another's that failed beside it (a NAT); on `/mcp`, relayed with a Runner's token, the same 429 for a wrong run token and a session's own answered, a run token alone (`RUNNER_TOKEN_REQUIRED`) or as a `Bearer` (`RUNNER_NOT_PAIRED`) refused, and from a colleague's Runner unknown (D94); past the rejected run tokens a wrong Runner token still answered its own `RUNNER_NOT_PAIRED`; `trust proxy` trusting `127.0.0.1` and `::1` and no other peer (it fails with `true` as with `false`), and without a public URL no `X-Forwarded-For` believed (it fails with `'loopback'` set always). Each fails with the right token refused as before. The platform API (D114), its port known before the edge is set up (`freePort`): a probe route under `PlatformTokenGuard` answered from curl on the server with the platform's token, a read and a write without the dashboard's `Origin`; through the proxy, the right token refused `403 PLATFORM_LOCAL_ONLY`, and with a target Express re-reads as the platform's (`/api\platform\probe#x`, or the `#` in the query) `400 PATH_TARGET_REQUIRED` (it answers 200 without the rule); another token and a Runner's refused `401 PLATFORM_TOKEN_REQUIRED`; past the rejected tokens `429 TOO_MANY_AUTH_FAILURES`, and the platform's token still let through; an address past the limit with platform tokens still answered a Runner's own refusal. [`auth-failures.spec.ts`](../apps/api/test/rate-limit/auth-failures.spec.ts) covers the windows: the failure that reaches the limit still its own refusal and the next one 429, each address its own, a whole window after the failure that reached it, the window renewed from the failure that reaches the limit, late in it, and from each failure past it, old failures forgotten; `counting` of a right token past the limit (its value), of a rejected token (its own refusal, then 429 past the limit; thrown at once too), of a database failure and of another refusal (counted nothing, failing as they are past the limit too); [`failure-window.spec.ts`](../apps/api/test/rate-limit/failure-window.spec.ts) the bound, on a bound of three: the oldest forgotten, a key failing again moved to the newest end, an ended window going first, none forgotten under the bound.
- [`health.spec.ts`](../apps/api/test/integration/health.spec.ts): `GET /api/health` over HTTP answers `200 {"status":"ok"}` on a migrated database, and `503 {"status":"unavailable"}` with nothing listening at the database's address and with a server that takes the connection and never answers (past the 2 s); seen failing with the `503` of `SERVICE_STATUS_HTTP` made `200`, and with the timeout answering `ok`. [`route-access.spec.ts`](../apps/api/test/members/route-access.spec.ts): the route is `@BeforeSignIn()`. Its door: [`health.isolation.spec.ts`](../apps/api/test/isolation/health.isolation.spec.ts).
- Not tested: `ZodValidationPipe` (its `RequestRejected`, the issues, the parsed defaults), the filter's `HTTP_ERROR` for another status, the body parsers, the shutdown hooks, a real Caddy in front (tried by hand, on port 8443: [runner](runner.md#tests)), and the paged endpoints themselves (ordering, the tiebreaker, a deleted cursor row). Besides `edge.spec.ts`, two tests run a Nest app over HTTP: [`runner-link.spec.ts`](../apps/api/test/integration/runner-link.spec.ts) ([runner](runner.md#tests)) builds `RunnerController`, `RunnerPairingController` and `RunnerTokenGuard` behind `setUpEdge` and `DomainExceptionFilter`, and drives the pairing, the SSE stream, its `401` and `409` refusals and the POSTs, telling Nest the constructors' tokens itself (`Reflect.defineMetadata('design:paramtypes', …)`); [`sign-ins-http.spec.ts`](../apps/api/test/integration/sign-ins-http.spec.ts) (D115) builds `SignInsController` and the filter, without `setUpEdge` nor the guards, and tells no token: Vitest 5 emits the metadata ([testing](testing.md#gotchas)).
