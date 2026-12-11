# Security — a local service that holds the keys

## Threat model

The service runs on the person's machine, on `127.0.0.1`, and a person
signs in to it with their email and a password (D115), in development too: the
identity port's only adapter reads the sign-in's HttpOnly, SameSite=Strict
cookie. SameSite keeps it off another site's requests, not off a page served
from another port of the same host, which the browser counts as the same site:
the rules below are what refuse that one. It holds tokens for Jira, Bitbucket, Confluence and Datadog, an Anthropic API key
when the harness uses one, and the encryption key of all of them. It starts
agents that run commands in the member's repositories with the member's
logins, and it publishes to Jira and Confluence on their behalf.

"Localhost only" removes the network attacker. It does not remove these:

| Attacker | How they reach the service | What they want |
|---|---|---|
| **a web page open in the person's browser** | cross-site requests to `http://127.0.0.1:4100`, and DNS rebinding to read the answers | start a run, change a prompt or the permissions of an actor, read a credential's metadata |
| **the content an agent reads** | a Jira ticket, a pull request comment, a log line, a file in the repository — all of it text an agent may obey | make the agent call an MCP tool, run a command, or leak a secret into a comment |
| **an agent itself**, misbehaving | the workflow MCP server, with its run's token | act on another resolver's ticket, another project, another plan |
| **what the service writes** | logs, run logs, prompts, Jira and Confluence pages, error messages | a token that ends up somewhere it is read |
| **another account on the machine** | the data directory | the database and the key beside it |

Every rule below answers one row.

## The browser is an attacker

A page on any site can send a `POST` to `127.0.0.1:4100` without a preflight —
as `text/plain`, `application/x-www-form-urlencoded` or `multipart/form-data`,
or with no body at all. The browser will not let it read the answer, but the
request has happened. With DNS rebinding the page can also read answers.

- **The service listens on `127.0.0.1` only** (`loadAppConfig`), never on
  `0.0.0.0`, and there is no option to change that without a decision.
- **One policy, before everything**: `common/local-access.ts` is a table of
  rules, and `common/local-access.middleware.ts` runs it first in `setUpEdge`
  (`common/edge.ts`, which `main.ts` calls), before the routes; the API serves
  no dashboard (D106). A new rule is a row of that table,
  with its test; nothing else in the codebase reads `Host`, `Origin` or
  `Sec-Fetch-Site`.
- **A `Host` allowlist** rejects any request whose `Host` is not
  `127.0.0.1:<port>` or `localhost:<port>`, for the API's port and, in
  development only, Vite's, or the host of `TILLERLY_PUBLIC_URL` behind the proxy
  (D93) — this is what defeats DNS rebinding, which arrives with the attacker's
  host name. Vite's origin is admitted in development only, the API's own port
  never (D106).
- **The proxy is trusted from loopback only, and only with a public URL**
  (`AppConfig.trustProxy`: `TRUSTED_PROXY`, `'loopback'`, when `TILLERLY_PUBLIC_URL`
  is set, `false` otherwise): the client's address is `X-Forwarded-For`'s only
  when a proxy is in front and the peer is on this machine. Read a client's
  address through `ClientAddressUtils`, never `req.ip` raw.
