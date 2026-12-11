# Registrations

> **Owns** a person's own way in (D174): a registration waiting for the code of six digits sent to its email and made a user, their own tenant and a sign-in when the code is right; a password forgotten and set again by a code (a password reset); the codes (their HMAC, their 15 minutes, their five tries, their sends per email); the mailer — the port `Mailer`, its SMTP adapter over nodemailer, the service's emails in English plain text, Mailpit in development and in the end-to-end tests —; and the work a route does after its answer (`AfterAnswerUtils`).
> **Depends on** [tenancy](tenancy.md), [persistence](persistence.md), [configuration-and-bootstrap](configuration-and-bootstrap.md), [http-edge](http-edge.md), [security](security.md), [connectors](connectors.md), [testing](testing.md), [teams](teams.md), [api-boundary](api-boundary.md).
> **Depended on by** [tenancy](tenancy.md).

Its pages are outside every tenant, the dashboard's work being under `/t/:tenantId`:
[the pages](#the-pages) below. The end-to-end test drives them as a person would
([`registrations.spec.ts`](../e2e/tests/registrations.spec.ts)).

## The pages

Two pages outside every tenant, on the two halves of the sign-in (`AuthSplit`), each **two steps of
one page** — the state machine of [`lib/form/code-steps.ts`](../apps/web/src/lib/form/code-steps.ts):
the email sent moves to the code; a new code stays there; another email goes back.

- **`/register`** ([`features/registrations/`](../apps/web/src/features/registrations/)): a name, an email and a password, **Create account** (`POST /api/registrations`), then *Check
  your email* — the email named, the code's length and its fifteen minutes, read from the contract —
  and the code, **Verify** (`/registrations/verify` with the password typed before). The
  password stays in the page's state alone, never in the URL, the router's state or a storage: a
  reload loses it, and the person registers again. Right, their own tenant opens, on its home, Work
  (`/t/<tenantId>/`); the code refused says the API's sentence; **Send a new code** posts the same
  registration again, too many sends saying the errors bundle's `TOO_MANY_CODES_SENT`; **Use
  another email** goes back to the first step with what was typed.
- **`/password-reset`** ([`features/password-resets/`](../apps/web/src/features/password-resets/)): the email, **Send a code** (`POST /api/password-resets`), then *If an account uses ‹email›,
  we sent it a code* — never whether one does —, the code and the new password, **Set the new
  password** (`/password-resets/use`), *Signs you out everywhere else.* under it. Right, the API has
  ended every sign-in and begun one: the root opens the person's organization, else their own tenant. **Back to sign in**
  from the first step.

The code's field and the two ways out of its step are the sign-in feature's (`OneTimeCodeField`,
`CodeStepLinks`, [teams](teams.md#sign-in)): the `Input` there is, numeric, `one-time-code`, its
digits only and at most six (no new dependency). The sign-in page leads to both.

## The routes

All before any sign-in but the last, so the tight throttler counts each call by its address (D97,
`@BeforeSignIn()`), and the codes sent are counted by email (below).

| Route | Body | Answer | Refusals |
| --- | --- | --- | --- |
| `POST /api/registrations` | `{ email, name, password }` (D115's rules) | `202`, no body, at once | `400 PASSWORD_IS_EMAIL`, `400 REQUEST_REJECTED`, `429 TOO_MANY_CODES_SENT` with `Retry-After` |
| `POST /api/registrations/verify` | `{ email, code, password }` | `200 { tenantId }` — their own tenant — and the sign-in's cookie | `400 REGISTRATION_CODE_REFUSED`: wrong, expired, replaced, used, past its tries, or with another password than the one registered |
| `POST /api/password-resets` | `{ email }` | `202`, no body, at once | `400 REQUEST_REJECTED`, `429 TOO_MANY_CODES_SENT` with `Retry-After` |
| `POST /api/password-resets/use` | `{ email, code, password }` | `200`, every sign-in of the person ended and one begun, in its cookie | `400 PASSWORD_IS_EMAIL` (before the code is read), `400 PASSWORD_RESET_CODE_REFUSED` |

```mermaid
sequenceDiagram
    autonumber
    actor P as Person
    participant API as API
    participant DB as PostgreSQL
    participant M as Mailer (SMTP; Mailpit in development)
    P->>API: POST /api/registrations {email, name, password}
    API->>API: the password's rules; one more send of the email (429 past three in 15 minutes)
    API-->>P: 202, no body
    Note over API: after the answer (AfterAnswerUtils)
    API->>DB: the expired registrations deleted
    alt the email has no account
        API->>DB: the registration saved: the password's scrypt, the code's HMAC, 15 minutes, no try
        API->>M: "Your code is …"
    else the email has an account
        API->>M: "You already have a Tillerly account"
    end
    P->>API: POST /api/registrations/verify {email, code, password}
    API->>DB: one more try, counted first, while under five (one UPDATE that locks the row)
    alt the code right, in time, with the password registered
        API->>DB: one transaction: the registration deleted, the user, their tenant, its member and settings
        API->>DB: the start's defaults for the member (ConnectorsService.welcome)
        API-->>P: 200 {tenantId}, the sign-in's cookie
    else wrong
        API->>DB: (the try was counted before the check) the fifth leaves it spent: deleted
        API-->>P: 400 REGISTRATION_CODE_REFUSED
    end
```

**The same answer, in the same time, by construction**: before its answer, a
registration reads the request alone — the password's rules and the sends of its email, in memory —,
and a reset only the sends. Everything that depends on whether the email has an account — reading
it, hashing the password, saving the row, sending a mail — runs after the response is closed
(`AfterAnswerUtils.run`, on the response's `close`), so the answer's status, body and timing are the
same for every email. A reset for an email with no account, or a super admin's (who keeps the
platform's link, D116), sends nothing. There is no loop and no queue: what runs after the answer and
fails — the SMTP server down, the database busy — is logged in the work's words
(`REGISTRATION_NOT_SENT`, `PASSWORD_RESET_NOT_SENT`) with what the error is (`ErrorUtils.kindOf`:
its class and its code, `EENVELOPE`, `P2034`), never what it says, which may name the address; the
person asks again. Never `503`.

**On a person's machine** (D185): the registrations, the password resets — like the sign-in
with a password, an invitation's link and the password links — are routes of the phase 2 with no
user yet (`@Online()`): an API that has a local secret refuses them `403 ONLINE_INSTANCE_REQUIRED`,
before anything is read; a hosted API serves them. A registration verified gives its
person `online`, in its transaction (`EntitlementGiver` `registration`,
[tenancy](tenancy.md#entitlements-and-the-phase-2-d185)).

## The codes

A code is six digits, made by `OneTimeCodeUtils.newCode` (`crypto.randomInt`), kept as its HMAC with
`TILLERLY_TOKEN_KEY` (`SecretTokenUtils`, D95) — never the code —, valid 15 minutes
(`ONE_TIME_CODE_TTL_MS`), and typed at most five times (`ONE_TIME_CODE_TRIES`): **every code typed
counts a try before it is checked**, in one `UPDATE … SET tries = tries + 1 WHERE … AND tries < 5`
(`attempt`), whose `WHERE` PostgreSQL reads again once it holds the row — so codes typed at once wait
for each other, and no burst gets more than five guesses at a code. A wrong fifth leaves the row spent, and it is deleted at once (`deleteSpent`): the person
asks again. A new registration or reset of the
same email or person replaces the row, its code new and its tries none. An expired row is deleted at
each write of its table: no loop.

```mermaid
stateDiagram-v2
    [*] --> Waiting: asked (202), a code sent
    Waiting --> Waiting: asked again: a new code, no try
    Waiting --> Waiting: a code typed, counted first; wrong (tries 1 to 4)
    Waiting --> [*]: the fifth wrong code: spent, deleted
    Waiting --> [*]: past 15 minutes: deleted at the next write
    Waiting --> [*]: the right code: used, deleted in the transaction that makes the user or sets the password
```

**The sends per email**: `CodeSendsService` counts the codes asked for each email — a
registration's and a reset's together, an email with no account as any other —, three in 15 minutes
(`CODE_SEND_LIMITS`); the fourth is refused `429 TOO_MANY_CODES_SENT`, with the seconds left in
`Retry-After` (`TooManyUntilError`, which the exception filter answers as it answers a busy refusal),
and counts nothing. It is counted before the answer, in one synchronous step
(`FailureWindowUtils.attempt`), so that sends in flight at once count each other. In memory, as the
wrong passwords are (D97): one instance, and a restart forgets. The address is the tokenless
throttler's.

**PostgreSQL holds** ([the migration](../apps/api/prisma/migrations/20261211000000_init/migration.sql)):
one registration per email (`registrations_email_key`) and one reset per person
(`password_resets_user_id_key`); a row's tries 0 to 5 (`registrations_tries_check`,
`password_resets_tries_check`); a registration's email as the users' are stored,
trimmed and in lower case (`registrations_email_normalized`); a reset goes with its user (`Cascade`).
The right code typed twice at once is used once: the row is deleted by its id and code's HMAC in the
transaction (`consume`, `assertAffected`), and the other is refused. A user made meanwhile with the
email — by an invitation's join — refuses the code (`users.create` answers null).

**The password at the code**: a registration made again
replaces its name and password, so the code is verified with the password it holds — a code typed
with another password is a wrong try, counted as one. Someone who registers a person's email again,
while the person waits for their code, gets no account the person's code would make with the other's
password: the person is refused, and registers again.

## A password reset

Everyone but a super admin: `UsersService.personIdOf` names the person of an email, never a
super admin. The code right, in time, in one transaction: the reset deleted, the password's hash set
(`UsersService.setPasswordHash`), every sign-in of the person ended (`SignInsService.endAllOf`); then
one begun, in its cookie. The new password's rules are read first, so a refusal of the password never
tells a code right.

## No organization registered by a person

A person registers themselves, never an organization: an organization is a super admin's to make,
from the control panel (`POST /api/platform/organizations`, [tenancy](tenancy.md)), its first admin
then invited. There is no `POST /api/organizations`: it answers `404`, which the end-to-end test
asks.

## The mailer

`Mailer` ([`mailer.port.ts`](../apps/api/src/mailer/mailer.port.ts)) is a port at the edge of the
process, with two adapters chosen by the configuration's `mailer` (`MailerModule`): `SmtpMailer`
(nodemailer, pinned) — any SMTP provider behind `TILLERLY_SMTP_URL`, from `TILLERLY_MAIL_FROM`
([configuration](configuration-and-bootstrap.md)) —, and `NoMailer` on a person's machine, which reads
no SMTP server and refuses a send that reached it, a bug: every route that sends is refused there
before (D185). Its transport connects at each send, never at the start. The mails are English plain text,
`MAILS` in [`mailer.constants.ts`](../apps/api/src/mailer/mailer.constants.ts), written for their
address by `MailsUtils` (`withCode`, `withoutCode`): a mail says what to type, never a link to follow.
Nothing logs what is sent: a code is a secret, an address a person's.

In development and in the end-to-end tests the server is **Mailpit** (`axllent/mailpit:v1.33.1`,
`compose.yaml`): SMTP on `127.0.0.1:1025`, its web UI and API on <http://127.0.0.1:8025>, on this
machine only; it sends nothing on and keeps its mails in memory. The end-to-end tests share it, each
spec reading the codes of recipients of its own (`e2e/tests/support/mailbox.ts`). The API's tests
send nothing: a spec that sends replaces the Mailer with `FakeMailer`
([`fake-mailer.ts`](../apps/api/test/common/fake-mailer.ts)), which keeps the mails and can refuse as a
server would.

## Where it lives

| What | Where |
| --- | --- |
| Registrations: controller, service, repository, mapper, contract | [`apps/api/src/registrations/`](../apps/api/src/registrations/) |
| Password resets: the same | [`apps/api/src/password-resets/`](../apps/api/src/password-resets/) |
| The mailer: port, SMTP adapter, mails, `MailsUtils` | [`apps/api/src/mailer/`](../apps/api/src/mailer/) |
| The codes: six digits and their HMAC | [`one-time-code.utils.ts`](../apps/api/src/common/utils/one-time-code.utils.ts), `ONE_TIME_CODE_*` in [`common.constants.ts`](../apps/api/src/common/common.constants.ts) |
| The work after the answer | [`after-answer.utils.ts`](../apps/api/src/common/utils/after-answer.utils.ts), `ErrorUtils.kindOf` |
| The sends per email | [`code-sends.service.ts`](../apps/api/src/rate-limit/code-sends.service.ts), `CODE_SEND_LIMITS` |
| The tables and their checks | `Registration`, `PasswordReset` in `schema.prisma`; [the migration](../apps/api/prisma/migrations/20261211000000_init/migration.sql) |
| The pages | [`features/registrations/`](../apps/web/src/features/registrations/) (`RegisterPage`, `RegistrationDetails`, `RegistrationCode`, `form.ts`, `api.ts`, `queries.ts`), [`features/password-resets/`](../apps/web/src/features/password-resets/) (`PasswordResetPage`, `ResetEmail`, `ResetCode`, `form.ts`, `api.ts`, `queries.ts`), their words in [`registrations.ts`](../apps/web/src/lib/i18n/en/registrations.ts) and [`passwordResets.ts`](../apps/web/src/lib/i18n/en/passwordResets.ts), and their tests (`RegisterPage.test.tsx`, `PasswordResetPage.test.tsx`: each step, the refusals, a new code, another email) |
| Tests | [`registrations.spec.ts`](../apps/api/test/integration/registrations.spec.ts), [`password-resets.spec.ts`](../apps/api/test/integration/password-resets.spec.ts) (the service started whole, [`own-way-in.ts`](../apps/api/test/integration/own-way-in.ts)); the mappers, `MailsUtils`, `CodeSendsService`, `OneTimeCodeUtils`, `AfterAnswerUtils`, `ErrorUtils.kindOf`; the four doors in the isolation audit's secrets ([`secrets.isolation.spec.ts`](../apps/api/test/isolation/secrets.isolation.spec.ts)); end to end, [`registrations.spec.ts`](../e2e/tests/registrations.spec.ts) over Mailpit: a person creates their account from the sign-in page, types the code, lands on their own tenant's Work, resets their password from the sign-in page and signs in with the new one |

## Gotchas

- **The mail arrives after the answer.** A test reads it by waiting (`FakeMailer.waitFor`,
  `mailTo`), never right after the `202`; and counts the mails of an address before asking, since one
  sent meanwhile would be read as the next.
- **Two registrations of one email finish in either order.** Each does its work after its own `202`,
  so the password that holds is the one processed last, not the one asked last: a test that needs an
  order awaits the first mail before the second request, or fails some of its runs. The owner is safe
  either way: the code reaches them, and verifies only with the password written last.
- **The limit of sends is per process and per email**, shared by registrations and resets: a test
  that asks four times of one email is refused; each test takes its own email.
- **A write before any sign-in still needs the dashboard's `Origin`**: the local access policy refuses
  a write without it (`ORIGIN_NOT_ALLOWED`).
- **`TILLERLY_SMTP_URL` is required in development too**: an `apps/api/.env` without it stops
  the API at the start, naming the variable (README, Development).

## Against the standards

- **A code's rules are held twice.** `PrismaRegistrationRepository` and
  `PrismaPasswordResetRepository` are alike statement for statement — `deleteSpent`, `save`,
  `attempt`, `countWithCode`, `consume`, down to the comment on `attempt` — and so are the two
  services' sequences of a code typed (spent rows deleted, a try counted, the code checked, the row
  consumed in the transaction): the five tries and the fifteen minutes are a rule of security with two
  owners, which can drift with no test seeing it. D189 closes it: one table, `one_time_codes`, and one
  module, `one-time-codes/`, the two flows keeping only their step.
- `RegistrationsService.send` chooses its way by a ternary over `hasAccount` into a table of ways
  (`RegistrationWay`): a boolean mapped to a key, the table holding the behaviour.
- The limit of sends lives in memory, as the wrong passwords: a second instance of the API would
  count apart. Recorded with D97.
