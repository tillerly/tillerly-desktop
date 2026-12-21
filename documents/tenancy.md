# Tenancy

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/tenancy.md](generated/tenancy.md) (D190).

The **Tenancy** context: an organization, its teams and its members (D25 to D29, D34), the platform above them and its super admin (D35 to D38), and the [identity port](#the-identity-port) that tells which member a request is signed in as (D13). **Every new row names its tenant and its owner** ([the owner of a row](#the-owner-of-a-row)). The projects (D48, [workspace](workspace.md)), the connectors and the credentials (D30) are read by their member; every other row by its tenant, which every repository read is passed ([the reads of a tenant](#the-reads-of-a-tenant)). The [invitations](#invitations) have their API, the platform its [platform API](#the-platform) (D114) and [the control panel](#the-control-panel)'s routes (D116); the users API waits for Phase 2. The identity port answers a **user**, who may be a member of no organization yet ([the identity port](#the-identity-port)); the guard admits each route at its level ([the member guard](#the-member-guard)); [`GET /api/me`](#who-is-asking-for-the-dashboard), and the [teams' and members' routes](#teams-and-members). Their screens — Settings › Teams, `/join`, and what a person of no organization or a member of no team reaches — are the [teams](teams.md) node's. A person [signs in](#signing-in) with their email and a password (D115), in development as online — the development seed's person with `TILLERLY_DEV_PASSWORD` —, and a person invited with no account [joins](#joining-with-a-password) from the invitation's link, choosing one; the sign-in page and the Join page's three ways are the [teams](teams.md) node's. A forgotten password is set again from a [password link](#password-links) made by whoever is above the person (D115, D116), a person signed in [changes theirs](#signing-in), and the platform's token makes the [super admins](#the-platform); a super admin signs in to [the control panel](#the-control-panel), with a shorter sign-in and a stricter count, and is never a member. The pages of the password links and of a change of password are the [teams](teams.md) node's.

## The tables

| Table | What a row is | Unique | Relations, `onDelete` |
| --- | --- | --- | --- |
| `tenants` | whom a row belongs to (D174): a person's own or an organization, its `kind` (`personal`, `organization`); every row of the work names one by `tenant_id` ([below](#the-tenants)) | `id`; (`id`, `kind`), what the composite foreign keys below name | — |
| `organizations` | a company using the service: one to one with its tenant, of the same id, its `tenant_kind` held `organization` — so a personal tenant has no organization, hence no team nor invitation | — | tenant `Cascade` |
| `users` | a person: their email, their name; the `subject` an identity provider would give — `dev:<email>` for the development seed's person, null for a person who joined from an invitation's link; their `platform_role`: `super_admin` — a user the platform made, never a member (D116, [below](#the-control-panel)) —, or null (D35); `password_hash`, the scrypt of their password, null until they choose one (D115, [below](#passwords)) | `subject`, `email` | — |
| `sign_ins` | a person's way in from one browser (D115): the HMAC of its cookie's token, when it began, was last used and ends at most ([below](#signing-in)) | `token_hash` | user `Cascade` |
| `user_entitlements` | what a user may use of Tillerly (D185): an `Entitlement` (`local`, `online`), when it was given (`given_at`) and what gave it (`given_by`: `migration`, `registration`, `invitation`, `first_start`, `development_seed`) ([below](#entitlements-and-the-phase-2-d185)) | (`user_id`, `entitlement`), its key; `user_entitlements_one_local_person`, partial: one user holds `local` | user `Cascade` |
| `one_time_codes` | a code of six digits waiting to be typed back (D189), a registration's or a password forgotten's: the HMAC of the code, its expiry, its tries, a registration's name and password's hash; one per purpose and email — [registrations](registrations.md#the-codes)'s | (`purpose`, `email`) | — (a reset's is read by its email) |
| `password_links` | a person's open password link: the HMAC of its token, when it was made and when it ends, 24 hours on ([below](#password-links)). Only an open link has a row: a new one replaces it, using it deletes it | `user_id` (one per person), `token_hash` | user `Cascade` |
| `members` | a user in a tenant, with its `role` (`admin`, `member`) in an organization and none in their own tenant, by its `tenant_kind`: what the code calls a **member**; an organization keeps an admin; `removed_at`, when an admin deactivated them (D74), null while they are a member | (`tenant_id`, `user_id`); one personal per person; one organization per person still there | tenant `Cascade` (by (`tenant_id`, `tenant_kind`)), user `Cascade` |
| `teams` | a team of an organization | (`organization_id`, `name`) | organization `Cascade` |
| `team_members` | a member's stay in a team, with its `role` (`admin`, `member`), from `joined_at` to `left_at` (D151): taking them out closes the row, putting them back opens another, so the team's history is kept; every read of a team's members today asks `IN_THE_TEAM` (`left_at IS NULL`, [`prisma-team.queries.ts`](../apps/api/src/teams/prisma/prisma-team.queries.ts)) | `id`, the primary key; one open row per (`team_id`, `member_id`) (partial) | team `Cascade`, member `Cascade` |
| `invitations` | an invitation of an email into an organization with its role, and optionally into one of its teams with its role there (D37): the hash of its token, its expiry, when it was accepted or revoked | `token_hash`; one open per (`organization_id`, `email`) | organization `Cascade`, team `Cascade`, inviter (`invited_by`, a user who invited, or null for an invitation the platform made, D114) `Cascade` |
| `triage_schedules` | a member's automatic triage of a project (D39), [triage](triage.md#the-triage-schedules-the-api)'s (set with a project's change by [workspace](workspace.md#the-triage-and-follow-comments)) | (`project_id`, `member_id`) | project `Cascade`, member `Cascade` |
| `harnesses_configurations`, `models_members` | a member's harness — which one they run on, its CLI, login, default model — and their choice of each model (D44), [harness](harness.md)'s | (`harness_id`, `member_id`); (`model_id`, `member_id`), the primary key; one selected per member (partial) | member `Cascade` |
| `members_settings` | a member's own settings: their repositories folder (D45), where all of their projects come from (D66) and their resolvers (D58), [workspace](workspace.md#where-a-members-projects-come-from)'s | `member_id`, the primary key | member `Cascade` |
| `tenant_settings` | what holds for everyone in a tenant (D119): its `log_retention_days`, how many days after a run finishes its log is kept, 30 by default ([below](#the-tenants-settings)). Every tenant has its row: the platform, the seed and a person's own tenant make it with theirs | `tenant_id`, the primary key | tenant `Cascade` |
| `actors_configurations` | a tenant's limit of resolvers per member (D45, D72), [actors](actors.md)'s, changed by an organization admin | (`actor_id`, `tenant_id`) | tenant `Cascade` |

The constraints Prisma cannot express are hand-written, in [the migration](../apps/api/prisma/migrations/20261211000000_init/migration.sql) beside Prisma's own ([persistence](persistence.md#what-postgresql-holds-and-what-holds-the-rest)), each seen to refuse in [`constraints.spec.ts`](../apps/api/test/integration/constraints.spec.ts), [`tenancy.spec.ts`](../apps/api/test/integration/tenancy.spec.ts) or [`control-panel.spec.ts`](../apps/api/test/integration/control-panel.spec.ts):

- **`team_members_same_organization`**: a PL/pgSQL trigger, on insert and update, that raises `TEAM_MEMBER_OF_ANOTHER_ORGANIZATION` when the team's organization is not the member's — a foreign key cannot compare the two.
- **`team_members_one_open_per_member`** (D151): a partial unique index on (`team_id`, `member_id`) where `left_at` is null — a member is in a team once at a time; their closed stays beside it are history.
- **`invitations_team_role_with_team`**: a `CHECK` that an invitation has a team role exactly when it names a team.
- **`invitations_team_of_organization`**: a trigger, on insert and update, that raises `INVITATION_TEAM_OF_ANOTHER_ORGANIZATION` when the team named is not of the invitation's organization.
- **`invitations_one_open_per_email`**: a partial unique index on (`organization_id`, `email`) where `accepted_at` and `revoked_at` are null — a second invitation of the same person into the same organization while the first is open is refused; a revoked or accepted one leaves room for a new one.
- **`members_one_organization_per_person`** (D62): a partial unique index on `user_id` where `tenant_kind` is `organization` and `removed_at` is null — a person who is a member of one organization is refused being made a member of another, counting the members still there: a person deactivated in one organization may join another, and is refused being made a member of the first again while in the second. The accept refuses it first, and PostgreSQL holds it for every other writer and for two accepts at once; `PrismaMemberRepository.admit` reads its collision with `PrismaErrorsUtils.isUniqueViolationOf(error, 'members_one_organization_per_person')` and answers `409 ALREADY_IN_AN_ORGANIZATION`.
- **`members_no_super_admin`** and **`users_super_admin_no_membership`** (D116): two triggers that keep a super admin out of every tenant — their own too, so a super admin has none —, from both sides — a membership still there (inserted, or its `user_id` or `removed_at` changed) of a user with a platform role, and a platform role given to a user who is a member still there, each raise `SUPER_ADMIN_NOT_A_MEMBER`. The first locks the user's row (`FOR SHARE`), so that a membership and a role given at once run one after the other and the second sees the first. `PrismaMemberRepository.admit` reads the refusal (`isTriggerRefusal`, in `admissionRefusalOf`, which says what PostgreSQL's refusal of an admission means) and answers `409 SUPER_ADMIN_NOT_A_MEMBER` "A super admin is never a member of an organization: join it with another email." (`SuperAdminNotAMember`): a super admin accepting an invitation of their email ([`control-panel.spec.ts`](../apps/api/test/integration/control-panel.spec.ts)).
- **`tenant_settings_log_retention_days_check`** (D119): a `CHECK` that a log retention is 1 to 365 days, the bounds the body's schema refuses first ([`tenant-settings.spec.ts`](../apps/api/test/integration/tenant-settings.spec.ts)).
- **`members_keep_an_admin`** (D38): a trigger, `BEFORE UPDATE OF role, tenant_id, removed_at OR DELETE`, that raises `ORGANIZATION_WITHOUT_ADMIN` when the last admin of an organization would be demoted, moved, removed or deactivated — among the members still there. It first locks the organization's row (`FOR NO KEY UPDATE`), so that two writes taking its last two admins away at once run one after the other and the second is refused, then the other admins (`FOR SHARE`), so that a unit of work whose snapshot predates a demotion is refused for the conflict and runs again ([persistence](persistence.md#what-postgresql-holds-and-what-holds-the-rest)). An organization deleted takes its members with it: by the time its cascade deletes them, its row is gone, and the trigger lets them go. An organization created with no admin yet is allowed — its super admin invites one. A personal tenant's member, of no role, passes at once (`IS DISTINCT FROM 'admin'`).
- **`members_role_in_an_organization`** and **`organizations_of_an_organization_tenant`**: two `CHECK`s on the tenant's kind, which a row carries as `tenant_kind` and its composite foreign key (`tenant_id`, `tenant_kind`) → `tenants (id, kind)` holds equal to its tenant's: a member has a role exactly in an organization, and an organization's row is an organization's tenant's.
- **`members_one_personal_tenant_per_person`** and **`users_have_a_personal_tenant`**, **`members_keep_a_personal_tenant`**: a partial unique index on `user_id` where `tenant_kind` is `personal` — at most one —, and two constraint triggers, `DEFERRABLE INITIALLY DEFERRED`, on `users` (insert, a platform role changed) and on `members` (delete, a user, tenant or kind changed), that raise `USER_WITHOUT_PERSONAL_TENANT` at commit for a user still there with no platform role and no personal member — at least one. The user, their tenant and its member are written in one transaction, in any order (`PeopleService`, [below](#the-tenants)); a user deleted takes their members and passes.

- **`user_entitlements_local_by_first_start`** and **`user_entitlements_one_local_person`** (D185): a `CHECK` that `local` is given by the first local sign-in and by nothing else, which gives nothing else; a partial unique index on `entitlement` where it is `local` — one person per installation.

The invitations' API writes `invitations` ([below](#invitations)), the platform's too ([below](#the-platform)). A platform role is set by one write only, the platform token's `POST /api/platform/super-admins` (`UsersService.createSuperAdmin`), and read for three things (D116): how long a sign-in lasts and how strictly an email's wrong passwords count ([below](#signing-in)), and whether a sign-in opens [the control panel](#the-control-panel). The users API (D36) waits for Phase 2.

## The families

Each table family is a domain module of its own, beside `tenancy/` in `src/`: its Nest module, its service, its repository (the abstract class is the DI token), its mapper, its contract files (`*.validators.ts`, `*.types.ts`, `*.interface.ts`, `*.errors.ts`, `*.constants.ts`) and its own `prisma/` folder. What is about the member a request is signed in as — the guard and its decorators — is `members/`'s; a person's sign-ins are `sign-ins/`'s (D115), and their password links `password-links/`'s, two root domains beside them. `tenancy/` keeps what spans them: the identity port and its adapter (`PasswordIdentity`, over the sign-ins), the development seed over the four services, the owner of a row (`TenantRef`, `OwnerRef`, `OwnerUtils`, `OwnershipUtils`) and the loops' run per organization (`TenantPeriodicJob`, a base class, no provider, D192). `TenancyModule` imports the four and `SignInsModule`, and exports `Identity`, `DevelopmentSeedService` (which `BootstrapService` runs first), `OwnerUtils` and `OwnershipUtils`; a module that needs a family's service imports that family's module (`BootstrapModule` imports `MembersModule`).

| Family | Tables | Its service answers today |
| --- | --- | --- |
| [`tenants/`](../apps/api/src/tenants/) | `tenants` | `createOrganization` (an organization's tenant, its id the organization's), `ensureOrganization` (the seed's), `makePersonal` (a person's own tenant, their member with no role and its settings, in the transaction open: an invitation's join, a registration; it answers the member, whom `ConnectorsService.welcome` gives the start's defaults), `ensurePersonal` (the development seed's person's) ([below](#the-tenants)) |
| [`organizations/`](../apps/api/src/organizations/) | `organizations` | `ensure` (the seed's), `create` (the platform's), both in the transaction open in the call, each its tenant first, `list`, `found` |
| [`tenant-settings/`](../apps/api/src/tenant-settings/) | `tenant_settings` | `of`, `update` (the routes, [below](#the-tenants-settings)), `ensureFor` (a tenant's row, in the transaction open: the platform's, the seed's and a person's own tenant's); `TenantSettingsQueriesService.logRetentions` (every tenant's, for the runs' loop) |
| [`users/`](../apps/api/src/users/) | `users` | `ensureDeveloper` (the development seed's person, their subject `dev:<email>`, made once), `setPassword` (the development seed's person's, at every start), `userWithPassword` (who a sign-in names, [below](#passwords)), `passwordRefusalOf`, `hashOf`, `create` (a person who joins, in the transaction open; null when the email has a user), `setPasswordHash` (a hash made before, set in the transaction open: a password link used, a password changed), `kindOf` and `kindOfEmail` (a `UserKind`, `person` or `super_admin`, read from `platform_role`; an email no row has is a person's), `createSuperAdmin` (null when the email has a user), `superAdminOf` (a super admin's profile, null for anyone else), `hasAccount`, `personIdOf` (whose password a reset's code sets: a person's, never a super admin's), `passwordMatches` (a registration's password typed again at its code), `emailOf`, `profileOf` |
| [`entitlements/`](../apps/api/src/entitlements/) | `user_entitlements` | `give` (the entitlement a giver gives, in the transaction open: `local` by the first start, `online` by every other), `heldBy`, `localPerson`; `OnlineGuard`, `@Online()` and `OnlineAccessUtils`, the guard of the phase 2's routes ([below](#entitlements-and-the-phase-2-d185)) |
| [`sign-ins/`](../apps/api/src/sign-ins/) | `sign_ins` | `signIn` (an email and a password, counted), `begin` (a sign-in of a user, as long as their kind's lasts: its token, once), `userOf` (the user of a request's cookie, for the identity port), `signOut`, `changePassword`, `endAllOf` (every sign-in of a person, in the transaction open: a password link used, a deactivation); the routes `POST` and `DELETE /api/sign-in` and `POST /api/me/password` ([below](#signing-in)) |
| [`password-links/`](../apps/api/src/password-links/) | `password_links` | `issueForMember` (an organization admin's), `issueBySuperAdmin` (a super admin's), `issueFor` (the platform token's for a super admin), `lookup`, `use`, `revokeOf` (a deactivation's, in the transaction open); the routes `POST /api/password-links/lookup` and `/use`, and `POST /api/members/:id/password-link` ([below](#password-links)) |
| [`members/`](../apps/api/src/members/) | `members` | `currentOfUser` (the member of an organization a user is, with their teams; null for a person of no organization — never their own tenant's), `memberOf` (the member a request acts as: in the tenant its URL names, else their organization's), `admitPersonal` and `personalTenantOf` (a person's own, [below](#the-tenants)), `me` (with `superAdmin`, below), `list`, `setRole`, `ownersOf` and `reassignableOwners` (below), `accountOf` (a member of the organization and their user, deactivated or not — `MemberAccount`: `id`, `userId`, `name`, `role`, `deactivated`, never answered, read by `PrismaMemberRepository.findAccount` through `memberAccountSelect` and `MemberMapper.toAccount` —, for a password link and a deactivation), `isOfOrganization`, `teamRuleHolds`, `owners` (every member, for the bootstrap), `inviteeOf` (for the invitations), `ensure`, `admit` — a member's teams asked of the `TeamMemberships` port (below), but by the two reads of every request, `findCurrentOfUser` and `meOf`, which read `team_members` (and `teams`, for `meOf`) in their one statement (D122); and the member guard, its access levels, `@CurrentUserOf()`, `@CurrentMemberOf()`, `@SignedInByToken()`, `@BeforeSignIn()`, `@SignedInAsUser()`, `@WithoutTeam()`, the routes `GET /api/me`, `GET /api/members`, `PATCH /api/members/:id/role` |
| [`teams/`](../apps/api/src/teams/) | `teams`, `team_members` | `ensure`, `isOfOrganization`, `ensureMember`, `list`, `staysOf` (every stay of every team of the organization, open or closed, with its team's and member's names: what [outcomes](outcomes.md) counts a team by), `create`, `rename`, `setMember` (an open row, or the role on the one open), `removeMember` and `removeFromAll` (the open row closed at the moment given, never deleted) (its rule table: [`team-rules.utils.ts`](../apps/api/src/teams/utils/team-rules.utils.ts)); the routes of `/api/teams`; and the members' teams, under the port the members declare (`TeamMembershipsModule`, below) |

**The members' teams.** The members declare a port, `TeamMemberships` ([`team-memberships.port.ts`](../apps/api/src/members/team-memberships.port.ts)): each member's teams with their role, by the team's name (`ofMembers`), and whether the team rule lets a member run sessions (`teamRuleHolds`, D51: in a team of the organization, or in their own tenant, which has none). Teams provides it — `PrismaTeamMemberships` over `team_members`, in `TeamMembershipsModule` ([`team-memberships.module.ts`](../apps/api/src/teams/team-memberships.module.ts)), which `MembersModule` imports. `TeamsModule` imports `MembersModule` (its guard, its roles), so the members cannot import `TeamsModule`; the small module gives them the port without a cycle. `MembersService` puts a member's record (`members` alone) with their teams (`MemberMapper.toView`, `toInvitee`). The two reads of every request do not (D122): the guard's member (`findCurrentOfUser`, `currentMemberSelect`: the member and their `team_members` rows, `teamId` and `role`) and who is asking (`meOf`, `meSelect`: the user, their platform role, their member with the organization's name and their teams by name), each one statement — through the port's reads, `GET /api/me` is 11 statements.

`invitations` is its own module, `invitations/` ([below](#invitations)), which asks the families for what it reads and writes of theirs — the member it makes and its team, in one transaction they join (D46). The families' services answer the seed, the guard, the invitations, the password links and the platform, whose use cases are theirs: an organization created (`OrganizationsService.create`), a super admin (`UsersService.createSuperAdmin`); a member promoted waits for the users API (D36).

## The tenants

D174: **every row belongs to a tenant**, a person's own or an organization. A person has their own
and at most one organization; a super admin has none. An organization is a tenant of the same id,
and each user but a super admin has a personal tenant, its member with no role.

```mermaid
erDiagram
    tenants ||--o| organizations : "one to one, same id (kind organization)"
    tenants ||--o{ members : "(tenant_id, tenant_kind)"
    tenants ||--|| tenant_settings : "its log retention"
    tenants ||--o{ runs : "tenant_id, and every table of the work"
    users ||--o{ members : "one personal, at most one organization"
    organizations ||--o{ teams : "an organization's only"
    organizations ||--o{ invitations : "an organization's only"
    members ||--o{ team_members : "a member of the team's organization"
```

**Who makes a tenant** (`TenantsService`, [`tenants/`](../apps/api/src/tenants/), the one module
that writes `tenants`): the platform's new organization and the seed's ask for its tenant first, the
organization then written with its id (`OrganizationsService.create`, `ensure`); a person's own is made
with them (`makePersonal`): the tenant, their member with no role (`MembersService.admitPersonal`), its
settings. PostgreSQL checks at the commit that each user but a super admin has one, so a writer that
forgets it is refused, whatever it is.

**Where a person is born** (D199, [`people/`](../apps/api/src/people/)): `PeopleService` makes the user,
their entitlement and their own tenant in a unit of work of its own (`Transactions.run`), a part of
the caller's when one is open — so no caller has to know the three go together. One method per way of
making the user: `make(user, givenBy)` (a registration's code, its giver `registration`; an
invitation's join, `invitation`), `makeLocal(person)` (the first local sign-in, `first_start`),
`ensureDeveloper(developer)` (the development seed's person, made once, `development_seed`). `make`
and `makeLocal` answer the person born, `{ userId, owner }`, or null when the email has a user —
nothing written —, and the caller refuses in its own words (`REGISTRATION_CODE_REFUSED`,
`ACCOUNT_EXISTS`, `LOCAL_PERSON_TAKEN`). What follows the commit is the caller's: the start's
defaults (`ConnectorsService.welcome`) and a sign-in. The families keep their tables: `PeopleModule`
imports Users, Entitlements and Tenants, and the registrations, the invitations, the sign-ins and
`TenancyModule` (the seed) import it — not `tenancy/`'s own, which imports the sign-ins.

```mermaid
sequenceDiagram
    participant C as Caller (a registration · a join · the first local sign-in · the seed)
    participant P as PeopleService
    participant PG as PostgreSQL
    C->>P: make(user, givenBy) · makeLocal(person) · ensureDeveloper(developer)
    P->>PG: its unit of work, or a part of the caller's
    P->>PG: the user (UsersService)
    alt the email has a user
        P-->>C: null, nothing written — the caller refuses
    else
        P->>PG: the entitlement (EntitlementsService.give)
        P->>PG: the own tenant, its member, its settings (TenantsService.makePersonal)
        P-->>C: { userId, owner }
    end
    Note over C,PG: the caller's commit: users_have_a_personal_tenant checked
    C->>C: welcome, then a sign-in (not the seed)
```

**What the routes act in**: the routes with no tenant in their URL act in the
person's organization only — the member guard reads their organization's member
(`findCurrentOfUser`, `IN_AN_ORGANIZATION`), `GET /api/me`'s `member` is it, and a person with no
organization is `NOT_A_MEMBER` there. Every tenant of theirs, their own too, is reached by
the routes under `/api/tenants/:tenantId/` ([the member guard](#the-member-guard)).

## The owner of a row

D25, D26, D30, D34, D39, D174: every table of a tenant's data names its tenant, and the rows a member owns name them.

| Table | Its columns | Who fills it |
| --- | --- | --- |
| `projects` | `tenant_id`, `member_id` (D48: the project is the member's) | the member who scans (`POST /api/projects/scan`) |
| `connectors`, `credentials` | `tenant_id`, `member_id` | the member who adds the connector or a harness's key; a connector's credential is its connector's owner's; the built-in connectors are ensured for every member at start (`MembersService.owners()`, [configuration-and-bootstrap](configuration-and-bootstrap.md#what-bootstrap-does-at-every-start)) |
| `runs` | `tenant_id`, `member_id` | whoever the run works for ([runs](runs.md#who-a-run-works-for)) |
| `tickets` | `tenant_id`, `owner_id` | the owner of the resolver session that claims it, from its run's context; a closed one claimed again becomes the claiming run owner's |
| `human_actions` | `tenant_id`, `member_id` | the owner of the run that asks, or of the plan whose link the human must remove |
| `plans` | `tenant_id`, `owner_id` | the member who creates it, or who starts a Builder ticket (D34) |
| `builder_tickets` | `tenant_id`, `owner_id` | the member who starts it |
| `domain_events` | `tenant_id`, and its timeline index leads with it | the tenant of the row the event is about: the run, the ticket, the ticket of the build, the plan, read in the transaction that writes the event |

The code's own data names no organization: the catalogue (`harnesses`, `models`), the `actors`, and the revisions of the Default prompts (`prompt_revisions`) — the same for every organization, written only at start, by no door, so the isolation suite's snapshot sees them unchanged by every request ([persistence](persistence.md)). The platform's own data names none either: the **built-in blocks** of the Prompt Studio (`builtin_prompt_blocks`, D169) — the same for every organization, written by the migration and then by the platform's routes alone ([below](#the-platform)), never at start; a member's request reads them and writes none.

**The tenant's name in the code** (D174): `TenantRef`, `OwnerRef`, `OwnedRow`, `CurrentMember`, `MembershipInput` and `LogRetention` name `tenantId`, and so does every table of the work, its column `tenant_id`. `teams` and `invitations` keep `organization_id`: they are an organization's; a tenant passed to them is the organization's, of the same id. What crosses to the dashboard names the organization: an invitation accepted answers `{ organizationId, teamId }`, and the platform's counts and routes name the organization.

Every owner is a `members` row with **`ON DELETE NO ACTION`**: a member who owns a row is never deleted — they are deactivated (`removed_at`, D74, [below](#deactivation)), and their rows keep their name — while a tenant deleted takes every row of it, its organization and its members included, in one statement. The tenant column is `Cascade` everywhere; an organization goes with its tenant, never alone.

The code passes an owner as an **`OwnerRef`** (`{ tenantId, memberId }`, [`tenancy.interface.ts`](../apps/api/src/tenancy/tenancy.interface.ts)), which a `CurrentMember` ([`members.interface.ts`](../apps/api/src/members/members.interface.ts)) already is: a controller hands its `@CurrentMemberOf()` member down, the MCP tools their run's `RunContext.owner`. A table whose column is `owner_id` reads and writes it through [`OwnerUtils`](../apps/api/src/tenancy/utils/owner.utils.ts) (`ownerOf` a row, `columnsOf` an owner), which the mappers of tickets, plans and Builder tickets receive; the records they build carry `owner: OwnerRef`.

**The keys of a tenant**: a Builder ticket's key is unique in its organization (a project's path is unique per member, with its code host repository, D48: [workspace](workspace.md)), a connector's key and a harness's API key in their member — every member has their own built-in connectors and their own key of a harness (D30). The reads that find a row by these keys take the tenant: `saveScanned(repository, owner)`, `BuilderTicketRepository.findByKey(tenant, key)` and `refsOf(tenant, keys)`, `ConnectorRepository.findForUse(owner, key)`, a harness's key by `(harness, member)`.

**Whose credential reads (D31).** Every read of a code host, a CI provider or a ticket tracker takes, as its first argument, the member whose connector and credential it uses ([connectors](connectors.md#whose-credential-reads)): the ticket's owner for the syncs and the listeners, the run's owner for an agent's tools and its session's connectors and harness key, the member who is looking for the Builder, the epics and the alerts. `OwnerUtils.byOwner` splits a loop's tickets by owner, so that a repository is read once per owner, with their credential. A closed ticket claimed again by another member's session becomes theirs: the re-claim writes its owner.

## Whose work it is

D68–D70: **a member's work is changed by its owner only**, an organization admin included — a plan (its settings, drafts, messages, publish, implementation, a ticket's start, its delete), a Delivery ticket (change, delete, resume), a Builder ticket (its Steps' actions, its cancel), a session (stop or cancel), a past triage (its removal), a human action (tick, reopen, and the answers to a stopped session's questions, D159: `HUMAN_ACTION_NOT_YOURS`, the owner in the write's `where`). Their colleagues read them: the lists of plans, Builder tickets and triages stay the organization's (D51), but Work lists the viewer's own tickets and human actions only, and so do the alerts and the sidebar's count.

- **The refusal.** Each kind of work has its `403` (`PLAN_NOT_YOURS`, `TICKET_NOT_YOURS`, `BUILDER_TICKET_NOT_YOURS`, `RUN_NOT_YOURS`, `HUMAN_ACTION_NOT_YOURS`); a row of another organization stays not found (D40). Where a route's write is its own (a ticket's change and delete, a human action's tick, a triage's removal), the owner is in the write's `where`, and when it matched nothing [`OwnershipUtils.refusalOf`](../apps/api/src/tenancy/utils/ownership.utils.ts) says why — no such row, or another member's — from the owner read after it (`assertAffectedOr`). Where the write is shared with the agents' and the loops' paths (a plan's, a Builder ticket's Step, a session's cancel), the owner is read and checked first, by the same `OwnershipUtils.refusalOf` (`PlansService.getOwnedOrThrow`, `BuilderService`'s, `FollowUpService.resume`, `RunQueueService.cancelOwn`): the rule is written once. The owner of a row changes with Reassign ([reassign](reassign.md), D59), which holds it in the writes that could reach the moved work from the old owner's side: a session's start (`RunStart.owner`), a Builder ticket's QA Done (`applyOwn`), a session's cancel (`RunLifecycleRepository.cancelOwn`), and every write of a plan by its owner: `heldPlanWhere` (the plan, its organization, its owner, [`plan.mapper.ts`](../apps/api/src/plans/plan.mapper.ts)) or `editablePlanWhere` (and not being published) is in its `where` — the plan's change, delete, publish, implementation, a ticket's withdraw, its harness session, and in one transaction held first the human messages and every draft's save and delete. A held write that matched nothing is answered by `PlansService.whyNotHeld`, from the plan read after it (`PlanRulesUtils.heldRefusal`: not found, `PLAN_NOT_YOURS`, being published, else `409 PLAN_CHANGED_MEANWHILE`).
- **What a member's action does to the rest stays theirs.** Cancelling one's Builder ticket cancels one's own Delivery ticket of its key, one's own sessions on it and one's resolver's human actions, never a colleague's who claimed the key meanwhile; Start refuses a key whose Delivery ticket another member holds open (`TICKET_HELD_BY_ANOTHER`, `TicketOwnershipUtils.startRefusalOf`), and discards only the starter's leftover plan of the key — a colleague's refuses the start as any plan's ticket. The alerts read the viewer's own sessions waiting, never a colleague's (D70).
- **Two writes reach a colleague's work, by decision** (D68): **Start** ticks the triage's *groom it, then start it* human action of its key, whoever's triage filed it — the work it asked for has started; and **lowering the organization's limit of resolvers** (an organization admin's, D72) brings the members above it down to it: their tickets on the resolvers turned off wait, a session already running finishes, and nothing is moved ([actors](actors.md)). A member's own lowering is refused while one of their resolvers it turns off has a session of theirs queued or running (`409 RESOLVERS_BUSY`).
- **The views name the owner**: `owner: OwnerView` (`{ id, name }`, [`tenancy.interface.ts`](../apps/api/src/tenancy/tenancy.interface.ts)) on the plans, the Builder tickets, the sessions and the triages. `MembersService` answers the facts, never a view: `ownersOf(tenant, ownerIds)` reads the owners of a whole list with one read of the members' names (`MemberRepository.ownersOf`), and answers one `OwnerView` per id, in the order of the ids (`MemberMapper.toOwnersOf`: an id it did not find is `{ id, name: '' }`); no module joins the members' or the users' tables. A member who owns work is never removed, so an owner is always found. The module's mapper then writes its view whole, its `owner` with it: `PlanMapper.toSummary` and `BuilderTicketMapper.toView` from the facts their service gathered for the list, `RunViewMapper.toNamedView`, `toNamedTriage` and `toNamedDetail` from the view the runs' repository reads with the owner's member id (`Unnamed<V>`, [`tenancy.types.ts`](../apps/api/src/tenancy/tenancy.types.ts)). A list the dashboard reads has, beside its owners, whether its viewer may reassign each item (`reassignableOwners`, below). The dashboard compares `owner.id` with the person's members of `GET /api/me`, one in each tenant of theirs (`tenants[].memberId`, D69; `isMine`, [teams](teams.md)): their own tenant's work is theirs as an organization's is. Work's views carry none: they are the viewer's own.
- **Reassign is the one move of a member's work to another** (D59): asked by its owner, an admin of a team they are in, or an organization admin — `MemberRolesUtils.mayReassign` ([`member-roles.utils.ts`](../apps/api/src/members/utils/member-roles.utils.ts), a list of rights, the first that holds), over the viewer and the owner's teams (`ReassignRightFacts`) —, and in an organization only (`reassignsIn`): a person's own tenant has no one else, its Reassign routes refuse `NOT_AN_ORGANIZATION`, and its views say `reassignable: false`, so the dashboard offers no Reassign there. A view of the work says whether its viewer may (`reassignable`): `MembersService.reassignableOwners(viewer, ownerIds)` answers it for each owner of a list, in the order of the ids, with one read of its owners' teams (`TeamMemberships.ofMembers`), and the module's mapper writes it in the view; what an agent reads of the same work is a shape of its own that has neither (the planner's `PlannerPlan`, [plans](plans.md)). The move itself — every row of the work from the old owner and their project to the new owner and theirs — is described once, as an `OwnerChange` (`from`, `to`, `projectIds`, [`tenancy.interface.ts`](../apps/api/src/tenancy/tenancy.interface.ts)), which each module's reassignment extends ([reassign](reassign.md)).
- **A team admin** keeps what they have: every membership of their team, admins included.

## The reads of a tenant

D28, D40. Every route of the dashboard hands its `@CurrentMemberOf()` member to its service, and every repository method that takes an id or a filter from the request takes the tenant first and puts it in its `where`: `findRecord(tenant, id)`, `findListing(viewer, id)`, `findById(tenant, id)`, `page(tenant, filter)`, `change(tenant, id, …)`, `delete(tenant, id)`. A row of another organization answers the same not found as a missing one (`404 PROJECT_NOT_FOUND`, `PLAN_NOT_FOUND`, `RUN_NOT_FOUND`, `TICKET_NOT_FOUND`…), so an id reveals nothing. What it covers:

| Area | Scoped by | Methods |
| --- | --- | --- |
| Projects | **member** (D48); only the scheduler's `due` and `scheduleNext` by organization | `listings`, `findListing`, `findRecord`, `all`, `present`, `countExisting`, `countEnabled`, `markMissing`, `change` (its own update first, so another's id fails the transaction) |
| Connectors, credentials | **member** (D30) | `findById`, `findForUseById`, `findByIds`, `update`, `delete`, `resetStatus`, `recordStatus`; a credential's `update`, `delete` |
| Plans | organization; its owner's writes by the owner (above) | `list`, `findById`, `plannedTickets` (through the plan); `change`, `delete` |
| Builder tickets | organization | `list`, `findById`, `findByPlanId`, `delete`, `apply` |
| Runs | organization | `page`, `findDetail`, `findStatus`, `cancel`, `pageTriages`, `findTriageStatus`, `costTotals`, and `logs` through the run; `removeTriage`, `cancelOwn` and `waitingReasons` by its owner (D70) |
| Tickets, human actions | organization; Work's lists and writes by their owner | `findListing`, `findSessions`, `sessionsByKeys`, `byKeys`, `findView`, `openCountsByTicket`; `page`, `change`, `delete`, `listOpen`, `pageDone`, `setDone`, `countOpen` by the owner |

**A child row is reached through its parent** (D40): a plan's drafts, messages and questions, a run's log lines, a project's configurations and connections are written by the id of a parent the use case read in its tenant first; a draft id from the route is looked up among the drafts of that plan before any write. The code that is not a route passes the tenant it already has: the run's owner in a workflow MCP tool (`RunContext.owner`), the run's owner on a `RunFinishedEvent`, the organization of a stored domain event in its listeners, the ticket's owner in the answer listener, a Builder ticket's own record (it carries its `tenantId`), and the organization each plan's row names in the implementation loop (`PlanOfTenant`).

**The workflow MCP tools** read and write in the organization of their run's owner (`RunContext.owner`): a ticket claimed, tracked or changed (`findByKey`, `findFollowed`, `reclaimClosed`, `changeOwn`), a resolver's tickets and the pull requests of the open tickets' branches (`forResolver`, `openWithBranches`, D136), an open human action looked up before one is added (`findOpen`), the publisher's records on its plan (`recordTicketPublished` and its siblings, `recordPublishError`, `recordEpic`, each taking a `PlanOfTenant`), and every plan read through `PlansService.getOrThrow(owner, planId)`.

**The background loops** run once per organization **that has work for them**. Each loop first asks its repository which organizations do — one `GROUP BY organization_id` on an index that leads with the status of its work (`tenantsToSync`, `tenantsWaitingForAnswers`, `tenantsFollowed`, `tenantsImplementing`), or the due schedules read on their `(enabled, next_run_at)` index (`tenantsWithDue`) — so that a tick costs as much as the work and never as much as the list of organizations: a million organizations with nothing to do cost nothing. Each loop's condition is stated once in its repository and serves both questions. Every loop extends `TenantPeriodicJob` ([`tenant-periodic-job.ts`](../apps/api/src/tenancy/tenant-periodic-job.ts), D192), which then runs the loop's `runIn` in each — handed the tenant's reference, or what the loop read of it with it (`TenantPeriodicJob<T extends TenantRef>`: an organization's log retention) —, one after the other: one organization that fails is logged `<loop>: <tenantId>: <cause>`, and the next still runs. The scheduler (`due`, `scheduleNext`), the pull request watch (`toSync`, its sync's writes by the ticket's owner and its review listener's cursor), the answer listener (`waitingForAnswers`), the build sync (`followed`) and the plan implementation (`implementationRequested`) read only that organization's rows. The indexes are in [the migration](../apps/api/prisma/migrations/20261211000000_init/migration.sql) ([persistence](persistence.md)). Two stay global, by design: **the queue's dispatch**, which fills the slots of the one Runner until each member has theirs (D9), and **the outbox**, whose every event carries the organization its listeners read in.

## The doors

Every door of the API (D121) — its **146 routes**, the **23 workflow MCP tools** and the **8 loops**
on an interval — has a row of [`doors.ts`](../apps/api/test/isolation/doors.ts), the one list of
them, with its family and its scope, and every one is tried: [`doors.spec.ts`](../apps/api/test/isolation/doors.spec.ts) starts the
service and fails on a door with no row, a row with no door, a family with no spec, or a door with a
secret whose exemption names no reason or a spec that does not exist. **A new door is a new row**, and its case in its family's spec: the family's spec fails on a
door it has no case for. A door that takes a body has a row of
[`door-bodies.ts`](../apps/api/test/isolation/door-bodies.ts) too — its controller's schema, as
`z.input` reads it, a tool's arguments from its shape in `mcp.validators.ts` —, and every call of the
audit names its door: a case sends what the door accepts or does not compile. The scope says who "the other" is:

| Scope | The other | What a door proves |
| --- | --- | --- |
| `tenant` | a stranger, the admin of organization B; `developer` in their other tenant | the other's ids answer what ids that do not exist answer — the same status and code —, change no row, and the caller's own succeed: B's, and `developer`'s own tenant's from their organization and the reverse |
| `organization` | the same; and a person's own tenant | as `tenant`; and in a person's own tenant — the person alone's, `developer`'s own — `403 NOT_AN_ORGANIZATION`, no row changed: the doors of `@OrganizationOnly()`, an organization's teams, members and invitations, a member's deactivation, activity and password link, Reassign |
| `member` | the stranger, a teammate of the caller's team; `developer` in their other tenant | as above for the other's; a teammate's ids are refused, and change no row |
| `platform` | every person of either organization, a member or an admin, from the server and through its proxy | refused, no row changed; a super admin's sign-in admitted on the control panel's routes, the platform's token alone on those making super admins (a super admin's sign-in refused there); a row of B's named under A's id answers as one that does not exist |
| `secret` | organization B | exempt from the other's ids, its secret being its id: its row names the spec that refuses a secret wrong, used or expired; a secret of A's succeeds, and answers and writes nothing of B's |
| `none` | everybody: both organizations, every person | called by nobody signed in, through the proxy, it succeeds, and answers and writes nothing of any party's — `GET /api/health` (D125), family `health`, [`health.isolation.spec.ts`](../apps/api/test/isolation/health.isolation.spec.ts) |

A door of the Runner's side is called by `developer`'s Runner — paired, connected, holding runs —,
with the teammate's and the stranger's Runners connected and holding runs of their own; a tool by a
run of `developer`'s, through their Runner, with its run's token. A tool takes no tenant's id: what
it names is a draft's id, a repository's name, a ticket's key, an error's signature, a pull request's
number. A draft or a repository of another plan's or member's is refused as one of the run's plan that
does not exist (`member`); a key, a signature or a tracked pull request is the organization's once
(`organization`: the tickets' keys, D61, D107), so the stranger's is `developer`'s organization's
own, claimed or tracked there, theirs unchanged, and the teammate's is shared by design. What a code
host or the CI answers a tool is read with `developer`'s credential, checked on every call the fake
recorded — the CI's build and log endpoints (`list_ci_jobs`, `read_ci_log`, D163) over REST among them.

A door taking no id of a row — a list, the caller's own settings — answers none of the other's ids
(the stranger's organization, member, user and team; a teammate's member and user on a member's
door) nor the values its case gave the other, every value it gave the caller, and writes no row
naming the other. A door with an id in a query or a body (a list's `projectId`, a Builder start's
project, a plan's repositories, an invitation's team, Reassign's member) has a case for each way
the id reaches it; a nested door (`/api/plans/:id/tickets/:ticketId`,
`/api/teams/:id/members/:memberId`) a case with the caller's own parent and the other's child. A
door that narrows to the caller's own has a case where a teammate's is among the other's:
`GET /api/runs?mine=true`, the Agents of Work, answers `developer`'s session and neither
the teammate's nor the stranger's. A door that matches a value which is not an id has a case where
the other organization holds the same value: `GET /api/runs?ticketKey=`, the sessions beside one on
a session's page, answers the organization's sessions that claimed or followed up its ticket
of that key, and neither the stranger's on its own ticket of the same key nor the organization's on
another ticket.

| Family | Its doors | Cases |
| --- | --- | --- |
| projects, connectors, harnesses, plans, builder, runs, work, people, settings | the dashboard's 98 routes | 127 |
| runner, workflow-mcp | the Runner's 11 routes, `/mcp`'s 3, the 23 tools | 37 |
| loops, platform, secrets | 8 loops, the platform's 9 routes, the 15 doors a secret opens, the registrations' and the resets' among them | 32 |

Among the doors, and what each proves: `PUT /api/me/pause` (D204, settings, `person`), the pause of the caller's person alone, nothing of the teammate's nor the stranger's written; `GET /api/outcomes` (D149, people), the member's own weeks naming nobody else's and another organization's team answered as a missing one ([`people.isolation.spec.ts`](../apps/api/test/isolation/people.isolation.spec.ts)); `GET /api/runner/notifications` (D158, runner, `member`), Tillerly Desktop's stream: each party's app listening, a human action opened for the teammate, the stranger and `developer`, `developer`'s stream hears their own item only, the others' apps their own ([`runner.isolation.spec.ts`](../apps/api/test/isolation/runner.isolation.spec.ts), [desktop](desktop.md#notifications-d158)); `GET` and `PUT /api/runner/notification-mutes` (D161, runner, `member`), each party muting another kind: `developer`'s Runner reads its member's alone, and replacing them leaves the teammate's and the stranger's as they were (`ownDoor`, same spec); the Permission requests (D154), a family of their own, `permission-requests` — `GET /api/permission-requests` and `POST /api/permission-requests/:id/answer` (`member`: a teammate's request is `403 PERMISSION_REQUEST_NOT_YOURS`, another organization's `404`), in [`permission-requests.isolation.spec.ts`](../apps/api/test/isolation/permission-requests.isolation.spec.ts) —, and the Runner's `POST /api/runner/runs/:id/permission-requests` (runner: only of a run its member's Runner holds), a case of `runner.isolation.spec.ts`; and `list_ci_jobs` and `read_ci_log` (D163, workflow-mcp, `organization`), a resolver's Fix the build reading a red CI build's failed jobs and a failed job's log tail over REST — the CI's build and log endpoints asked with `developer`'s CI credential alone, the fake answering a text body as a `Content-Range` would (`workflow-mcp.isolation.spec.ts`, `FakeVendors.answerText`); and the twelve doors of a member's Custom prompts (custom-prompts): `GET` and `POST /api/prompts` (`ownDoor`: the library names only the caller's prompts, a teammate's and a stranger's named apart), and every door taking a prompt's or a version's id — a prompt made from a version, `PUT /api/prompts/active/:actorType`, `GET`, `PATCH` and `DELETE /api/prompts/:id`, `PUT /api/prompts/:id/draft`, `POST /api/prompts/:id/versions`, `GET /api/prompts/:id/versions/:number`, `POST …/restore` — (`idDoor`, `member`: a teammate's and another organization's prompt or version answered as a missing id, nothing changed; each party's prompt made from the default, the Resolver's instructions naming only its placeholders), `DELETE /api/prompts/active/:actorType` (`ownDoor`: the others' active versions kept), all `member`; and `GET /api/prompt-revisions/:hash` (`organization`: the code's text, naming nobody) ([`custom-prompts.isolation.spec.ts`](../apps/api/test/isolation/custom-prompts.isolation.spec.ts), [prompts-and-permissions](prompts-and-permissions.md#custom-prompts)); the nine doors of the Prompt Studio's blocks: `GET` and `POST /api/prompt-blocks` (`ownDoor`: the library names the caller's blocks and the built-in ones, a teammate's and a stranger's named apart), `POST /api/prompt-blocks/:id/duplicate`, `PATCH` and `DELETE /api/prompt-blocks/:id` (`idDoor`, `member`: a teammate's and another organization's block answered as a missing id, nothing changed) ([`custom-prompts.isolation.spec.ts`](../apps/api/test/isolation/custom-prompts.isolation.spec.ts)), and `GET`, `POST /api/platform/prompt-blocks`, `PATCH` and `DELETE /api/platform/prompt-blocks/:id` (`platformDoor`: every person of either organization refused, nothing changed, a super admin's sign-in admitted; they name no organization) ([`platform.isolation.spec.ts`](../apps/api/test/isolation/platform.isolation.spec.ts), [prompts-and-permissions](prompts-and-permissions.md#prompt-blocks)).

**Under the tenant alone**: every door of the work is named by its path under `/api/tenants/:tenantId/` ([`doors.ts`](../apps/api/test/isolation/doors.ts), `isTenantDoor`), and every person calls it in their own tenant (`Caller.urlPathOf` fills `:tenantId`); every route under `/api` is under its tenant or among the routes outside a tenant (`ROUTES_OUTSIDE_A_TENANT`, `isOutsideATenant`), each with its door, and a signed-in member calling a route of the work without its tenant is answered `404 ROUTE_NOT_FOUND` ([`doors.spec.ts`](../apps/api/test/isolation/doors.spec.ts)). The stranger calling a door in `developer`'s tenant and in one that does not exist is `404 TENANT_NOT_FOUND` both, nothing changed (`proveOthersTenantRefused`). The answers read are those `ANSWERS` names by the same paths (`scripts/answers.mjs`, `doorOf`).

**The tenants' audit.** The scope `tenant` is every door of the work — 16 doors —, and `organization` the 17 of `@OrganizationOnly()`. A **fourth person** is arranged, **alone**: registered by their email and the code the fake mailer kept (`registered`, [`tenants.ts`](../apps/api/test/isolation/tenants.ts)), in their own tenant and no organization; and every person carries their own tenant (`Person.own`, its member read from the database, which no answer names). Each family's doors are then proved under the tenant, each world on a service of its own (`describeOnItsOwn`, [`door-proofs.ts`](../apps/api/test/isolation/door-proofs.ts)):

- **another person's tenant** — `developer`'s organization, `developer`'s own, the person alone's, called by the stranger; `developer`'s two, called by the person alone — and a tenant that does not exist answer `404 TENANT_NOT_FOUND`, nothing changed (`proveOthersTenantRefused`);
- **an organization's door in a person's own tenant** — the person alone's, `developer`'s own — answers `403 NOT_AN_ORGANIZATION`, nothing changed (`proveNotAnOrganization`, the 17 `organization` doors);
- **a person's own rows unseen from their organization, and the reverse**: every case of a door taking ids or answering the caller's own, of scope `tenant` or `member`, runs again in three crossed worlds (`CROSSINGS`), where `developer` acts in one of their tenants and "the stranger" is `developer` in the other, so that the case's stranger's rows are `developer`'s own made there. A personal tenant has its owner alone: on a tenant's door the teammate's part is played there by `developer` themselves, on a member's door the teammate stays in organization A as another member. A case that needs an organization's teams, or a teammate beside the caller, says `acrossTenants: false` and is not crossed: three, Outcomes by a team, Agents' *mine*, the actors' list.
- the codes of a registration and of a reset are `secret` doors (`doors.spec.ts` holds it).

```mermaid
flowchart LR
    subgraph OWN["own against organization"]
        D1["developer, in their own tenant"] -- "the case's own ids" --> OK1["succeeds"]
        D1 -- "the case's stranger's: developer's rows in organization A" --> NF1["as ids that do not exist, nothing written"]
    end
    subgraph ORGANIZATION["organization against own"]
        D2["developer, in organization A"] -- "the case's own ids" --> OK2["succeeds"]
        D2 -- "the case's stranger's: developer's rows in their own tenant" --> NF2["as ids that do not exist, nothing written"]
    end
    ALONE["the person alone, in their own tenant"] -- "an organization's door" --> NAO["403 NOT_AN_ORGANIZATION"]
    ALONE -- "developer's tenants" --> TNF["404 TENANT_NOT_FOUND"]
```

**Outcomes in a person's own tenant** reads where the history begins from the tenant's creation (`TenantsService.createdAtOf`) and the tenant's members by name (`MembersService.namesIn`, no role): a personal tenant has no organization's row and no role, and reading them would answer `500`.

How a door is tried ([`door-proofs.ts`](../apps/api/test/isolation/door-proofs.ts)), the service
started once per family by [`isolation-app.ts`](../apps/api/test/isolation/isolation-app.ts) — the
whole `AppModule` through `@nestjs/testing`, its edge as `main.ts` sets it, on a migrated PostgreSQL
database, the loops' intervals removed once it has started, the vendors' HTTP (`VendorHttpUtils`) and
the MCP servers' probes replaced by fakes that record each call and its credential — and its three
people made through the doors themselves by [`tenants.ts`](../apps/api/test/isolation/tenants.ts):
`developer` signs in, invites the teammate, who joins; the platform's API makes organization B and
invites its admin, the stranger, who joins and makes a team. Every answer a `Caller` gets of a route the
dashboard reads is read as the dashboard reads it (D177, `scripts/answers.mjs`: `metAnswerOf`, then the
reader, [testing](testing.md#the-answers-parsed-d177)): an answer it cannot read fails the door's proof.
Each door's proof has 30 s (`DOOR_PROOF_TIMEOUT_MS`): under
vitest's 5 s alone, past it beside the rest of the suite on a loaded machine with nothing wrong
([testing](testing.md)):

```mermaid
sequenceDiagram
    participant T as A family's spec
    participant API as AppModule over HTTP
    participant DB as PostgreSQL
    T->>DB: rows of each party (rows.ts, or the doors as their owner)
    T->>DB: snapshot of every table, once quiet
    T->>API: the door with ids that do not exist
    API-->>T: what a missing id answers
    T->>API: the door with the stranger's ids
    API-->>T: the same status and code
    T->>API: the door with the teammate's ids (a member's door)
    API-->>T: refused
    T->>DB: snapshot after each call: no row changed
    T->>API: the door with the caller's own ids
    API-->>T: it succeeds
```

The Runner's side ([`runners.ts`](../apps/api/test/isolation/runners.ts)): each party's Runner is
paired directly with a token the test holds; a run it holds is a `running` row with its token's hash,
as a dispatch leaves it, and its Runner's hello reports it, so that the API follows it and its token
opens the workflow MCP server. The stream's case (`streamDoor`) has the teammate and the stranger, then
`developer`, start a triage and stop a session from the dashboard: each Runner hears its own job —
with its member's Datadog credential, its Tickets read through Atlassian authorized in the harness as the
claude.ai connector its Runner reports connected (`triageableOf`: a server of `claude mcp add` is not
one a session loads, D182) — and its own stop, and `developer`'s stream nothing of theirs. Tillerly Desktop's stream of notifications (D158) is opened beside it with the same token (`TestRunner.listen()`, never refused as a second connection), its case a `streamDoor` too:

```mermaid
sequenceDiagram
    participant T as runner and workflow-mcp specs
    participant R as each party's Runner (TestRunner)
    participant API as AppModule over HTTP
    T->>API: a running run of each party, its token's hash in its row
    R->>API: GET /api/runner/events, then hello with the runs it holds
    API-->>R: followed: reports taken, run tokens open /mcp
    T->>API: the teammate's and the stranger's triage and Stop (their dashboards)
    API-->>R: their job and their cancel, on their member's stream only
    T->>API: developer's Runner reports on their runs, sends their run tokens
    API-->>T: RUNNER_RUN_UNKNOWN, unknown run token: as for a run that does not exist
    T->>API: a tool with the stranger's draft, repository, key or signature
    API-->>T: refused as missing, or developer's organization's own
```

A loop (`loopDoor`) is ticked once, its job taken from the service started, with work of
`developer`'s and of the teammate's in A and of the stranger's in B — their repositories of one name,
their keys alike (D61) —, each party's credential of the vendor set on their own connector
([`credentials.ts`](../apps/api/test/isolation/credentials.ts)). Every vendor's call naming a party's
work — a pull request's path, a ticket's key, a commit — carries that party's credential and no other,
every party's credential is used, no row the tick writes names two parties' work or one's with the
other organization, and each party's work is done: its pull request merged, its review or answer
followed up by a session of theirs, its build recorded, its planned ticket started, its log kept or
removed by its own organization's days (D119), its Builder ticket moved to its own organization's
commit, its scheduled triage's job on its own Runner with its own Datadog credential:

```mermaid
sequenceDiagram
    participant T as loops spec
    participant DB as PostgreSQL
    participant J as the loop's job
    participant V as FakeVendors
    T->>DB: work of developer's and the teammate's (A) and the stranger's (B)
    T->>DB: snapshot, once quiet
    T->>J: one tick
    J->>V: each party's work, with its owner's credential
    V-->>J: the fake's answer
    J->>DB: each party's work done
    T->>DB: snapshot: no row names two parties' work
    T->>V: no call names a party's work with another's credential
```

A person's call to `/api/platform` at the API's own port on the loopback is refused by the edge
(`PLATFORM_TOKEN_REQUIRED`, `local-access.ts`) before any guard: online, the dashboard reaches the
API through the server's proxy, which adds `X-Forwarded-For`. The platform's cases call each person
both ways (`Caller.throughProxy`), so its guards are tried, and the super admin through the proxy.
A door with a secret (`secretDoor`) is used with one of A's — `developer`'s password or sign-in,
an invitation or a password link an admin of A made, a pairing `developer` approves —, and what
ends sign-ins or pairs a Runner leaves every other party signed in and their Runners paired.

**What the audit is made of.** [`isolation-app.ts`](../apps/api/test/isolation/isolation-app.ts) starts the service and holds its fakes: `FakeVendors` — every JSON call through its `jsonAnswer`, with no header, and a log's tail as bytes, as `VendorHttpUtils` answers them —, `FakeMcpServers` — every probe answered with its tools, as `McpProbeClient` answers a server that took the credential: no status, no cause (D166) —, the routes read from Nest's metadata, and `StatementCount`: the statements the service sent — on a client built as `PrismaService` builds it, its sessions in UTC (D214) —, the last 100 with their text and values, which the statement budget spec counts and `EXPLAIN`s ([testing](testing.md)). [`runners.ts`](../apps/api/test/isolation/runners.ts) is `TestRunner` — each party's Runner, its stream read, its hello with the runs it holds, at the channel's current version, 2 (D137), and with no capability; `listen`, its Tillerly Desktop's stream of notifications (D158); `heldRunOf`; `triageableOf` —; [`credentials.ts`](../apps/api/test/isolation/credentials.ts) each party's credential of Bitbucket, Jira and Buildkite, as its calls carry it; [`snapshot.ts`](../apps/api/test/isolation/snapshot.ts) every row, once quiet; [`rows.ts`](../apps/api/test/isolation/rows.ts) the rows a door is tried on — a plan with its drafts, a project's repository always with its code host, `codeHost` beside `codeHostRepo`, as the `CHECK` of `projects` holds —; [`door-proofs.ts`](../apps/api/test/isolation/door-proofs.ts) the proofs (`proveDoors`, `idDoor`, `ownDoor`, `streamDoor`, `loopDoor`, `platformDoor`, `secretDoor`, `ofEachParty`); and each family has its `<family>.isolation.spec.ts`.

## The identity port

[`Identity`](../apps/api/src/tenancy/identity.port.ts), an abstract class and the DI token, has one method:

- `currentUser({ authorization, cookie })` → `SignedInUser` (`{ userId }`, [`tenancy.interface.ts`](../apps/api/src/tenancy/tenancy.interface.ts)), or `NotSignedIn` ([`members.errors.ts`](../apps/api/src/members/members.errors.ts), `401 NOT_SIGNED_IN` "Sign in to use the service.", the kind `unauthenticated`, [http-edge](http-edge.md#errors-on-the-wire)), whose code is `NOT_SIGNED_IN` of [`members.constants.ts`](../apps/api/src/members/members.constants.ts): the dashboard reads it to open the sign-in page ([teams](teams.md#sign-in)). The port tells only **who** is asking: which member they are is the members' to say (`MembersService.currentOfUser`, the guard asks it), so that a person of no organization yet can sign in and accept an invitation.

`TenancyModule` binds it to [`PasswordIdentity`](../apps/api/src/tenancy/password-identity.adapter.ts) (`useClass`), in **every** environment (D115): a request is signed in as the user of the sign-in it presents (`SignInsService.userOf({ authorization, cookie })`, [below](#signing-in)) — a browser's by its cookie, Tillerly Desktop's by its bearer (D175, [`SignInCredentialUtils`](../apps/api/src/sign-ins/utils/sign-in-credential.utils.ts)), one or the other: a request presenting both presents none (and the local access policy refuses it before, `ONE_IDENTITY_PER_REQUEST`, [security](security.md#who-can-reach-the-service)). The member guard, the super admin's guard and the routes that end or keep a sign-in read the two headers one way (`IdentityRequestUtils`). Whose person a member is, the members answer (`MembersService.userIdOf`, `userIdsOf` — one statement for several, `MemberMapper.toMemberUser` —, `ownersOfUser`: the memberships still there), which the person's Runner, their folder and their harness's machine part are read by (D175, D179). An identity provider (OIDC) would be another adapter behind the same port (D13, amended by D115).

**The development seed** ([`DevelopmentSeedService`](../apps/api/src/tenancy/development-seed.service.ts)) is prepared first at every start, by `BootstrapService` ([configuration-and-bootstrap](configuration-and-bootstrap.md#what-bootstrap-does-at-every-start)). `prepare()` reads a table by environment (`preparations`): `development` runs `ensure(TILLERLY_DEV_USER_EMAIL, TILLERLY_DEV_PASSWORD)`, `production` nothing — online, organizations are the platform's (D114). `ensure(email, password)`, by the fixed ids of `DEVELOPMENT_SEED` ([`tenancy.constants.ts`](../apps/api/src/tenancy/tenancy.constants.ts)), asks each family for its own rows, in the order of their foreign keys: the organization and the team "Development", the user `user-development` with the subject `dev:<email>` and their password (`UsersService.setPassword`), the member `member-development`, admin of the organization and of the team. It creates only what is missing, but the password, hashed again at every start: a change of `TILLERLY_DEV_PASSWORD` is the development seed's person's password from the next start. The development seed's person gets the email of the **first** start and keeps it, and is put in the team only when the member is created (`MembersService.ensure` answers whether it created the row) — an admin who takes them out of it is not undone by the next start. The development seed's person signs in on `/sign-in` with that email and `TILLERLY_DEV_PASSWORD`; another `TILLERLY_DEV_USER_EMAIL` later changes nobody and signs in nobody: a second person is tried with an invitation's link, as online ([below](#joining-with-a-password)). It is not one transaction: a start that stopped halfway is completed by the next.

## Signing in

D115, and a super admin's shorter sign-in and stricter count D116: [`apps/api/src/sign-ins/`](../apps/api/src/sign-ins/), a root domain module — `SignInsModule`, which imports `UsersModule` and exports `SignInsService` and `SignInCookieUtils`, imported by `TenancyModule` (the identity port asks it), `InvitationsModule` (a person who joins is signed in), `PasswordLinksModule` (a link used signs in, after ending every sign-in), `DeactivationModule` (a member deactivated is signed out everywhere) and `AppModule`. Its page and the person's menu are the [teams](teams.md#sign-in) node's.

| Route | Does | Refusals |
| --- | --- | --- |
| `POST /api/sign-in` `{ email, password }` (`signInBodySchema`: the email as `userEmailSchema` reads one; a password of 1 to 128 characters, `signInPasswordSchema`, so that no rule changed later locks a person out) | `204` and `Set-Cookie`: a sign-in begun; no body carries its token | `400 REQUEST_REJECTED`, never echoing the password; `401 SIGN_IN_REFUSED` "Email or password is wrong." — the same for an email with no user, a user with no password yet and a wrong password; `429 TOO_MANY_ATTEMPTS` "Too many attempts: try again in N minutes." |
| `DELETE /api/sign-in` | `204` and a `Set-Cookie` that clears the cookie (`Max-Age=0`): the sign-in of the request's cookie ended, its row deleted; the person's other sign-ins (another browser) stay | `401 NOT_SIGNED_IN`, from the guard |
| `POST /api/me/password` `{ current, password }` ([`password.controller.ts`](../apps/api/src/sign-ins/password.controller.ts); `changePasswordBodySchema`: the current one as a sign-in reads it, the new one as a password is chosen) | `204`: the password changed, every **other** sign-in of the person ended — the browser it was changed from stays signed in | `400 REQUEST_REJECTED`; `401 CURRENT_PASSWORD_WRONG` "Your current password is wrong." (`CurrentPasswordWrong`), counted as a sign-in's wrong password on the address and the email; `429 TOO_MANY_ATTEMPTS`; `400 PASSWORD_IS_EMAIL`; `401 NOT_SIGNED_IN` |

`POST` is `@BeforeSignIn()` ([`before-sign-in.decorator.ts`](../apps/api/src/members/before-sign-in.decorator.ts)): the member guard leaves it alone (the metadata of `@SignedInByToken()`: what it sends proves who is asking) and the tight throttler counts it (`@TokenlessRoute()`, `TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE`, [http-edge](http-edge.md#rate-limits-d97)), as it counts the invitations' `lookup` and `join` ([below](#invitations)). `DELETE` and `POST /api/me/password` are `@SignedInAsUser()`: a person of no organization, and a super admin, who is a member of none, sign out and change their password too. For the local access policy all three are routes of the dashboard, unchanged: a write needs the dashboard's `Origin` and a JSON body ([security](security.md#who-can-reach-the-service)).

**Changing one's password** (`SignInsService.changePassword`): the user's email (`UsersService.emailOf`), then the current password checked as a sign-in's — `AuthFailuresService.guarding` over the same two keys, a wrong one `CurrentPasswordWrong`, of the kind `unauthenticated`, so counted —, the new one not the email (`PASSWORD_IS_EMAIL`) and hashed before the unit of work; then one transaction (`Transactions.run`): the hash set (`UsersService.setPasswordHash`) and every sign-in of the person but the one of the request's cookie deleted (`SignInRepository.endOthersOf(userId, tokenHash)`, the cookie's token hashed as `userOf` hashes it). Its dialog is the [teams](teams.md#sign-in) node's.

**How long a sign-in lasts** ([`sign-ins.constants.ts`](../apps/api/src/sign-ins/sign-ins.constants.ts)), by the **kind** of its user (`UserKind`, [`users.types.ts`](../apps/api/src/users/users.types.ts): `person`, or `super_admin`), one row each in `SIGN_IN_LIVES`: a person's until 7 days after its last use (`idleMs`) and 30 days after it began at most (`maxMs`, its `expires_at`); a super admin's 30 minutes unused and 8 hours at most (D116: their sign-in opens the control panel from the internet with a password only). `begin` reads the kind (`UsersService.kindOf`) for the `expires_at` and the cookie's `Max-Age`; the idle time is read from `users.platform_role` when the sign-in is checked — no column of its own. [`SignInMapper`](../apps/api/src/sign-ins/sign-in.mapper.ts) states it once, as `where`s: `liveAt(at)` — `expires_at > at`, and an `OR` of one branch per kind: the user's `platform_role` that kind's (`USER_KIND_ROLE`, [`users.constants.ts`](../apps/api/src/users/users.constants.ts)) and `last_used_at` within its idle time —, `endedAt(at)`, its opposite, and `staleAt(at)` — last used more than a minute before (`SIGN_IN_TOUCH_MS`). A kind added to `UserKind` does not compile until `SIGN_IN_LIVES` and `FAILURE_STRICTNESS` say it. A request writes its use only when it is stale (`touch`, the condition in the `updateMany`'s `where`): every read of a page is a request, and a minute is nothing against seven days. No loop sweeps the ended rows: `begin` deletes the person's ended sign-ins before it writes a new one (`deleteEnded`). **What ends them** besides: a password set from a link and a deactivation end **all** of a person's (`endAllOf`, [below](#password-links), [below](#deactivation)), a change of password every one but the browser's (`endOthersOf`, above) — each in its transaction, so that a rollback ends nothing.

**The token and its cookie** ([`SignInCookieUtils`](../apps/api/src/sign-ins/utils/sign-in-cookie.utils.ts)): 32 random bytes in base64url (`SecretTokenUtils.newSecret`), kept only as its HMAC-SHA256 with `TILLERLY_TOKEN_KEY` in base64url (`sign_ins.token_hash`, D95), handed to the browser once, in `Set-Cookie: <name>=<token>; Path=/; HttpOnly; SameSite=Strict; Max-Age=<seconds>[; Secure]` — `Max-Age` the kind's `maxMs` (2592000, 30 days, for a person; 28800, 8 hours, for a super admin) — no script of a page reads it, no page of another site makes the browser send it, and it lasts as long as the sign-in may. Its name and `Secure` are `AppConfig.signInCookie` ([configuration-and-bootstrap](configuration-and-bootstrap.md#appconfig)): `__Host-tillerly_sign_in`, `Secure`, when the dashboard is served over HTTPS (`TILLERLY_PUBLIC_URL`); `tillerly_sign_in`, plain, on `http://localhost` in development, where a `Secure` cookie is not kept by every browser. `tokenOf` reads the token from the `Cookie` header: another cookie, an empty value or none is no token. The token travels in no body and no URL.

**Wrong passwords are counted** (D97, [`AuthFailuresService.guarding`](../apps/api/src/rate-limit/auth-failures.service.ts)): a sign-in's check is guarded by two keys, its address (`password:<address>`) and the email it names (`password:account:<email>`, `ClientAddressUtils.failureKeyOfAccount`). A rejected one — `SIGN_IN_REFUSED`, or `CURRENT_PASSWORD_WRONG` on a change of password, of the kind `unauthenticated` — counts on both; any other failure counts nothing. Each key is named with its **strictness** (a `GuardedKey`, `SignInsService.passwordKeysOf`): the address `standard`, the email by the kind of its user (`FAILURE_STRICTNESS`, `UsersService.kindOfEmail`) — a super admin's `strict`, held to `STRICT_FAILURE_LIMITS`, 5 within 30 minutes, constants of the code ([`rate-limit.constants.ts`](../apps/api/src/rate-limit/rate-limit.constants.ts)); every other key to `TILLERLY_RATE_LIMIT_AUTH_FAILURES` (10) within `TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES` (10). An attacker learns that an email is a super admin's only after 5 tries, and is then held 30 minutes. Past its limit on **either** key, every attempt is refused `TOO_MANY_ATTEMPTS`, the right password too, until that key's window ends (`FailureWindowUtils.attempt`, the longest wait of the keys): a password can be guessed, so a guess past the limit must learn nothing — from one address, or from many against one email. A token of 256 bits is not guessed, and its right one passes whatever the count ([http-edge](http-edge.md#rate-limits-d97)). The counts are in memory, as the rate limits: a restart forgets them. Each attempt is counted on both keys **before** its check runs, in one synchronous step (`FailureWindowUtils.attempt`), and given back when it was no failure — the right password, or a failure of another kind (`giveBack`, `giveBackUnlessRejected`): attempts sent at once count each other, so twice the limit sent together has only the limit checked — a count read before scrypt and written after would let them all through.

```mermaid
sequenceDiagram
    autonumber
    actor P as Person (browser)
    participant T as ThrottlerGuard
    participant C as SignInsController
    participant S as SignInsService
    participant F as AuthFailuresService
    participant U as UsersService
    participant R as SignInRepository
    P->>T: POST /api/sign-in { email, password }
    T->>T: each route's limit, and the tight one (@BeforeSignIn)
    T->>C: the member guard left it alone
    C->>S: signIn(body, address)
    S->>U: kindOfEmail(email): a super admin's email counts strict
    S->>F: guarding([password:address, password:account:email], check)
    alt either key past its limit (the email's 5 in 30 minutes for a super admin)
        F-->>P: 429 TOO_MANY_ATTEMPTS, the right password too
    else
        F->>U: userWithPassword(email, password): one scrypt, constant time
        alt no user, no password yet, or a wrong one
            U-->>F: null, so SignInRefused, counted on both keys
            F-->>P: 401 SIGN_IN_REFUSED
        else the password is theirs
            U-->>S: the user's id
            S->>U: kindOf(user)
            S->>R: deleteEnded(user), create(HMAC of a new token, ends in 30 days at most, a super admin's 8 hours)
            S-->>C: { token, maxAgeMs }
            C-->>P: 204, Set-Cookie: tillerly_sign_in=token, Path=/, HttpOnly, SameSite=Strict
        end
    end
```

Every request of the dashboard then carries the cookie, and the member guard asks who it is:

```mermaid
sequenceDiagram
    autonumber
    actor P as Person (browser)
    participant G as MemberGuard
    participant I as PasswordIdentity
    participant S as SignInsService
    participant R as SignInRepository
    participant M as MembersService
    P->>G: GET /api/me, Cookie: tillerly_sign_in=token
    G->>I: currentUser({ authorization, cookie })
    I->>S: userOf(cookie)
    S->>R: findLive(HMAC of the token, now)
    alt no cookie, a token no sign-in has, or one ended (7 days unused or 30 days on; a super admin's 30 minutes or 8 hours)
        S-->>P: 401 NOT_SIGNED_IN, and the dashboard opens /sign-in
    else live
        opt its last use over a minute old (SignInUseUtils.dueOf)
            S->>R: touch(id, now): last_used_at
        end
        S-->>G: { userId }
        G->>M: currentOfUser(userId): the member and their teams, one statement
        G-->>P: the route, admitted at its level — GET /api/me reads who is asking in one more (meOf)
    end
```

### The desktop sign-in (D175)

Tillerly Desktop's main process says `Tillerly-Client: desktop/<version>` on every request (the module's own contract, [`sign-ins.constants.ts`](../apps/api/src/sign-ins/sign-ins.constants.ts) — `DESKTOP_HEADERS`, `DESKTOP_CLIENT`, `DESKTOP_CLIENT_PREFIX`, `DESKTOP_VERSION_MAX` — and `sign-ins.validators.ts`'s `desktopClientSchema` and `deviceNameSchema`, which Tillerly Desktop imports as `@tillerly/contracts/sign-ins/*`, D200), and `Tillerly-Device-Name: <its machine>` on the five routes that begin a sign-in — `POST /api/sign-in`, `/registrations/verify`, `/password-resets/use`, `/password-links/use` and `/invitations/join`, each named once in its module's constants (`SIGN_IN_PATH`, `REGISTRATION_ROUTES.verify`, `PASSWORD_RESET_ROUTES.use`, `PASSWORD_LINKS_PATH` and `PASSWORD_LINK_ROUTES`, `INVITATIONS_PATH` and `INVITATION_ROUTES`), which its controller is declared with and Tillerly Desktop builds its forwarded routes from. Those read who begins it from the headers (`@SignInClientOf()`, [`sign-in-client.decorator.ts`](../apps/api/src/sign-ins/sign-in-client.decorator.ts): `signInClientHeadersSchema`, a `Tillerly-Client` of another shape or no machine named refused `400 REQUEST_REJECTED`, the client's rule said in words, "desktop/ and its version, such as desktop/1.2.3", never its pattern) and answer as its kind wants ([`SignInAnswerUtils`](../apps/api/src/sign-ins/utils/sign-in-answer.utils.ts)): a browser's `Set-Cookie`; a desktop one's token in `Tillerly-Sign-In-Token` with `Cache-Control: no-store`, **no cookie**, the body as the browser's. The main process strips that header before its window reads the answer and sends `Authorization: Bearer <token>` after; `DELETE /api/sign-in` with the bearer ends it and clears no cookie.

- **Its row**: `sign_ins.kind` (`browser` | `desktop`) and `device_name`, the machine (`sign_ins_device_name_of_desktop`: a desktop one names its machine, a browser's none). A token is looked up among the sign-ins of the kind it is presented as (`findLive(kind, …)`): a browser's token sent as a bearer, or a desktop one's as a cookie, signs nobody in.
- **How long** (`SIGN_IN_LIVES`, a row per kind of sign-in and kind of user): a person's browser 7 days unused and 30 at most; a person's desktop **30 days unused and 90 at most**; a super admin's browser 30 minutes and 8 hours. What ends a person's sign-ins — a password set from a link or a reset, a deactivation, a change of password for the others — ends the desktop ones too.
- **A super admin has none** (the control panel is the browser's): the pair has no row, and `SignInsService.begin` refuses it `403 DESKTOP_SIGN_IN_REFUSED` — on `POST /api/sign-in` only once the password was right, so that the refusal tells nobody whose email is a super admin's; a super admin's password link used from the desktop is refused before it sets the password (`assertMayBegin`).

```mermaid
sequenceDiagram
    autonumber
    participant M as Tillerly Desktop's main process
    participant L as Local access policy
    participant C as A route that begins a sign-in
    participant S as SignInsService
    participant G as MemberGuard / PasswordIdentity
    M->>L: POST /api/sign-in + Tillerly-Client, Tillerly-Device-Name (no Origin)
    L->>L: Tillerly-Client exempts it from the Origin rule; cross-site still refused
    L->>C: admitted
    C->>S: signIn(body, address, { kind: desktop, deviceName })
    alt a super admin
        S-->>M: 403 DESKTOP_SIGN_IN_REFUSED
    else a person
        S->>S: sign_ins row, kind desktop, its machine; 30 days unused, 90 at most
        C-->>M: 204, Tillerly-Sign-In-Token, Cache-Control: no-store, no Set-Cookie
    end
    M->>L: GET /api/me + Authorization: Bearer token
    alt the sign-in's cookie beside the bearer
        L-->>M: 400 ONE_IDENTITY_PER_REQUEST
    else
        L->>G: currentUser({ authorization, cookie })
        G-->>M: the person, or 401 NOT_SIGNED_IN (the main process forgets the token)
    end
```

### Passwords

[`PasswordUtils`](../apps/api/src/users/utils/password.utils.ts), the users' util (D115): Node's scrypt with a random salt of 16 bytes — N = 32768, r = 8, p = 1, a key of 64 bytes, 64 MiB of memory at most (`PASSWORD_HASHING`, [`users.constants.ts`](../apps/api/src/users/users.constants.ts)) —, kept as `scrypt$<N>$<r>$<p>$<salt>$<key>`, base64url (`storedPasswordSchema` reads it back, `StoredPassword`), so that parameters raised later leave the old hashes readable; compared with `timingSafeEqual`. A hash that does not read matches nothing. `userWhosePasswordIs` checks an email with no user, or a user with no password yet, against `NOBODYS_PASSWORD_HASH`, the hash of a password nobody kept: every answer costs one scrypt, and none tells who is a user. A password a person chooses is 12 to 128 characters, kept as typed, spaces included, with no rule of composition (`passwordSchema`, `PASSWORD_MIN_LENGTH`, `PASSWORD_MAX_LENGTH`), and is not their email whatever its case or spaces (`refusalOf`: `400 PASSWORD_IS_EMAIL` "Choose a password that is not your email.", [`users.errors.ts`](../apps/api/src/users/users.errors.ts)). Only `userCredentialsSelect` reads `password_hash`, for a sign-in's check; no view, log or error carries a password or its hash. A hash is made before the unit of work that writes it (`UsersService.hashOf`), so that no transaction waits for scrypt. **Every scrypt waits its turn at one gate** (`PASSWORD_HASHES`, a `ConcurrencyGate` of `UsersModule` as wide as `os.availableParallelism()`, D122): libuv's 4 threads would otherwise run 4 hashes at once on a machine of 1 CPU, and sign-ins arriving together would pass fewer a second. A person sets their password when they join ([below](#joining-with-a-password)); the development seed's person's is `TILLERLY_DEV_PASSWORD`'s; a super admin's, and a forgotten one, from a [password link](#password-links); and a person changes theirs once signed in, giving the current one ([above](#signing-in)).

## Entitlements and the phase 2 (D185)

What a user may use of Tillerly is a row of `user_entitlements` per entitlement — the enum
`Entitlement`, `local` (Tillerly whole on their own machine) and `online` (the hosted service of the
phase 2) —, each saying when it was given and what gave it (`EntitlementGiver`):

| Giver | Gives | Where |
| --- | --- | --- |
| `migration` | `online` | a migration that writes an entitlement; the one migration writes none |
| `registration` | `online` | a registration verified, born in its transaction (`RegistrationsService.verify`, `PeopleService.make`) |
| `invitation` | `online` | an invitation joined — the person born with it (`PeopleService.make`) — or accepted by a user already there (`InvitationsService.accept`), in its unit of work; held already, the row first given stays |
| `development_seed` | `online` | the development seed's person, with their own tenant (`PeopleService.ensureDeveloper`) |
| `first_start` | `local` | the first local sign-in, with the person and their tenant ([below](#the-sign-in-with-no-password-on-a-persons-machine-d185)) |

PostgreSQL holds the pairs (`user_entitlements_local_by_first_start`: `local` is given by the first
local sign-in and by nothing else, which gives nothing else) and one person per installation
(`user_entitlements_one_local_person`, a partial unique index on `entitlement = 'local'`). A
gift is `INSERT … ON CONFLICT (user_id, entitlement) DO NOTHING`, its conflict named: a bare `ON
CONFLICT DO NOTHING` — Prisma's `createMany` with `skipDuplicates` — would skip the partial index's
collision too, and let a second person be made silently. `GET /api/me` answers a user's
entitlements in its one statement (`meSelect`), in the enum's order; the dashboard shows no entry of
the phase 2 without `online`, and never decides it. A super admin made by the platform holds none:
the platform's routes are no route of the phase 2's.

**The guard** (`entitlements/online.guard.ts`), registered by
`TenancyModule` right after the member guard, whose user, member and entitlements it reads — the
entitlements read with the member, in the member's one statement (`currentMemberSelect`, D122). A
request is of the phase 2 when its route is one (`@Online()`) or when it acts in an organization: a
route of a tenant (not a user's own, `@SignedInAsUser()`) whose member is an organization's — its
routes under its tenant, its settings included. A person's own tenant is never the phase 2's: its
settings stay theirs. `POST /api/me/password` is `@Online()`: the person of a machine has
no password. Of the phase 2, who asks decides (`OnlineAccessUtils`) — a super admin, who holds no
entitlement, never refused:

```mermaid
flowchart TD
    R[a request, past MemberGuard] --> P{"an @Online() route,<br/>or a tenant's route whose member is an organization's?"}
    P -->|no| A[answered]
    P -->|yes| C{who asks}
    C -->|a user signed in| U{holds online?}
    U -->|yes| A
    U -->|no| K{a super admin? — the kind read only now}
    K -->|yes| A
    K -->|no| NO_ENTITLEMENT[403 ONLINE_ENTITLEMENT_REQUIRED]
    C -->|nobody yet: a registration, a reset, a password, an invitation's or a password link's token| L{this API has a local secret?}
    L -->|no, a hosted API| A
    L -->|yes, a person's machine| NOT_HOSTED[403 ONLINE_INSTANCE_REQUIRED]
```

The routes marked `@Online()`: with a user, every `@OrganizationOnly()` controller (the invitations,
the members, their activity, deactivation and password link, the teams, Reassign) and accepting an
invitation; with no user yet, the registrations, the password resets, the sign-in with a password
(`POST /api/sign-in`, not signing out), an invitation's link read or joined, and the password links.
Every module stays mounted. **The instance's fact** — whether this API has
a local secret — is read in one place, `LocalInstanceUtils` (`config/utils/`), from
`AppConfig.localSecret` ([configuration-and-bootstrap](configuration-and-bootstrap.md#a-persons-machine-d184)).

### The sign-in with no password on a person's machine (D185)

`POST /api/sign-ins/local` (`sign-ins/local/`): Tillerly Desktop's main process presents the local
secret it read from the keychain, `{ "secret": "…" }` in its body; the answer is the desktop sign-in
(D175) — `204`, its token in `Tillerly-Sign-In-Token`, `Cache-Control: no-store`, no
cookie. Its first call makes the person, their own tenant and `local`, in one transaction; every
later call signs that person in again.

```mermaid
sequenceDiagram
    participant App as Tillerly Desktop (main process)
    participant G as LocalInstanceGuard
    participant S as LocalSignInsService
    participant PG as PostgreSQL
    App->>G: POST /api/sign-ins/local {secret}, Tillerly-Client, Tillerly-Device-Name
    alt a hosted API: no local secret
        G-->>App: 404 LOCAL_SIGN_IN_NOT_FOUND, before the body or the headers are read
    end
    G->>S: the body, the desktop client (no machine named: 400 REQUEST_REJECTED)
    S->>S: both HMACs compared in constant time, counted against the address
    alt not this machine's
        S-->>App: 401 LOCAL_SECRET_REFUSED
    end
    S->>PG: who holds local?
    alt nobody yet: the first start
        S->>PG: the user — the system user, no password —, local, their own tenant, in one transaction
        S->>PG: what every member is given (ConnectorsService.welcome)
    end
    S->>PG: a desktop sign-in of that person
    S-->>App: 204, Tillerly-Sign-In-Token
```

- **Only on an API with a local secret.** `LocalInstanceGuard` answers `404 LOCAL_SIGN_IN_NOT_FOUND`
  on a hosted one, before the pipes read anything.
- **Only from the main process.** A page's write is refused at the edge — a person's machine admits
  no Origin (`ORIGIN_NOT_ALLOWED`) —, and a `Tillerly-Client` naming no machine is `400
  REQUEST_REJECTED` (`DesktopClientOf`, `desktopClientHeadersSchema`).
- **The secret compared in constant time** (`LocalSecretUtils`, as the platform's token is): both
  HMAC'd with the key of the hashes, then `timingSafeEqual`; a wrong one counts against the address
  (`FAILURE_KINDS.localSecret`), as a wrong password does, and is never repeated.
- **The person is the system's user** (`LocalPersonUtils`): named by
  `os.userInfo().username`, their email `<username>@localhost` — each run of what an email's local
  part cannot hold (an `@`, a space) a `-` there, lowercased —, their subject `local:<username>`, no
  password. Two first calls at once make one person: the second's user collides on the email, or its
  `local` on `user_entitlements_one_local_person`, its unit of work undone (`LOCAL_PERSON_TAKEN`).

## Invitations

D41–D43: [`apps/api/src/invitations/`](../apps/api/src/invitations/), a family of its own; its screens, with the button that copies a link, are the [teams](teams.md) node's.

| Endpoint | Does | Refusals |
| --- | --- | --- |
| `POST /api/invitations` `{ email, organizationRole, teamId?, teamRole? }` | invites: `CreatedInvitationView` (`invitation`, and its `url`) | `400 REQUEST_REJECTED` (a team without its role or a role without its team, an email no browser's email field takes); `404 TEAM_NOT_FOUND` (a team of another organization, or none); `403 NOT_ALLOWED_TO_INVITE`; `409 ALREADY_A_MEMBER`; `409 INVITEE_ROLE_KEPT`; `409 ALREADY_INVITED` — "copy its link, or revoke it first" to an inviter who sees the open invitation of that email, "sent by someone else: an admin of the organization can revoke it, then invite again" to one who does not (a team admin: `InvitationRulesUtils.alreadyInvitedOf`, the open one read on the failure path only) |
| `GET /api/invitations` | the open invitations the member may see, newest first (`InvitationView[]`: email, roles, team, who invited, expiry; never a token) | — |
| `GET /api/invitations/:id/link` | `{ url }`, as many times as asked | `404 INVITATION_NOT_FOUND`; `400 INVITATION_LINK_UNREADABLE` (sealed with another key) |
| `DELETE /api/invitations/:id` | revokes it (`revoked_at`) | `404 INVITATION_NOT_FOUND` |
| `POST /api/invitations/accept` `{ token }` | the signed-in user joins: `{ organizationId, teamId }` | `404 INVITATION_NOT_FOUND`; `403 INVITATION_NOT_YOURS`; `400 INVITATION_NOT_OPEN`; `409 ALREADY_IN_AN_ORGANIZATION` |
| `POST /api/invitations/lookup` `{ token }` (D115, `@BeforeSignIn()`, `200`) | what an open invitation offers, read by its link's token before the person signs in or joins: `InvitationOfferView` (`organizationName`, `organizationRole`, `teamName`, `teamRole`, `email`, and `hasAccount`: whether that email has a user). A `POST`, so that the token is in a body, never in a URL a server logs | `404 INVITATION_NOT_FOUND`; `400 INVITATION_NOT_OPEN` |
| `POST /api/invitations/join` `{ token, name, password }` (D115, `@BeforeSignIn()`, `200`) | a person with no account joins and is signed in: `{ organizationId, teamId }` and the sign-in's `Set-Cookie` ([below](#joining-with-a-password)) | `400 REQUEST_REJECTED` (a name of 1 to 100 characters, trimmed, `userNameSchema`; a password of 12 to 128, `passwordSchema`); `404 INVITATION_NOT_FOUND`; `400 INVITATION_NOT_OPEN`; `400 PASSWORD_IS_EMAIL`; `409 ACCOUNT_EXISTS` "You already have an account with this email: sign in, then join." — nothing written |

**Who invites whom** (`InvitationRulesUtils.inviteRefusal`, a rule table whose roles are `MemberRolesUtils`' — `isOrganizationAdmin`, `isTeamAdmin`, the one statement of who an admin is, which the teams' rules read too —, [`invitation-rules.utils.ts`](../apps/api/src/invitations/utils/invitation-rules.utils.ts)), the first row that does not hold refusing: the team named is the organization's (`TeamsService.isOfOrganization`; else `TEAM_NOT_FOUND`); the inviter is an organization admin, or invites into a team they administer as a `member` of the organization — or as an `admin` a person who is one already, whom the invitation only adds to the team (else `NOT_ALLOWED_TO_INVITE`); the person is not a member already, or the invitation names a team they are not in (`MembersService.inviteeOf`, by the email of their user; else `ALREADY_A_MEMBER`); and a member already is invited with the role they have (else `INVITEE_ROLE_KEPT` "`<email>` is a member already, with the role `<role>`: an invitation into a team keeps it, so invite them as `<role>`."): acceptance keeps a member's role, and an invitation naming another would promise what it does not do. A member invites nobody.

**Who sees an invitation** — lists it, copies its link, revokes it (`canSee`): an organization admin, its inviter, an admin of its team when it makes a `member` of the organization — whoever could have made it. A team admin never handles the link of an invitation that makes an organization admin, even into their team. One the platform made has no inviter (`invitedBy` null in its view, D114): its organization's admins handle it, and the platform its own ([below](#the-platform)). Anyone else, and another organization, finds it not found (D40); the list is filtered by the same rule.

**The token** ([`invitation-token.utils.ts`](../apps/api/src/invitations/utils/invitation-token.utils.ts)): 32 random bytes in base64url; stored as its HMAC-SHA256 with `TILLERLY_TOKEN_KEY` (`token_hash`, which accepting looks it up by, D95) and sealed with the service's key (`token_encrypted`, `CryptoService`, D43), never in a view. The link is `<dashboardUrl>/join#<token>` (`JOIN_PATH`): the token after the `#`, which no server logs; `dashboardUrl` is `TILLERLY_PUBLIC_URL`, else Vite's port in development ([configuration-and-bootstrap](configuration-and-bootstrap.md)). An invitation lasts 7 days (`INVITATION_TTL_MS`).

**The email** is stored trimmed and in lower case (`userEmailSchema`, [`users.validators.ts`](../apps/api/src/users/users.validators.ts)), read as a browser's email field reads one (HTML5: `developer@localhost` passes). A user's is too — the development seed's person's `TILLERLY_DEV_USER_EMAIL` goes through the same schema, in the API's `loadAppConfig` (in development; the Runner does not read it) — and PostgreSQL refuses any other in both tables (the CHECKs `users_email_normalized` and `invitations_email_normalized`, `email = lower(btrim(email))`), so an invitation and a member are compared as they are stored.

**Accepting** (`InvitationsService.accept`): the invitation the token's hash names, whatever its organization (the token is the capability); the email of the signed-in user (`UsersService.emailOf`), compared in lower case, must be the invitation's (`INVITATION_NOT_YOURS`), the invitation open — neither accepted nor revoked, nor expired (`INVITATION_NOT_OPEN`) — and the person a member of no other organization (`ALREADY_IN_AN_ORGANIZATION` "You are a member of another organization already: this invitation cannot be accepted.", D62: one organization per person; the invitation stays open). Two accepts at once of invitations of two organizations are held by PostgreSQL's index `members_one_organization_per_person`, whose collision `MembersService.admit` answers with the same refusal. Then one transaction that the three families write in, each its own table (`Transactions.run`, [persistence](persistence.md), D46): the invitation's `accepted_at` (`InvitationRepository.markAccepted`, its open state in the `where`: of two acceptances, or an acceptance and a revocation, one matches, and the other is `INVITATION_NOT_OPEN` and writes nothing), the user's member of the organization with the invitation's role (`MembersService.admit`), and its team with the team's role (`TeamsService.ensureMember`, from `InvitationMapper.toTeamMemberships`), both upserts — a member already keeps their role. A failure of any of them rolls the acceptance back: an accepted invitation never lacks its membership. Once it commits, the new member is given what the start gives every member (`BootstrapService`, [configuration-and-bootstrap](configuration-and-bootstrap.md)): `ConnectorsService.ensureDefaults` for that owner alone, adding only what is missing — their connectors at once, not at the next start (no folder: the API reads none of a member's, D85). They run after the commit, since neither joins the transaction, each on its own: one that fails is logged (`The defaults of member <id> were not all given (the next start gives them)`) and never answered — the person is a member, and a retry would only be told the invitation is no longer open; the next start gives what it did not. The route takes the **user** signed in, not a member (`@SignedInAsUser()`, `@CurrentUserOf()`): a person of no organization who has an account — they signed in, then opened their link — accepts, and is a member from the next request. The transaction's three writes are the private `admit`, which joining shares. `lookup` and `join` are `@BeforeSignIn()`; the other invitation routes are `@WithoutTeam()`: an admin invites before anyone is in a team.

### Joining with a password

D115: a person invited who has no account becomes a user from the invitation's link, in development as online. The link's page first reads what it offers (`InvitationsService.lookup`: the invitation by its token's hash, open — `InvitationRulesUtils.openRefusal`, the open rule `acceptRules` reads too —, its organization's and team's names, `invitationOfferSelect`, `InvitationMapper.toOffer`), and whether its email has an account (`UsersService.hasAccount`): one with an account signs in, then accepts (above); one without chooses a name and a password and joins ([teams](teams.md#join)).

**Joining** (`InvitationsService.join`): the invitation the token's hash names, open (`INVITATION_NOT_OPEN`), and a password that is not its email (`PASSWORD_IS_EMAIL`), both before anything is written; the password hashed before the unit of work (`UsersService.hashOf`). Then one transaction (`Transactions.run`): the person of the invitation's **email** — the person types none — born with their name and hash, `online` by the invitation and their own tenant (`PeopleService.make`, D199, a part of its own, so that an email taken writes nothing and answers null: `409 ACCOUNT_EXISTS`, the transaction rolled back, the invitation still open), and `admit` — the invitation accepted while open, the member with its role, its team with the team's role. An acceptance by a user already there runs `admit` and gives `online` by the invitation in its own unit of work; a join's was given at the birth. Once it commits, the member's defaults (`welcome`, as for an acceptance), then their first sign-in (`SignInsService.begin`), whose token the controller sets in the cookie (`SignInCookieUtils.setOf`): the answer is `{ organizationId, teamId }`, the person a member and signed in. Two joins of one link at once make one user, one member and one sign-in: the second is refused by the users' unique email or by the invitation no longer open. **Joins of one organization at once conflict** (D122): each reads a missing member and team member, then inserts its own, in indexes whose pages the organization's members share, and PostgreSQL refuses some of them; each runs again after a pause, and 24 people joining at the same instant all pass ([`joins-at-once.spec.ts`](../apps/api/test/capacity/joins-at-once.spec.ts), [persistence](persistence.md)). One that conflicts at every attempt answers `503 BUSY_TRY_AGAIN`, and the Join page shows "The service is busy with other work right now. Try again in a moment.", the person's name and password still in the form.

```mermaid
sequenceDiagram
    autonumber
    actor P as Person invited (browser)
    participant C as InvitationsController
    participant I as InvitationsService
    participant U as UsersService
    participant T as Transactions
    participant S as SignInsService
    P->>C: POST /api/invitations/lookup { token }
    C->>I: lookup: open? its names, hasAccount
    I-->>P: InvitationOfferView (hasAccount false)
    P->>C: POST /api/invitations/join { token, name, password }
    C->>I: join
    I->>I: open (else INVITATION_NOT_OPEN), not the email (else PASSWORD_IS_EMAIL)
    I->>U: hashOf(password): scrypt, outside the transaction
    I->>T: run
    T->>U: create(the invitation's email, name, hash), else null: ACCOUNT_EXISTS, rolled back
    T->>I: admit: accepted while open, member, team
    Note over T: a conflict with another join: run again after a pause; at the last attempt 503 BUSY_TRY_AGAIN
    I->>I: welcome: the member's connectors
    I->>S: begin(user): a sign-in, its token once
    C-->>P: 200 { organizationId, teamId }, Set-Cookie: the sign-in
```

## Password links

D115, D116: no email is sent, so a person whose password is forgotten, or a super admin who has none yet, is given a **password link** by whoever is above them — an organization admin for a member of theirs, a super admin for anyone of an organization still there, the platform's token for a super admin. [`apps/api/src/password-links/`](../apps/api/src/password-links/), a root domain module: `PasswordLinksModule` imports `MembersModule`, `SignInsModule` and `UsersModule`, exports `PasswordLinksService` to `PlatformModule` and `DeactivationModule`. Its page and the Members tab's dialog are the [teams](teams.md#password) node's.

| Route | Who | Does | Refusals |
| --- | --- | --- | --- |
| `POST /api/members/:id/password-link` ([`member-password-link.controller.ts`](../apps/api/src/password-links/member-password-link.controller.ts), under `members`, `@WithoutTeam()`) | an organization admin (`@OrganizationAdmin()`) | a link for a member of theirs: `PasswordLinkView` (`{ url }`), shown once | `404 MEMBER_NOT_FOUND` (another organization's, or none); `400 PASSWORD_LINK_FOR_YOURSELF` "Change your own password from the menu under your name."; `400 PASSWORD_LINK_FOR_DEACTIVATED` "`<name>` is deactivated: invite them again first." |
| `POST /api/password-links/lookup` `{ token }` (`@BeforeSignIn()`, `200`) | anyone with the link | whose an open link is: `PasswordLinkOfferView` (`{ email }`). A `POST`, so that the token is in a body, never in a URL a server logs | `404 PASSWORD_LINK_NOT_OPEN` "This link has expired or was already used. Ask for a new one." — the same for a token no link has, one used or replaced, one past its 24 hours |
| `POST /api/password-links/use` `{ token, password }` (`@BeforeSignIn()`, `204`) | anyone with the link | the password set, every sign-in of the person ended, then a new one for this browser: its `Set-Cookie` | `400 REQUEST_REJECTED` (a password of 12 to 128, `passwordSchema`); `404 PASSWORD_LINK_NOT_OPEN`; `400 PASSWORD_IS_EMAIL`, the link still open |

The super admins' own (`POST /api/platform/super-admins/:id/password-link`) and a super admin's for an admin (`POST /api/platform/organizations/:organizationId/members/:memberId/password-link`) are the platform's routes ([below](#the-platform)), over the same `issueFor`.

- **For whom** ([`password-link-rules.utils.ts`](../apps/api/src/password-links/utils/password-link-rules.utils.ts), two rule tables over a `MemberAccount`, `MembersService.accountOf` — the member read in the tenant, deactivated or not): an organization admin's link is for any member of their organization, an admin too (an admin already takes another's role away, D36), but **themselves** — their own they change giving the current one — and a **deactivated** one, who signs in no more (`MEMBER_LINK_RULES`); a super admin's is for anyone of the organization still there, an admin or a member (`PLATFORM_LINK_RULES`: `PASSWORD_LINK_FOR_DEACTIVATED` only).
- **Kept once, shown once**: the token is 32 random bytes in base64url (`SecretTokenUtils.newSecret`), kept only as its HMAC-SHA256 with `TILLERLY_TOKEN_KEY` in base64url (`password_links.token_hash`, D95, `PASSWORD_LINK_HASH_ENCODING`) — unlike an invitation's, sealed too and copied again (D43): a password link gives the account, so it is shown when it is made and never again. The link is `<dashboardUrl>/password#<token>` (`PASSWORD_PATH`), the token after the `#`, which no server logs. It lasts 24 hours (`PASSWORD_LINK_TTL_MS`, `expires_at`).
- **One per person**, held by PostgreSQL: `password_links.user_id` is unique, and only an open link has a row. Making one is one statement, an upsert on the person's row (`PasswordLinkRepository.replace`): a new link replaces the open one, whose token then matches nothing, and two made at once leave one, the later.
- **Used once** (`PasswordLinksService.use`): the link read by its token's hash while open (`findOpen`, `PasswordLinkMapper.openAt`: `expires_at > at`), the password not its email (`UsersService.passwordRefusalOf`) and hashed before the unit of work; then one transaction: the link **deleted** while open, by its **token's hash** (`use(tokenHash, at)`, a `deleteMany` whose `where` holds the hash and `openAt`: 1 for the one use, 0 when another use, its end or a new link replacing it came first — `PASSWORD_LINK_NOT_OPEN`, the transaction rolled back), the hash set and **every** sign-in of the person ended (`SignInsService.setPasswordEndingAll`, which a password reset's code calls too, [registrations](registrations.md#a-password-reset)). By the hash, not the row's id: a link replaced between the lookup and the use keeps its row and its person, but not its token, so an old token can never use up the link that replaced it. Once it commits, a sign-in of their own for the browser that used it (`SignInsService.begin`), whose token the controller sets in the cookie. Two uses of one link at once set one password.
- **What a deactivation does to it**: deletes the person's open link, in its transaction (`revokeOf`, [below](#deactivation)). Nothing else sweeps the rows: an expired link stays until a new one replaces it.

```mermaid
sequenceDiagram
    autonumber
    actor A as Organization admin
    participant L as PasswordLinksService
    participant M as MembersService
    participant R as PasswordLinkRepository
    actor P as Member (another browser)
    participant T as Transactions
    participant S as SignInsService
    A->>L: POST /api/members/:id/password-link
    L->>M: accountOf(admin's organization, id): else MEMBER_NOT_FOUND
    L->>L: not themselves, not deactivated (MEMBER_LINK_RULES)
    L->>R: replace(user, HMAC of a new token, ends in 24 hours): the open one replaced
    L-->>A: { url: /password#token }, shown once
    A-->>P: the link, by hand (no email is sent)
    P->>L: POST /api/password-links/lookup { token }
    L->>R: findOpen(HMAC, now): else PASSWORD_LINK_NOT_OPEN
    L-->>P: { email }
    P->>L: POST /api/password-links/use { token, password }
    L->>L: open, not the email, scrypt outside the transaction
    L->>T: run
    T->>R: use(HMAC, now): deleted while open, by its token's hash, else PASSWORD_LINK_NOT_OPEN, rolled back
    T->>S: setPasswordEndingAll(user, hash): the hash set, every sign-in ended
    L->>S: begin(user): a sign-in for this browser
    L-->>P: 204, Set-Cookie: the sign-in
```

## The platform

D114, amended by D116: the platform is an API called two ways — with `TILLERLY_PLATFORM_TOKEN` ([configuration-and-bootstrap](configuration-and-bootstrap.md)) from curl or Postman on the server itself (D114), or by a **super admin** signed in, from the [control panel](#the-control-panel) (D116). A super admin is a user with `platform_role` `super_admin`, made by the token alone. [`apps/api/src/platform/`](../apps/api/src/platform/), a root domain that writes and reads no table of its own: each family answers for its rows through its service (`OrganizationsService`, `MembersService`, `TeamsService`, `InvitationsService`, `UsersService`, `PasswordLinksService` for the links, and `BuiltinPromptBlocksService` for the built-in blocks of the Prompt Studio, the custom prompts' rows), and `PlatformMapper` puts them together. Every write is logged (`Logger('PlatformService')`): the organization created, the email invited into which organization with which role and the invitation's id, the invitation revoked, the super admin made, a password link made for a super admin or for a member of an organization, a built-in block created, changed or deleted, by their ids — never a link, which carries its token.

| Route | Does | Refusals |
| --- | --- | --- |
| `POST /api/platform/organizations` `{ name }` | creates an organization with its settings, in one unit of work (`Transactions.run`, D119): its `OrganizationView` (`id`, `name`, `createdAt`). The name trimmed, 1 to 100 characters (`createOrganizationBodySchema`, `organizations.validators.ts`); two organizations may share one | `400 REQUEST_REJECTED` |
| `GET /api/platform/organizations` | every organization, oldest first, with how many admins and members it has (not deactivated), its teams and its open invitations (`PlatformOrganizationSummary[]`): four reads, each family's count of its own rows (`countByOrganizationAndRole`, `countByOrganization`, `countOpenByOrganization`, Prisma's `groupBy`) | — |
| `GET /api/platform/organizations/:organizationId` | its registry (`PlatformOrganizationRegistry`, D35): its people (name, email, role, deactivated), its teams (name, how many members), its open invitations whoever made them (`InvitationView[]`, never a token). Never its work | `404 ORGANIZATION_NOT_FOUND` |
| `POST /api/platform/organizations/:organizationId/invitations` `{ email, organizationRole }` | invites an admin or a member into it, with no team and no inviter: `CreatedInvitationView` (`invitation`, `url`) | `404 ORGANIZATION_NOT_FOUND`; `409 ALREADY_A_MEMBER` (a member is never invited again: there is no team to add them to); `409 ALREADY_INVITED` — "copy its link, or revoke it first" when the open one is the platform's, "sent by someone else: an admin of the organization can revoke it" when an admin made it |
| `GET /api/platform/organizations/:organizationId/invitations/:invitationId/link` | `{ url }` of an open invitation the platform made | `404 INVITATION_NOT_FOUND` — an admin's too, and one of another organization |
| `DELETE /api/platform/organizations/:organizationId/invitations/:invitationId` | revokes an open invitation the platform made (`204`) | `404 INVITATION_NOT_FOUND` — an admin's too |
| `POST /api/platform/organizations/:organizationId/members/:memberId/password-link` | a [password link](#password-links) for one of its people still there, an admin or a member: `PasswordLinkView` (`{ url }`), shown once (`PasswordLinksService.issueBySuperAdmin`) | `404 ORGANIZATION_NOT_FOUND`; `404 MEMBER_NOT_FOUND` (a member of another organization); `400 PASSWORD_LINK_FOR_DEACTIVATED` |
| `POST /api/platform/super-admins` `{ email, name }` ([`super-admins.controller.ts`](../apps/api/src/platform/super-admins.controller.ts); `createSuperAdminBodySchema`: `userEmailSchema`, `userNameSchema`) — **the token only** | a super admin: a user of their own with `platform_role` `super_admin`, no subject and no password yet, and the link they choose their password with: `CreatedSuperAdminView` (`superAdmin`: `id`, `name`, `email`; `url`) | `400 REQUEST_REJECTED`; `409 SUPER_ADMIN_EMAIL_TAKEN` "A person with this email has an account already: a super admin has an email of their own." (a super admin is never a member, so never someone's existing user) |
| `POST /api/platform/super-admins/:id/password-link` — **the token only** | another link for a super admin, replacing their open one: a forgotten password (`PasswordLinkView`) | `404 SUPER_ADMIN_NOT_FOUND` (a user who is none, or no user) |
| `GET`, `POST /api/platform/prompt-blocks`, `PATCH`, `DELETE /api/platform/prompt-blocks/:id` (D169, [`platform-prompt-blocks.controller.ts`](../apps/api/src/platform/platform-prompt-blocks.controller.ts), guarded as `PlatformController`) | the built-in blocks of the Prompt Studio, the same for every organization: listed in their order, created (`{ id, name, description, actors, text, position? }`, its id lowercase and hyphenated, never changed), changed or moved, deleted — with no release, a restart leaving them as they are ([prompts-and-permissions](prompts-and-permissions.md#prompt-blocks)); the control panel's **Prompt blocks** calls them ([teams](teams.md#the-control-panel)) | `400 REQUEST_REJECTED`, `UNKNOWN_PLACEHOLDERS`, `BLOCK_RESTATES_THE_CORE`; `404 BUILTIN_BLOCK_NOT_FOUND`; `409 BUILTIN_BLOCK_ID_TAKEN`, `BUILTIN_BLOCK_NAME_TAKEN` |

**Who reaches it** (D114, amended by D116). The local access policy keeps each caller to its side ([security](security.md#who-can-reach-the-service), [below](#the-control-panel)): **the platform's token answers on the server only** — a bearer on `/api/platform` from anywhere but the API's own port on the loopback with no `X-Forwarded-For` is refused `403 PLATFORM_LOCAL_ONLY`, whatever cookie comes with it, so a leaked token alone opens nothing from outside: online, the token is used on the VM over SSH —; and on the server a call **needs** a bearer (`401 PLATFORM_TOKEN_REQUIRED`), with no `Origin`. From outside — the dashboard, through Vite or the proxy — a call carries no bearer: it is a dashboard's call, with its `Origin` on a write, and a super admin's sign-in. Both controllers are `@SignedInByToken()`, so the member guard leaves them alone. `PlatformController` is `@UseGuards(PlatformAccessGuard)` ([below](#the-control-panel)), which hands a call with a bearer to `PlatformTokenGuard` and one without to `SuperAdminSignInGuard`; `SuperAdminsController` is `@UseGuards(PlatformTokenGuard)` alone — a super admin is made from the server, never from the panel. `PlatformTokenGuard` reads the bearer (`BearerUtils`) and asks `PlatformTokenUtils.refusalOf`, which hashes it and the platform's token with `TILLERLY_TOKEN_KEY` (`SecretTokenUtils.hashOf`, hex) and compares the two hashes with `timingSafeEqual` — always the same length, so the time a refusal takes tells nothing of the token. Another token, or none, is `401 PLATFORM_TOKEN_REQUIRED` "Only a super admin can call /api/platform, with the platform's token." (`PlatformTokenRejected`), counted by `AuthFailuresService` as a kind of its own, `platform-token` ([http-edge](http-edge.md#rate-limits-d97)): past the limit an address is refused `429`, and the right token still passes.

**In development**, a person becomes a super admin as online ([CONTRIBUTING](../CONTRIBUTING.md#start-it)): `POST /api/platform/super-admins` with `TILLERLY_PLATFORM_TOKEN` from the server (curl on `127.0.0.1:4100`), then the password link it answers, opened in a private window — a super admin is never the development seed's person, whose email is taken. No variable and no seed of its own.

**Its invitations** are the invitations' own use cases (`InvitationsService.inviteForPlatform`, `listOpen`, `linkForPlatform`, `revokeForPlatform`, `countOpenByOrganization`; the module exports the service): written by the same path as an admin's (`issue`, the token, its seal, 7 days, the expired one of the email closed first), with `invited_by` null. `InvitationRulesUtils.platformInviteRefusal` refuses a member of the organization; `isPlatforms` (no inviter) is what the platform copies and revokes; `platformAlreadyInvitedOf` says who can revoke the open one. In the organization, the admins handle them: `canSee` admits an organization admin whatever the inviter, and an invitation with none matches no member as its inviter. Accepted or joined, it makes its person a member as any invitation does ([above](#invitations)): the first admin of an organization the platform made has no account yet, and joins with a password ([above](#joining-with-a-password)). Their body is a contract of its own (`platform-invitations.validators.ts`, `.types.ts`), and the token's check a type of its own that carries the server's configuration (`PlatformTokenCheck`, `platform-internal.types.ts`): both the control panel's alone, never published with the dashboard's contracts (D177).

```mermaid
sequenceDiagram
    actor S as Super admin (curl)
    participant E as localAccessPolicy
    participant G as PlatformTokenGuard
    participant P as PlatformService
    participant O as OrganizationsService
    participant I as InvitationsService
    actor A as First admin
    S->>E: POST /api/platform/organizations { name }, Bearer
    E->>G: a bearer, no Origin needed
    G->>G: PlatformTokenUtils.refusalOf: HMACs, timingSafeEqual
    G->>P: createOrganization
    P->>O: create
    O-->>S: OrganizationView
    S->>P: POST …/:organizationId/invitations { email, organizationRole }
    P->>O: found (else ORGANIZATION_NOT_FOUND)
    P->>I: inviteForPlatform (invited_by null)
    I-->>S: { invitation, url: /join#token }
    S-->>A: the link, by hand
    A->>I: POST /api/invitations/join { token, name, password } (or /accept, signed in with an account)
    I-->>A: a member of the organization, with the invitation's role, signed in
```

## The control panel

D116: a super admin signs in as anyone does (`POST /api/sign-in`, [above](#signing-in)) and calls the **same** `/api/platform` routes ([above](#the-platform)) with their sign-in instead of the token. Its pages are the control panel's feature `features/platform/` (`apps/admin`, D178, [admin](admin.md); its pages: [teams](teams.md#the-control-panel)); this section is what the API does for them.

- **The local access policy** ([`local-access.ts`](../apps/api/src/common/local-access.ts), [security](security.md#who-can-reach-the-service)), two rules on `/api/platform` and below, over `isFromServer` (the API's own port on the loopback, no `X-Forwarded-For`): a **bearer** is admitted from the server only (`403 PLATFORM_LOCAL_ONLY` elsewhere, whatever cookie comes with it); **on the server** a bearer is required (`401 PLATFORM_TOKEN_REQUIRED`). A call from outside with no bearer goes on as any dashboard's call: the site rule, the `Origin` rule on a write — which leaves out only a platform call **with** a bearer —, a JSON body. So a stolen token is useless from outside, and a stolen sign-in useless on the server.
- **`PlatformAccessGuard`** ([`platform-access.guard.ts`](../apps/api/src/platform/platform-access.guard.ts)) on `PlatformController`: a table of two checks by the caller (`PlatformCaller`, `token` or `signIn`, [`platform.types.ts`](../apps/api/src/platform/platform.types.ts)), the caller read from the `Authorization` header (`PlatformCallerUtils.callerOf`, [`platform-caller.utils.ts`](../apps/api/src/platform/utils/platform-caller.utils.ts): a bearer is the token, none a sign-in) — the policy having kept each to its side. The token goes to `PlatformTokenGuard` ([above](#the-platform)), the sign-in to **`SuperAdminSignInGuard`** ([`super-admin-sign-in.guard.ts`](../apps/api/src/platform/super-admin-sign-in.guard.ts)): the identity port reads who the cookie is signed in as (`Identity.currentUser`; `401 NOT_SIGNED_IN` without one), and `UsersService.superAdminOf` whether they are a super admin, else `403 NOT_A_SUPER_ADMIN` "Only a super admin opens the control panel." (`NotASuperAdmin`). The super admins' routes stay the token's (`SuperAdminsController`, `PlatformTokenGuard` alone).
- **A shorter sign-in**: 30 minutes unused, 8 hours at most, read from `users.platform_role` when it is checked ([above](#signing-in)): the panel opens every organization from the internet with a password only — no second factor yet (D115: OIDC and a second factor come later, behind the same port).
- **A stricter count**: a super admin's email held to 5 wrong passwords in 30 minutes, the address and every other email to D97's ([above](#signing-in)).
- **Never a member**: the two triggers of [the tables](#the-tables), `members_no_super_admin` and `users_super_admin_no_membership`, and `SUPER_ADMIN_NOT_A_MEMBER` answered by `admit`; who works in an organization has a second user, with another email. A super admin signed in is a person of no organization to the member guard: they reach the `user` routes only — `GET /api/me`, `DELETE /api/sign-in`, `POST /api/me/password` — and `NOT_A_MEMBER` on every other route of the dashboard.
- **Who is asking** says it: `MeView.superAdmin` ([below](#who-is-asking-for-the-dashboard)), from which the dashboard opens the panel.

```mermaid
sequenceDiagram
    autonumber
    actor S as Super admin (browser)
    participant E as localAccessPolicy
    participant G as PlatformAccessGuard
    participant SG as SuperAdminSignInGuard
    participant I as PasswordIdentity
    participant U as UsersService
    participant P as PlatformService
    S->>E: GET /api/platform/organizations, Cookie: the sign-in, no bearer (through the proxy)
    E->>E: from outside: no bearer, so a dashboard's call (site rule; Origin on a write)
    E->>G: on
    G->>G: PlatformCallerUtils.callerOf: no bearer, signIn
    G->>SG: canActivate
    SG->>I: currentUser(cookie): live? (30 minutes unused, 8 hours at most)
    alt none, or ended
        I-->>S: 401 NOT_SIGNED_IN
    else a user
        SG->>U: superAdminOf(user)
        alt no super admin
            U-->>S: 403 NOT_A_SUPER_ADMIN
        else
            SG-->>G: admitted
            G->>P: PlatformController.list, listOrganizations
            P-->>S: the organizations, with their counts
        end
    end
```

## The member guard

[`MemberGuard`](../apps/api/src/members/member.guard.ts), a file of `members/` registered as `APP_GUARD` by the global `TenancyModule` (it asks the identity port, which `TenancyModule` builds over `MembersModule`: registered by `MembersModule`, the two modules would import each other), runs before every route: it asks `Identity.currentUser` with the request's `Authorization` and `Cookie` headers — the sign-in of its cookie ([above](#signing-in)) —, then `MembersService.currentOfUser` which member they are (their first organization's, a person belongs to one in practice, D27), and keeps both on the request (`MemberHolder.user`, `.member`), where `@CurrentUserOf()` ([`current-user.decorator.ts`](../apps/api/src/members/current-user.decorator.ts)) and `@CurrentMemberOf()` ([`current-member.decorator.ts`](../apps/api/src/members/current-member.decorator.ts)) hand them to a controller. It runs after the local access policy ([security](security.md#who-can-reach-the-service)), which still refuses anything but the dashboard, the agents, the Runner and the platform's token from the server.

**Each route is admitted at its level** (D51, [`MemberAccessUtils`](../apps/api/src/members/utils/member-access.utils.ts), a rule table over the `AccessLevel` of the route, read from its metadata):

| Level | Marked | Admits | Routes |
| --- | --- | --- | --- |
| `team` | nothing: the default | a member in a team; else `403 NOT_IN_A_TEAM` "You are in no team yet: ask an admin of your organization to add you to one." | every route of the work |
| `member` | `@WithoutTeam()` | a member of an organization, in a team or not | `/api/teams`, `/api/members`, `/api/invitations` but accepting, and `/api/actors`: an admin brings people in and sets the organization's resolvers before anyone is in a team (D51) |
| `user` | `@SignedInAsUser()` | anyone signed in, a super admin too; a route outside a tenant reads no member, so one at another level would be refused `403 NOT_A_MEMBER` "You are not a member of an organization yet: open the link of your invitation." | `GET /api/me`, `POST /api/invitations/accept`, `DELETE /api/sign-in`, `POST /api/me/password` |

**The tenant in the URL.** Every controller of
the work and of an organization's people is a `@TenantController(path)`
([`tenant-controller.decorator.ts`](../apps/api/src/tenants/tenant-controller.decorator.ts)): its
routes at `/api/tenants/:tenantId/<path>`, and nowhere else (D174) — a route of the work asked without
its tenant matches no route, `404`. These documents write a route of the work by its path under the
tenant with `/api/tenants/:tenantId` left out: `GET /api/runs` is `GET /api/tenants/:tenantId/runs`.
The guard reads `tenantId` (`tenantRouteParamsSchema`): the member is the user's in that tenant
(`MembersService.accessOf`, `findInTenant`), and none is `404 TENANT_NOT_FOUND`, as for a tenant that
does not exist. A route with no tenant in its path is outside a tenant and reads no member: a user's own
(`/api/me`, `/api/me/password`), an invitation's link
([`InvitationLinksController`](../apps/api/src/invitations/invitation-links.controller.ts):
lookup, join, accept), the Runner's, the agents', the platform's and the sign-in's, each
`@SignedInAsUser()`, `@SignedInByToken()` or `@BeforeSignIn()`, so a level that needs a member is
refused there by construction (`NOT_A_MEMBER`); `OnlineGuard` reads the entitlements itself when no
member was read (`heldBy`). The contract names the person's routes once, `ROUTES_OF_THE_PERSON`
([`tenants.constants.ts`](../apps/api/src/tenants/tenants.constants.ts)); the platform's, never
published, are added in `ROUTES_OUTSIDE_A_TENANT`
([`tenants-internal.constants.ts`](../apps/api/src/tenants/tenants-internal.constants.ts)) — the
isolation suite's inventory reads it ([`doors.ts`](../apps/api/test/isolation/doors.ts)), so a route
listed as the person's that is served under a tenant, or one under a tenant missing from the doors,
fails it, and the dashboard reads it to send every other request under the tenant it shows
([api-boundary](api-boundary.md#the-client)). **The dashboard works in a tenant**: its pages are under
`/t/:tenantId`, the person's tenant shown, every request of the work under `/api/tenants/:tenantId`
([app-shell](app-shell.md#the-tenant-in-the-url)). A link the API writes into a tenant's page names it
(`DASHBOARD_TENANT_PREFIX`: a notification's, [desktop](desktop.md)). **What a tenant's kind admits is one
table**, the rows of `MemberAccessUtils` and `MemberRolesUtils.managesTenant`:

| | a personal tenant (its owner) | an organization |
| --- | --- | --- |
| the work (`team`) | admitted, no team asked — D51 is an organization's | a member in a team, else `NOT_IN_A_TEAM` |
| an organization's people (`@OrganizationOnly()`: teams, members, invitations, deactivation, the members' activity, a member's password link, Reassign) | `403 NOT_AN_ORGANIZATION`, "Only an organization has teams, members and invitations: there are none in Personal." — the glossary's words, the tenant never on screen; the dashboard's errors bundle says the same for its code, met only by a link or a page left open | admitted at the route's level, above |
| `@OrganizationAdmin()` (an actor's configuration, the settings) | admitted: the owner manages their tenant | an organization admin |

```mermaid
flowchart TD
    R["a request of the dashboard"] --> T{"tenantId in the URL?"}
    T -- yes --> IN_TENANT["the user's member in that tenant"]
    T -- no --> OUTSIDE["outside a tenant: no member read (D174)"]
    IN_TENANT --> MEMBER_THERE{"a member there?"}
    MEMBER_THERE -- no --> F["404 TENANT_NOT_FOUND"]
    MEMBER_THERE -- yes --> K
    OUTSIDE --> MEMBER_NEEDED{"does the route's level need a member?"}
    MEMBER_NEEDED -- yes --> NM["403 NOT_A_MEMBER"]
    MEMBER_NEEDED -- no --> USER_OK["admitted as the user: @CurrentUserOf()"]
    K{"an organization's people, in a personal tenant?"}
    K -- yes --> NO["403 NOT_AN_ORGANIZATION"]
    K -- no --> TM{"the work, in an organization, in no team?"}
    TM -- yes --> NT["403 NOT_IN_A_TEAM"]
    TM -- no --> OK["admitted: @CurrentMemberOf() is that member"]
```


A member of an organization in no team runs nothing either: the run planner holds a run whose member is in no team (`OWNER_IN_NO_TEAM`, [runs](runs.md)), so a schedule that fires for someone taken out of every team waits. A person's own tenant has no team, and the rule passes there (`TeamMemberships.teamRuleHolds`: one count of the tenant, its own or an organization holding a team the member is in).

**An organization admin's routes** (D41): a route only an organization admin calls is marked `@OrganizationAdmin()` ([`organization-admin.decorator.ts`](../apps/api/src/members/organization-admin.decorator.ts)), which puts [`OrganizationAdminGuard`](../apps/api/src/members/organization-admin.guard.ts) on it: it runs after the member guard, reads the member it kept, and refuses anyone else `403 NOT_AN_ORGANIZATION_ADMIN` "Only an admin of the organization changes this." (`MemberRolesUtils.adminRefusal`, [`member-roles.utils.ts`](../apps/api/src/members/utils/member-roles.utils.ts)) before the body is read. The module of such a controller imports `MembersModule`, which provides the guard and `MemberRolesUtils`. Seven routes have it: `PATCH /api/actors/:id/configuration`, the organization's resolvers ([actors](actors.md)), and `POST /api/teams`, `PATCH /api/teams/:id`, `PATCH /api/members/:id/role`, `GET /api/members/:id/deactivation`, `POST /api/members/:id/deactivate` ([below](#teams-and-members)), `POST /api/members/:id/password-link` ([above](#password-links)); the dashboard reads who may change it from `GET /api/me`. A rule that depends on the row — a team admin inviting into *their* team — stays a rule table of its use case (the invitations).

The controllers whose caller proves itself with a token of its own carry `@SignedInByToken()` and the guard leaves them alone: `RunnerController` and `RunnerPairingController` (a Runner's token, checked by `RunnerTokenGuard`, or the secret of the pairing it asked for, [runner](runner.md)), `McpController` (the run token, [workflow-mcp](workflow-mcp.md)), `PlatformController` (the platform's token, or a super admin's sign-in its own guard reads, [above](#the-control-panel)) and `SuperAdminsController` (the platform's token, [above](#the-platform)). Five routes a person reaches **before** they are signed in carry `@BeforeSignIn()` (D115), the same metadata and the tight throttler: `POST /api/sign-in` (a password), `POST /api/invitations/lookup` and `/join` (an invitation's token), and `POST /api/password-links/lookup` and `/use` (a password link's token).

## Who is asking, for the dashboard

`GET /api/me` (D52, [`me.controller.ts`](../apps/api/src/members/me.controller.ts), `@SignedInAsUser()`) answers `MeView` ([`members.validators.ts`](../apps/api/src/members/members.validators.ts), a schema, D177): `entitlements` (D185), what the user holds, in the enum's order, read in the same statement — the dashboard shows no entry of the phase 2 without `online`; `tenants`, every tenant the user is a member of still there, their own first (`TENANTS_ORDER`) — `{ id, memberId, kind, name, role }`, `memberId` their member in it, whose work there is theirs (D69), `name` and `role` null for their own (the dashboard says "Personal"), none for a super admin —; the user (`id`, `name`, `email`), `superAdmin` — whether they are one (its platform role, D116), whom the dashboard opens on [the control panel](#the-control-panel) — and their member — `id`, the organization (`MeOrganizationView`: `id`, `name`, `role`) and the teams (`id`, `name`, `role`, by name) — or `null` for a person of no organization yet, and always for a super admin. All of it is one statement (`MembersService.me` → `MemberRepository.meOf`, D122): with the guard's two, `GET /api/me` sends 3 statements, which the statement budget spec holds ([testing](testing.md)). The dashboard reads the roles from it and hides what a role cannot do; the API still refuses it. It tells the dashboard which work is the viewer's ([above](#whose-work-it-is)). Signed in as nobody — no cookie, or a sign-in that ended — it is refused `401 NOT_SIGNED_IN`, as every route of the dashboard is, and the dashboard opens the sign-in page, then comes back ([teams](teams.md#sign-in)); its name and its menu (**Change password**, `POST /api/me/password`; **Sign out**, `DELETE /api/sign-in`) are in the person's menu, at the head of the sidebar ([app-shell](app-shell.md#the-sidebar-and-the-header)).

## Teams and members

The organization's people (D50). Every route is `@WithoutTeam()`, its ids parsed at the edge (`teamIdParamSchema`, `memberIdParamSchema`: an id of 1 to 128 characters, `idParamSchema`), and every team and member of another organization is not found (D40). Which route admits whom is pinned by [`route-access.spec.ts`](../apps/api/test/members/route-access.spec.ts), which reads each handler's decorators as the guards do.

| Route | Who | Answers | Refusals |
| --- | --- | --- | --- |
| `GET /api/teams` | any member | `TeamView[]`: each team (`id`, `name`) with its members (`memberId`, `name`, `email`, `role`), by name | — |
| `POST /api/teams` (`{ name }`, 1 to 80 characters, trimmed) | an organization admin (`@OrganizationAdmin()`) | the new `TeamView` | `409 TEAM_NAME_TAKEN` (the unique name per organization) |
| `PATCH /api/teams/:id` (`{ name }`) | an organization admin | the renamed `TeamView` | `TEAM_NAME_TAKEN`, `404 TEAM_NOT_FOUND` |
| `PUT /api/teams/:id/members/:memberId` (`{ role }`) | an organization admin, or that team's admin | the team: the member put in it with the role, or given the role | `TEAM_NOT_FOUND`, `403 NOT_A_TEAM_ADMIN`, `404 MEMBER_NOT_FOUND`, in that order (`TeamRulesUtils.manageRefusal`) |
| `DELETE /api/teams/:id/members/:memberId` | the same | the team without them | the same, and `404 TEAM_MEMBER_NOT_FOUND` |
| `GET /api/members` | any member | `MemberView[]`: each member of the organization (`id`, `name`, `email`, `role`, `deactivated`, their teams), by name, the deactivated last | — |
| `GET /api/members/activity` (D147) | any member, of a team or not | `MemberActivityView[]`: what each member of the organization is doing, in the members' order — their Runner (`name`, `online`, `lastSeenAt`; null when none is paired), their projects enabled, their active Builder tickets, what their sessions finished in the last 7 days cost ([below](#what-the-members-are-doing)) | — |
| `PATCH /api/members/:id/role` (`{ role }`) | an organization admin | the `MemberView` | `404 MEMBER_NOT_FOUND` (a member deactivated too); `409 LAST_ORGANIZATION_ADMIN` when it would leave the organization with no admin: PostgreSQL's trigger refuses it (D38), and `PrismaErrorsUtils.isTriggerRefusal` reads its message |
| `GET /api/members/:id/deactivation` | an organization admin | `DeactivationView`: the member, their live work and whether it `blocked` the deactivation ([below](#deactivation)) | `404 MEMBER_NOT_FOUND`; `400 DEACTIVATE_YOURSELF`; `409 MEMBER_ALREADY_DEACTIVATED` |
| `POST /api/members/:id/deactivate` | an organization admin | `204` | the same, then `409 MEMBER_HAS_LIVE_WORK` (read again in its transaction) and `409 LAST_ORGANIZATION_ADMIN` |
| `POST /api/members/:id/password-link` (the password links' module) | an organization admin | `PasswordLinkView`, shown once ([above](#password-links)) | `404 MEMBER_NOT_FOUND`; `400 PASSWORD_LINK_FOR_YOURSELF`; `400 PASSWORD_LINK_FOR_DEACTIVATED` |

A team is not deleted. A member is not removed from the organization: they are deactivated ([below](#deactivation)).

## What the members are doing

D147, for Settings › Teams ([teams](teams.md#settings--teams)): [`apps/api/src/member-activity/`](../apps/api/src/member-activity/) composes the modules that own each fact, as Deactivation does, since Members is imported by most of them — a port in Members would be a cycle of modules (Runners imports Members). `MemberActivityService.list` reads, at once and for the whole organization, one statement per fact whatever its size (D122, counted by the statement budget spec):
- the members (`MembersService.list`): one view per member, a deactivated one included, in their order;
- their Runners not revoked (`RunnersService.ofMembers` over `RunnerRepository.pairedOf`), each said connected by the presence of this process (`RunnerPresenceService.isConnected`), its machine's name and when it was last seen — `MemberRunnerView` (`RunnerMapper.toMemberView`), never its token's hash;
- the projects each has enabled among those the dashboard shows (`ProjectQueriesService.countEnabledOfMembers`, a `groupBy`);
- the active Builder tickets each owns (`BuilderService.countActiveOfMembers`, a `groupBy`);
- what each one's sessions cost that finished in the last 7 days (`RunQueriesService.costSinceOfMembers`, the window `COST_WEEK_MS` of Settings › Harness's cost).

Each read answers a `MemberFigure` (`memberId`, `value`, [`tenancy.interface.ts`](../apps/api/src/tenancy/tenancy.interface.ts)) per member it found; `MemberActivityMapper.toViews` puts them back on the members, 0 where none was found. Every read takes the organization from who asks: another organization's members are never among them (tried by the people's isolation spec).

## Deactivation

D74: a member is **deactivated**, never deleted — `members.removed_at` ([persistence](persistence.md)) — by an organization admin, never by themselves, from the Members tab ([teams](teams.md)). [`apps/api/src/deactivation/`](../apps/api/src/deactivation/) is its module: like Reassign, it composes the modules whose rows the member leaves, beside them, since `MembersModule` is imported by most of them.

- **What keeps them** (`DeactivationService.liveWorkOf`): their live work — their active Builder tickets (`BuilderService.activeOf`), the plans of Plans being implemented among them (a planned ticket's plan, D80: `implementation_requested_at` is never cleared, so "being implemented" is a plan with an active Builder ticket of theirs, `DeactivationMapper.toLiveWork`), their sessions queued or running (`RunQueriesService.activeOf`), their resolvers' tickets not closed (`TicketQueriesService.countOpen`), their open items (`HumanActionsService.countOpen`). Any of it refuses `MEMBER_HAS_LIVE_WORK` "`<name>` still has work in progress: reassign or finish it first." (`DeactivationRulesUtils.liveWorkRefusalOf`, over `LIVE_WORK_EMPTY`, one row per kind of `LiveWorkView`: a kind added to the view does not compile until it is said there). A plan at rest stays theirs, as their history, and an admin can still reassign it. The dialog reads the same (`GET …/deactivation`), with `blocked` from the same rule.
- **Who may** (`DeactivationRulesUtils.refusalOf`, a rule table): not the admin themselves (`DEACTIVATE_YOURSELF` "You cannot deactivate yourself: another admin of the organization does it."), not a member deactivated already (`MEMBER_ALREADY_DEACTIVATED`); another organization's is not found.
- **What it does**, in one transaction (`Transactions.run`, every read and write through `transactions.client()`, the live work read again first): `removed_at` (`MembersService.deactivate`, held in its `where` — a member deactivated meanwhile writes nothing — and refused by PostgreSQL when it would leave no admin, `LAST_ORGANIZATION_ADMIN`); their person's Runner **not** revoked (D175: the Runner is the person's, serving their other tenant too — the deactivated membership's work just stops reaching it: no job, no notification, no project path of it in the Runner's configuration, [runner](runner.md#a-persons-runner-d175-d179)); their triage schedules off (`TriageScheduleQueriesService.turnOffTriagesOf`, [triage](triage.md#the-triage-schedules-the-api)); out of every team (`TeamsService.removeFromAll`, their rows closed at the deactivation's moment and kept, D151); their credentials deleted (`CredentialsService.deleteAllOf`, [connectors](connectors.md)); every sign-in of theirs ended (`SignInsService.endAllOf`, [above](#signing-in)) and their open password link deleted (`PasswordLinksService.revokeOf`, [above](#password-links)), by their user, read first (`MembersService.accountOf`) — signed out everywhere at once, not at their next request. Their projects, connectors, settings and history stay, with their name.
- **What a deactivated member is**: no one's member (`PrismaMemberRepository`'s `PRESENT`), given no password link (`PASSWORD_LINK_FOR_DEACTIVATED`): not signed in as (`findCurrentOfUser` and `findMeOfUser` skip them: the member guard sees a person of no organization, `NOT_A_MEMBER`, and `GET /api/me` answers `member: null`); given no role (`setRole`), no team (`isOfOrganization`, read by `TeamsService.setMember` and `removeMember`: `MEMBER_NOT_FOUND`), no defaults at start (`owners`); never an assignee of a Reassign, being in no team ([reassign](reassign.md)). Their name stays wherever their work is shown (`ownersOf`, `named`), and the Members tab lists them last, `deactivated`.
- **Coming back**: an invitation of their email is a new person's (`inviteeOf` skips them), and its acceptance makes the same row a member again with the invitation's role (`admit`: `removed_at` cleared, then the upsert), in its team: their history is theirs again. No **Reactivate**. PostgreSQL's trigger and partial index count the members still there: an organization keeps an admin among them, and a person is in one organization among them — one deactivated in one may join another, and is refused coming back to the first while there.

## The tenant's settings

D119: what holds for everyone in a tenant, one row of `tenant_settings` per tenant, written by [`apps/api/src/tenant-settings/`](../apps/api/src/tenant-settings/) alone — for now its **log retention**, how many days after a run finishes its log is kept, which the runs' loop reads to delete the expired logs ([runs](runs.md#the-run-log), [background-work](background-work.md#run-log-retention)). The page is Settings › Organization ([teams](teams.md#settings--organization)); in a person's own tenant it reads Personal settings.

**In a tenant**: the tenant's settings are at `/api/tenants/:tenantId/settings`, and the member's own — their repositories folder and where their projects come from (D45, D66, [workspace](workspace.md#where-a-members-projects-come-from)) — at `/api/tenants/:tenantId/workspace`, each a `@TenantController` of its name ([`tenant-controller.decorator.ts`](../apps/api/src/tenants/tenant-controller.decorator.ts)). In a person's own tenant its owner changes its log retention (`@OrganizationAdmin()` admits them, the table of [the member guard](#the-member-guard)), and their own workspace's source of projects is their member's there, apart from their organization's member's; the repositories folder is the person's (D179) — written in either tenant, read in both ([`tenants.spec.ts`](../e2e/tests/tenants.spec.ts)).

| Route | Who | Answers | Refusals |
| --- | --- | --- | --- |
| `GET /api/tenants/:tenantId/settings` | any member in a team; a personal tenant's owner | `TenantSettingsView` (`logRetentionDays`) | `404 TENANT_SETTINGS_NOT_FOUND` (a tenant made without them, outside the writers that make them with it) |
| `PATCH /api/tenants/:tenantId/settings` `{ logRetentionDays }` | an organization admin (`@OrganizationAdmin()`); a personal tenant's owner | the settings, changed | `400 REQUEST_REJECTED` (not a whole number from 1 to 365: `updateTenantSettingsBodySchema`, over `MIN_LOG_RETENTION_DAYS` and `MAX_LOG_RETENTION_DAYS`); `403 NOT_AN_ORGANIZATION_ADMIN`; `404 TENANT_SETTINGS_NOT_FOUND` |

**Always a row**: a person's own tenant is made with its row (`TenantsService.makePersonal`); the platform makes an organization and its row in one unit of work (`PlatformService.createOrganization`: `OrganizationsService.create` then `TenantSettingsService.ensureFor`, both through `transactions.client()`), so a failure of either leaves neither; the development seed makes its organization's after it (`ensureFor`, an upsert that leaves a row there as it is, so a start that stopped between the two is completed by the next). The default, 30 days, is the column's (`@default(30)`); `LOG_RETENTION_CHOICES` (1, 7, 14, 30, 60, 90, 180, 365) are what the page offers, the API taking any number within the bounds. A super admin neither sees nor changes them (D35).

## Gotchas

- **`ON CONFLICT DO NOTHING` with no target skips every unique index, partial ones included.** Prisma's `createMany({ skipDuplicates: true })` writes it so: a second user given `local` would be skipped without a word, and two people made by two first local sign-ins. A gift names its conflict, `ON CONFLICT (user_id, entitlement)` (`PrismaUserEntitlementRepository.give`), so that `user_entitlements_one_local_person` still refuses. The lint refuses `skipDuplicates` (`NO_SKIP_DUPLICATES`, `eslint.config.mjs`, D165).
- **The guard of the phase 2 runs after the member guard, in the order Nest meets them**: both are `APP_GUARD`s of `TenancyModule`, `MemberGuard` first; registered elsewhere, `OnlineGuard` would find no user on the request, and read every route as one with no user yet.
- **Who is asking is never the phase 2's.** `GET /api/me` and the password change are `@SignedInAsUser()`, which act in no tenant: a member of an organization without `online` still learns their entitlements, where every route of their organization refuses them.
- **A test user is online.** `createPerson` (`test/integration/tenant-rows.ts`) gives `online`, as a registration does; a test that makes a user otherwise, in an organization, gives it too, or the organization's routes refuse them `ONLINE_ENTITLEMENT_REQUIRED`.
- **A user written alone is refused at commit**: `users_have_a_personal_tenant` is deferred, so the `INSERT` passes and the transaction fails at its end, `P0001 USER_WITHOUT_PERSONAL_TENANT`. A person is born in one place, `PeopleService` (D199); a test makes a person with `createPerson` ([`tenant-rows.ts`](../apps/api/test/integration/tenant-rows.ts)), never `prisma.user.create` alone. A super admin is the exception: no tenant, and none may be made.
- **A person a test makes is written by hand.** `createPerson` writes, with Prisma, the rows `PeopleService.make` writes — the user, `online`, their own tenant, its member and its settings —: `people.spec.ts` compares the two table by table, so a row added to a person's birth fails there until the helper writes it too.
- **An organization goes with its tenant.** Deleting an `organizations` row alone leaves its tenant and its work; the tenant deleted takes the organization, its members and its rows (`deleteOrganization` in the tests).
- **Every member read by a user, outside a tenant in the URL, names the organization**: a user has two members, so a read by `user_id` that is not by a tenant takes `IN_AN_ORGANIZATION` (`findCurrentOfUser`, `meSelect`, the platform's counts) — or reads both on purpose (`owners`, every member at start, a person's own included).
- **A row takes its owner's two ids, never the owner spread.** TypeScript lets a `CurrentMember` (with `userId`, `organizationRole` and `teams`) pass where an `OwnerRef` is asked, and a route hands on the member signed in as it is. Spread into a row's data, the extra fields reach Prisma, which refuses the write (`Unknown argument userId`): Start with a plan would fail that way at its planner turn, after the plan is written. `RunLifecycleMapper.toCreateData`, `PrismaConnectorRepository.create` and `ensureDefault`, and `PrismaCredentialRepository.saveForConnector` and `saveForHarness` write `tenantId` and `memberId` by name; `OwnerUtils.columnsOf` does for the `owner_id` tables.
- **An expired invitation still holds its email.** The unique open invitation per organization and email (`invitations_one_open_per_email`) counts neither expiry nor anything but acceptance and revocation, and a revocation only matches an open one: an expired invitation would hold the email for ever. Inviting it again closes the expired ones as revoked first, in the transaction of the new one (`PrismaInvitationRepository.create`).
- **Prisma reports a trigger's refusal with no code of its own.** A PL/pgSQL `RAISE EXCEPTION` comes back as `P2039`, SQLSTATE `P0001`; the trigger's text is not in the error's message but in its metadata (`meta.driverAdapterError.cause.message`), which `PrismaErrorsUtils.isTriggerRefusal` reads with a schema ([`prisma.validators.ts`](../apps/api/src/prisma/prisma.validators.ts)). A Prisma that moved it would fail closed: the write is still refused, answered as a 500.
- **`PasswordIdentity` is bound in every environment**, production too. Online the seed writes nothing, so nobody can sign in until the platform made an organization and its first admin joined from the invitation's link ([the platform](#the-platform)).
- **`TILLERLY_DEV_PASSWORD` is required in development.** `npm run dev` stops at start without it, or with fewer than 12 characters or more than 128, naming the variable and never its value ([configuration-and-bootstrap](configuration-and-bootstrap.md)); it is the development seed's person's password from the next start, whatever it was before.
- **A second person in development is a second browser.** The cookie is per browser: sign in as another person — one who joined from an invitation's link — in a private window, or sign out first. Another `TILLERLY_DEV_USER_EMAIL` signs nobody in.
- **A restart forgets the wrong passwords counted.** `AuthFailuresService` keeps its windows in memory (D97): a restart of the API gives every address and every email ten more tries, a super admin's email five.
- **A password link is shown once.** Only its HMAC is kept: closed without being copied, it is lost, and the way out is a new one, which replaces it. An invitation's link, by contrast, is copied again (D43).
- **A password link used signs its person out everywhere else.** All of their sign-ins end before the new one begins, in the browser that used it — a browser they left signed in somewhere included. Making the link ends nothing: until it is used, the person's sign-ins and their old password still work.
- **A super admin is a second user.** An email that has an account cannot be made one (`SUPER_ADMIN_EMAIL_TAKEN`), and a super admin cannot accept an invitation (`SUPER_ADMIN_NOT_A_MEMBER`, from PostgreSQL): in development, make the super admin with another email than `TILLERLY_DEV_USER_EMAIL`'s, and sign in as them in a private window — beside the development seed's person's sign-in, a cookie per browser.
- **A super admin's sign-in ends after 30 minutes unused**, at most 8 hours after it began: the control panel then opens the sign-in page, as any `NOT_SIGNED_IN` does. Their wrong passwords are held to 5 in 30 minutes on their email, whatever the address.
- **The token from outside is refused even signed in.** A call to `/api/platform` through Vite or the proxy that carries a bearer is `403 PLATFORM_LOCAL_ONLY`, whatever its cookie; on the API's own port a call without a bearer is `401 PLATFORM_TOKEN_REQUIRED`, whatever its cookie. Each caller has one side.
- **Ended sign-ins stay until their person signs in again.** Nothing sweeps `sign_ins`: `begin` deletes the person's ended rows, and a person who never signs in again keeps theirs — useless, their token's hash matching only an ended row.
- **The guard reads the database on every request** (the sign-in by its token's hash joined to its user's `platform_role` for its idle time, its use written only when over a minute old — within the minute the request writes nothing —, then `findCurrentOfUser`, the member and their teams in one statement, D122). The dashboard polls every few seconds; each is an indexed read.
- **A door's own call may write after its answer.** A session it queues is dispatched behind the
  answer (`RunDispatchLoopService.kick`), and the dispatcher writes its waiting reason a moment
  later: the isolation specs take every snapshot once the database is quiet
  ([`snapshot.ts`](../apps/api/test/isolation/snapshot.ts), `settledSnapshotOf`), or the next case's
  refused call would seem to have written it.
- **A missing id must have the door's shape.** The driver's default (`missing-isolation-id-…`)
  passes the API's `idParamSchema`; a worktree's id is 16 hex characters, and anything else answers
  `400 REQUEST_REJECTED` where the stranger's answers `404` — its case gives a well-formed one.
- **A request may renew its sign-in.** Its use is written at most once a minute (the guard, above):
  `sign_ins.last_used_at` and `expires_at` may change on any call signed in, so the isolation
  snapshot leaves those two columns out, and nothing else.
- **A hello ends the runs it does not report.** Each hello of a member's Runner interrupts their
  `running` runs it did not name (`RunReconciliationService`): the isolation's `TestRunner` reports
  every run it holds at each `connect()`, and a run held without a dispatch is followed only from
  the next hello on.
- **A job not taken ends its run 15 seconds later** (`JOB_ACCEPT_TIMEOUT_MS`): the stream's case takes
  each job its triages push, or the timer would write behind the cases after it.
- **A tool's refusal is a 200.** The workflow MCP server answers a tool's call in a JSON-RPC envelope,
  its refusal `isError` with its code in `_meta`: the isolation specs read the tool's answer
  (`toolAnswer`), a refusal as `400` with its code, before comparing it with a missing id's.
- **A person on the server itself never reaches the platform's guards.** At the API's own port on the
  loopback, `/api/platform` takes the platform's token only, and the edge refuses a sign-in's cookie
  there (`PLATFORM_TOKEN_REQUIRED`) before `PlatformAccessGuard` reads it: a test of the control
  panel's guard calls through the proxy (`X-Forwarded-For`, `Caller.throughProxy`), or what it
  proves is the edge's rule.
- **A domain event's row holds the whole event.** `domain_events.payload` is `{ name, payload }`
  (`domainEventSchema`), not its payload alone: a row written otherwise is unreadable, and the replay
  marks it handled without any listener hearing it.
- **The loops' audit reads Bitbucket's way only.** `loops.isolation.spec.ts` fakes the code host as
  Bitbucket (`VendorKey`: `bitbucket`, `jira`, `buildkite`), whose read of a member's open pull
  requests is a call per repository, each naming its party's work. GitHub's is one GraphQL query per
  member and code host: that it carries one member's repositories only is held by the loops
  grouping by owner before by code host (`OwnerUtils.byOwner`, then `RepositoryGroupsUtils.byCodeHost`,
  [pull-request-follow-up](pull-request-follow-up.md#pull-request-sync)), not by the audit. The import's
  door names its code host (`codeHost` in its body).

## Against the standards

- **The teams read the members' tables for their view.** `teamViewSelect` reads each member's name and email through `team_members.member.user` (`members`, `users`), which the members and the users own — the mirror of the members' read of `team_members`, which the `TeamMemberships` port holds → the names asked of `MembersService` (Teams imports it), or a port as the members' one.
- **An invitations' word in the members.** `Invitee` and `MembersService.inviteeOf` (the member an email names, for the invite rules) are named after the invitations' use → a member's view by email (`MemberByEmail`), the invitations naming it as they use it.
- **A refusal's code is shared with the dashboard two ways.** `NotSignedIn`'s code is the constant `NOT_SIGNED_IN` of `members.constants.ts`, which `members.errors.ts` imports and the dashboard compares (`isSignedOut`); the Runner's page reads `PAIRING_CODE_REFUSED` from the class's type instead (`PairingCodeRefused['code']`, [runner](runner.md)) → one way for every code the dashboard tells apart — the constant, since a value of `*.errors.ts` would bring the domain error's class into the dashboard.
- **An organization's member's role narrowed in the mapper.** `members.role` is null in a personal tenant, so Prisma types it nullable; the reads of an organization's people (`MemberMapper.roleOf`, `toMeOrganization`) raise `MEMBER_WITHOUT_ROLE` on a null that `members_role_in_an_organization` makes impossible → a select typed by the tenant's kind.
- **The seed reads, then writes, the development seed's person's own tenant.** `TenantsService.ensurePersonal` asks `personalTenantOf` before `makePersonal`; one writer at start, and `members_one_personal_tenant_per_person` refuses a second → the collision read as the tenant there, should another writer need it. `PeopleService.ensureDeveloper` calls it so.
- **Nothing sweeps `sign_ins`.** Ended rows go only when their person signs in again (`deleteEnded`, Gotchas) → a sweep of the ended sign-ins, by a loop or at start, if the table grows.

- **The members read `team_members` and `teams` in the two reads of every request** (D122): `currentMemberSelect` and `meSelect` read the teams' rows in their one statement, past the `TeamMemberships` port, so that the guard and `GET /api/me` send 3 statements instead of 11; they import Teams' `IN_THE_TEAM` (`teams/prisma/prisma-team.queries.ts`, D151) to read only the open stays, rather than restate `left_at IS NULL` → the port answering these two reads, once Teams can own a read joined to a member's without a cycle.
- **Services that only forward.** Most of `OrganizationsService` and `MembersService` hand their call to the repository: the families were split by the user's choice ahead of the platform's use cases → they decide something once the users API exists. `OrganizationsService.found` refuses an unknown organization (D114); `TeamsService` decides who manages a team; `UsersService` decides of a password (hashed, checked, refused, through `PasswordUtils`, D115), its reads still forwards — and so are the reads and writes of the families the password links and the control panel use: `UsersService.setPasswordHash`, `kindOf`, `kindOfEmail`, `createSuperAdmin`, `superAdminOf`, `MembersService.accountOf`, `SignInsService.endAllOf`, `PasswordLinksService.revokeOf`, each the one door of its table for another module. So are `MembersService.admitPersonal`, `personalTenantOf` and `TenantsService.createOrganization`, `ensureOrganization`: the door of `members` and `tenants` for the tenants' use case and the organizations'. The counts of the platform's list (`countByOrganizationAndRole`, `countByOrganization`, `countOpenByOrganization`) are forwards too, each family exporting a read of its rows rather than a `<concept>-queries.service.ts` → one read facade per family once a second reader of their counts exists. `UsersService.create`, `createLocalPerson`, `ensureDeveloper` and `TenantsService.makePersonal`, `ensurePersonal` have one caller, `PeopleService` (D199), and the families stay apart.

- **`OnlineGuard` returns early on a route that is not the phase 2's**, an `if` as `MemberGuard` has: the guards are an edge, and the decision itself is `OnlineAccessUtils`' tables.
- **A super admin is never refused the phase 2**: `POST /api/me/password` is `@Online()` — the person of a machine has no password —, and a super admin, who holds no entitlement, changes theirs from the control panel. The exemption is a row of `OnlineAccessUtils` (`online`, or a super admin), the user's kind read by `OnlineGuard` only of a user without `online` (`asksTheKind`): a member's request in an organization sends no statement more.
- **`startIsolationApp` builds its configuration with a spread** of the database's, the fields of a local instance added beside it → each field written by name (the no-spread rule).

## Tests

The integration specs run the services over the real repositories on a migrated PostgreSQL database, so that what PostgreSQL holds — the triggers, the partial indexes, the `CHECK`s of [the tables](#the-tables) — is seen refusing; several are seen failing with the rule taken out (a read moved out of its transaction, two writes outside one unit of work, the reactivation removed). PostgreSQL refusing a user's or an invitation's email with capitals or spaces, and the trigger and the partial index of a deactivation, are [persistence](persistence.md#tests)'s `constraints.spec.ts`. The platform's guard over HTTP, with its rate limit, is [http-edge](http-edge.md#tests)'s `edge.spec.ts`. End to end, [`local-edition.spec.ts`](../e2e/tests/local-edition.spec.ts) refuses the person of a machine a change of password, and [`platform.spec.ts`](../e2e/tests/platform.spec.ts) has a super admin change theirs from the control panel's header. What the members are doing (D147) is in the people's isolation spec (`ownDoor`), the route-access spec and the statement budget (20 more members, as many statements: [testing](testing.md#tests)).

**The isolation audit** ([`apps/api/test/isolation/`](../apps/api/test/isolation/), D121) starts the whole `AppModule` over HTTP on a migrated PostgreSQL database — the binding of `Identity`, the member guard, the platform's guards and every module's imports as `main.ts` starts them —; `doors.spec.ts` holds `doors.ts` to the routes, tools and loops of the service started, and the family specs try every door ([The doors](#the-doors) counts them and their cases). A leak put in on purpose fails its spec: a session read by its id without its organization, a member's projects listed without their member; a run's report taken from any member's Runner, a hello's runs found in any member's, an event or a job pushed on another member's stream, a run token taken from any member's Runner, the pull requests tracked of any organization, an error's signature claimed across organizations, a draft deleted from another plan; a Builder ticket found by its key in any organization, a ticket's comments read on Jira or its pull request on Bitbucket with another member's credential, the logs expired of every organization by one's days, the tickets of a plan's keys read across organizations, the control panel's routes without their guard, a platform's invitation read under any organization, a sign-out or a new password ending other people's sign-ins.

Every spec, what it proves and its describes: [generated/tenancy.md](generated/tenancy.md#tests).