- **A 429 is not a refusal of the request's content.** A client of ours that
  meets one (the Runner's outbox) sends again later, never drops what it sent.
- **Rate limits are `RateLimitModule`'s** (D97). A route reached without a
  token is marked `@TokenlessRoute()`, so the tight throttler counts it. A
  guard or a controller that checks a caller's token reads it first and counts
  a rejected one (`AuthFailuresService.counting`, or `assertNoRefusal` of
  `recordFailure`), with its own `FAILURE_KINDS` entry: past the limit a
  rejected token is answered 429, and **a right token is never refused** for its
  address's failures. Only an `UnauthenticatedError` counts, never a failure of
  the check itself.
- **A password is the exception: it can be guessed.** `SignInsService` checks
  one through `AuthFailuresService.guarding`, keyed by the address and by the
  email (`FAILURE_KINDS.password`): past the limit of either, every attempt is
  refused 429, the right password too. An unknown email, a user with no
  password and a wrong password answer the same `SIGN_IN_REFUSED`, in the same
  time (`PasswordUtils.userWhosePasswordIs` hashes for nothing). A password is
  kept as scrypt (`PasswordUtils`), read only through `userCredentialsSelect`,
  never in a log, a view or an error; a sign-in's token is kept as its HMAC
  with `TILLERLY_TOKEN_KEY`, as every other secret the API checks.
- **A secret the API checks is kept as `SecretTokenUtils.hashOf(secret, key,
  encoding)`** — an HMAC with `AppConfig.tokenKey`, `TILLERLY_TOKEN_KEY` (D95), the
  service passing the key —, never a plain hash and never in clear.
- **Fetch metadata**: a browser request to `/api` or `/mcp` whose
  `Sec-Fetch-Site` is not `same-origin` (or `none`) is refused, `GET` included —
  because a `GET` can have effects here (the plan's epic search calls the ticket
  tracker with the stored token).
- **An `Origin` check on every write on every path but `/mcp` and
  `/api/runner`** (whose callers carry a token instead): Vite's origin, and
  `TILLERLY_PUBLIC_URL`'s behind the proxy. A non-`GET` without an allowlisted
  `Origin` is refused.
- **Only a path is a request target**: a request line naming a whole URL is
  refused (`PATH_TARGET_REQUIRED`) before any other rule, since Express would
  route it by its path while the rules read the URL.
- **Bodies are JSON only.** A state-changing request whose `Content-Type` is
  not `application/json` is refused before parsing. That alone forces a
  preflight on any cross-site write, and there is no CORS configuration that
  answers one.
- **`GET` never changes state.** A `GET` that writes bypasses all of the above.
- **`/mcp` is not `/api`.** Its callers are the members' Runners, relaying
  their agents' calls, with no `Origin`; its authentication is two tokens —
  the Runner's, which `RunnerTokenGuard` reads as on its other routes, and the
  run token beside it, taken only from the Runner of the run's owner (D94). A
  run token alone opens nothing: never accept one without its Runner's.
- **Any local server a real Runner trusts holds the same policy** — a `Host` of
  loopback only, no cross-site request, JSON bodies only —, a fake or a tool as
  much as the API. The fake control plane (`apps/fake-control-plane`) holds it
  (`LocalAccessUtils`, `http/utils/local-access.utils.ts`): without it, a page's
  cross-site `POST`, or a DNS-rebound one, could call its `/_control/jobs` and
  start a session on the member's paired Runner, on a clone of the page's
  choosing. "It is only a fake" is not a threat model when what trusts it is
  real.

## Credentials

- **Encrypted at rest** with `SecretBox` (AES-256-GCM, a random IV per value,
  versioned format) under a 32-byte key created on first start in the data
  directory (`secret.key`, `0600`, directory `0700`).
- **Decrypted at the moment of use, in one place per use**: building the auth
  headers of a client, writing the MCP configuration of a run, setting the
  harness's API key. The plaintext lives in a local variable, never on an
  object that outlives the call, never in a cache.
- **Never returned.** A view of a credential carries its label, username,
  `hint` (the last four characters), expiry and health — never the secret, not
  even to the dashboard on the same machine. A view built by spreading a row is
  how that changes by accident; views are built field by field.
- **Never written anywhere else**: not in a log, a run log, a prompt, an error
  message, a Jira comment, a Confluence page, a file under `runs/`. A refusal
  from Jira or Bitbucket is logged by status and `code`, not by echoing the
  request it refused.
- **A secret's destination is checked where it is sent, not where the send is
  asked.** Every path that reaches the send passes the check, the ones added
  later too. The Runner's local secret, which signs the person in to the API of
  this machine, is checked in the one method that posts it
  (`LocalSignInService.signIn`, through `LocalApiRulesUtils.secretRefusalOf`,
  `NOT_THIS_MACHINE`), not in the pipeline that starts the automatic sign-in:
  **Try again** reaches the send by another path, and a check in the pipeline
  would let it post the secret to a control plane named by a later `--url`.
- **Least privilege, as decided in `CONTEXT.md`**: the Bitbucket token is
  read-only; only the publisher writes to Jira and Confluence. Code that needs a
  token with more reach is a decision for the user, not a change of scope.
- **The key and the database travel together.** A database copied without its
  key holds unreadable credentials; nothing in the service exports either.

## Guessable secrets

**Every guess at a secret is counted before it is checked, atomically, and tested with a concurrent
burst**. A code of six digits, a password, a pairing code: what limits
the guesses is a count, and a count read, then checked, then written lets every request in flight read
the same count. A code checked first, then a wrong one counted in a transaction of its own, lets sixty
requests at once each see the row with its tries untouched: a burst has far more than five guesses at
a password reset's code — an account taken over by its email. The shape that holds:

- the try is counted first, in one statement whose `WHERE` holds the limit
  (`UPDATE … SET tries = tries + 1 WHERE … AND tries < 5`, `PrismaRegistrationRepository.attempt`),
  which PostgreSQL reads again once it holds the row; or, in memory, in one synchronous step before any
  `await` (`FailureWindowUtils.attempt`, D97);
- only then is the guess compared, and a wrong one counts nothing more;
- a spec fires a burst at once and proves no more than the limit was ever counted:
  "Given twenty wrong codes … at once" in
  [`registrations.spec.ts`](../../../../apps/api/test/integration/registrations.spec.ts) and
  [`password-resets.spec.ts`](../../../../apps/api/test/integration/password-resets.spec.ts). A
  sequential test passes on the racy shape too.

## Child processes

- **No shell, ever.** `execFile` / `spawn` with an argument array
  (`ProcessUtils`, in the Runner: the API starts no process). A prompt, a
  branch, a path or a ticket key is one argument; it is never concatenated into
  a command line.
- **The environment is an allowlist.** Build the child's environment from the
  variables it needs (`PATH`, `HOME`, the harness's own, the run's MCP
  configuration). Copying `process.env` and deleting a few names is a denylist:
  the next variable the service is started with reaches every agent.
- **A timeout and a stop for every process**; cancelling a run kills it, and the
  run's private files directory is removed when it ends.
- **Binary paths are the member's choice**, resolved by the harness adapter
  (`claude-binary.utils.ts`, in the Runner), never taken from an agent, a
  ticket or a request body beyond the harness configuration screen.

## Agents and untrusted content

- **Everything an agent reads is data, not instructions to the service.** A
  ticket description, a review comment, a file in the repository, a log. The service never
  executes, evaluates or follows anything it finds in them; it only hands them
  to the agent in a prompt, inside the boundary the actor's permissions draw.
- **An MCP tool argument is untrusted input**, parsed by the tool's zod schema
  exactly like an HTTP body, and bounded like one.
- **Permissions are the user's.** Each actor's policy is rendered into the
  harness's settings for the run (`claude-permissions.utils.ts`, in the
  Runner); the service never widens it on its own, and a default that allows
  more is a decision, recorded in `CONTEXT.md`.
- **The publisher is the only actor that writes outside the machine.** Adding
  an MCP tool or a connector that lets another actor write to Jira, Bitbucket or
  Confluence is a change of the threat model, not a feature.

## The workflow MCP server

- **One token per run**: 32 random bytes, issued when the run starts, revoked
  when it ends, held in memory only (`RunTokensService`) — a restart revokes
  them all, which is right, because a restart fails every running run.
- **The token is the whole authority.** It resolves to the run's context
  (actor, slot, project, plan, ticket), and every tool acts **only** within it:
  the run's project, the run's slot, the ticket the run holds. That scope is in
  the `where` clause of the write (`architecture.md` §2), never a check after a
  read. An agent changing an id in a tool call is the IDOR test of this service.
- **Tools are filtered by role.** A tool a role does not need does not exist on
  that role's server; refusing it at call time is the second line, not the
  first.
- **Unknown token and expired token answer the same** (`401`, one message).

## Paths and files

- A project's path is an absolute directory chosen by the member and
  validated when the project is created. No path is ever derived from an agent,
  a ticket or a pull request.
- A file the service writes for a run lives under that run's directory in the
  data directory; a name built from input is checked to resolve inside it
  (`resolve(dir, name).startsWith(dir + sep)`), or refused.
- Repository scanning reads `git` metadata through `execFile`, with a timeout,
  and never follows a symlink out of the scanned root.

## Logging

- One line per event, with the module's logger name and the id of what it is
  about (run, ticket, plan) — the id, not the object.
- **Redacted by construction**: no credential, no header map, no MCP
  configuration, no full HTTP body of Jira or Bitbucket, no full prompt in the
  service log. A run's own log is what the harness printed, and is shown to the
  member as such.
- An error logged with its cause is fine; an error *answered* with its cause is
  not (see the exception filter in `architecture.md` §8).
- **Redact before you cut or encode.** A redaction finds a secret by its whole
  value: a text cut to a bound, or escaped as JSON, holds a piece or a form of
  it that no redaction matches. Redact first, then cut or encode — and redact
  each form the text can carry it in: `RedactionUtils.redact` finds a command
  secret as it is and as JSON escapes it, and `PermissionAsksUtils.redactedOf`
  redacts a Permission request's detail before cutting it to
  `PERMISSION_DETAIL_MAX` — cut first, a secret across the bound would reach
  the API.

## Dependencies

Lockfile committed, `npm ci` in CI, exact versions in `package.json`, and no
dependency added for something the standard library does. Every package runs
with access to the members' tokens and repositories.
