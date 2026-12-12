# The graph

40 nodes, 301 edges. Every arrow means **"you cannot fully understand
the tail without the head"** — a real dependency, not a topical association.

A **feature** node covers every package: the page, the endpoints behind it, what
the Runner does for it, its MCP tools and its background loops. The **Main code**
columns name paths under `apps/` (`api/`, `runner/`, `web/`, `admin/`) and `packages/` (`ui/`, the interface's package, D178); what the API and the
Runner must agree on is the Runner's protocol (`runner/src/protocol/`, D96). A **cross-cutting** node is a mechanism every
feature obeys. Every node ends with **Against the standards**: where its area
departs from the skills, which is the alignment backlog of that area.

Four nodes sit under almost everything and are worth reading before any change:
**[api-architecture](api-architecture.md)** for how the API's modules divide
the domain, **[persistence](persistence.md)** for what PostgreSQL holds and what it
does not, **[web-architecture](web-architecture.md)** for where dashboard code
goes, and **[server-state](server-state.md)** for how the dashboard reads and
refreshes.

```mermaid
flowchart TD
  subgraph features["Features — a page and the API behind it"]
    overview["Alerts"]
    actors["Actors"]
    runs["Runs"]
    promptsAndPermissions["Prompts & permissions"]
    harness["Harness"]
    connectors["Connectors"]
    workspace["Workspace"]
    delivery["Delivery"]
    triage["Triage"]
    teams["Teams"]
    pullRequestFollowUp["Pull request follow-up"]
    plans["Plans"]
    planPublishingAndImplementation["Plan publishing & implementation"]
    builder["Builder"]
    reassign["Reassign"]
    outcomes["Outcomes"]
    policies["Policies"]
    runnerApp["Runner app"]
    workflowMcp["Workflow MCP server"]
    registrations["Registrations"]
  end

  subgraph api["Cross-cutting — apps/api"]
    apiArchitecture["API architecture"]
    httpEdge["HTTP edge"]
    persistence["Persistence"]
    configurationAndBootstrap["Configuration & bootstrap"]
    security["Security"]
    backgroundWork["Background work"]
    runner["Runner"]
    tenancy["Tenancy"]
    domainEvents["Domain events"]
    costs["Costs"]
    jiraAndBitbucketClients["Providers"]
  end

  subgraph web["Cross-cutting — apps/web, apps/admin, packages/ui"]
    webArchitecture["Web architecture"]
    apiBoundary["API boundary"]
    serverState["Server state"]
    designSystem["Design system"]
    appShell["App shell"]
    admin["Admin app"]
  end

  subgraph ops["Operations"]
    buildAndTooling["Build & tooling"]
    testing["Testing"]
    fakeControlPlane["Fake control plane"]
  end

  overview --> runs
  overview --> harness
  overview --> connectors
  overview --> serverState
  overview --> appShell
  overview --> delivery
  overview --> workspace
  actors --> runs
  actors --> promptsAndPermissions
  actors --> harness
  actors --> workspace
  actors --> configurationAndBootstrap
  actors --> serverState
  actors --> designSystem
  actors --> tenancy
  runs --> harness
  runs --> promptsAndPermissions
  runs --> connectors
  runs --> workspace
  runs --> delivery
  runs --> plans
  runs --> persistence
  runs --> costs
  runs --> serverState
  promptsAndPermissions --> runs
  promptsAndPermissions --> actors
  promptsAndPermissions --> workspace
  promptsAndPermissions --> connectors
  promptsAndPermissions --> harness
  promptsAndPermissions --> configurationAndBootstrap
  promptsAndPermissions --> plans
  promptsAndPermissions --> appShell
  promptsAndPermissions --> serverState
  promptsAndPermissions --> apiBoundary
  promptsAndPermissions --> designSystem
  promptsAndPermissions --> policies
  harness --> connectors
  harness --> configurationAndBootstrap
  harness --> security
  harness --> serverState
  harness --> designSystem
  connectors --> security
  connectors --> harness
  connectors --> jiraAndBitbucketClients
  connectors --> configurationAndBootstrap
  connectors --> runs
  connectors --> promptsAndPermissions
  connectors --> serverState
  workspace --> configurationAndBootstrap
  workspace --> runs
  workspace --> promptsAndPermissions
  workspace --> persistence
  workspace --> serverState
  workspace --> jiraAndBitbucketClients
  workspace --> runner
  delivery --> runs
  delivery --> workflowMcp
  delivery --> pullRequestFollowUp
  delivery --> actors
  delivery --> persistence
  delivery --> httpEdge
  delivery --> serverState
  delivery --> designSystem
  delivery --> workspace
  pullRequestFollowUp --> delivery
  pullRequestFollowUp --> runs
  pullRequestFollowUp --> connectors
  pullRequestFollowUp --> backgroundWork
  pullRequestFollowUp --> workspace
  pullRequestFollowUp --> promptsAndPermissions
  plans --> runs
  plans --> workflowMcp
  plans --> promptsAndPermissions
  plans --> workspace
  plans --> delivery
  plans --> planPublishingAndImplementation
  plans --> serverState
  planPublishingAndImplementation --> plans
  planPublishingAndImplementation --> runs
  planPublishingAndImplementation --> workflowMcp
  planPublishingAndImplementation --> promptsAndPermissions
  planPublishingAndImplementation --> delivery
  planPublishingAndImplementation --> pullRequestFollowUp
  planPublishingAndImplementation --> backgroundWork
  workflowMcp --> runs
  workflowMcp --> delivery
  workflowMcp --> plans
  workflowMcp --> planPublishingAndImplementation
  workflowMcp --> connectors
  workflowMcp --> promptsAndPermissions
  workflowMcp --> security
  workflowMcp --> workspace
  workflowMcp --> jiraAndBitbucketClients
  apiArchitecture --> persistence
  httpEdge --> apiArchitecture
  httpEdge --> configurationAndBootstrap
  configurationAndBootstrap --> persistence
  security --> configurationAndBootstrap
  security --> httpEdge
  security --> runs
  security --> connectors
  security --> workflowMcp
  security --> promptsAndPermissions
  backgroundWork --> runs
  backgroundWork --> pullRequestFollowUp
  backgroundWork --> planPublishingAndImplementation
  backgroundWork --> harness
  backgroundWork --> persistence
  costs --> runs
  costs --> harness
  costs --> persistence
  jiraAndBitbucketClients --> connectors
  jiraAndBitbucketClients --> security
  jiraAndBitbucketClients --> workspace
  webArchitecture --> buildAndTooling
  webArchitecture --> apiArchitecture
  apiBoundary --> httpEdge
  apiBoundary --> apiArchitecture
  apiBoundary --> webArchitecture
  serverState --> apiBoundary
  serverState --> httpEdge
  designSystem --> webArchitecture
  designSystem --> apiBoundary
  appShell --> serverState
  appShell --> designSystem
  appShell --> overview
  appShell --> delivery
  appShell --> triage
  appShell --> teams
  teams --> tenancy
  teams --> serverState
  teams --> apiBoundary
  teams --> designSystem
  teams --> webArchitecture
  teams --> builder
  teams --> plans
  teams --> actors
  teams --> runs
  teams --> runner
  teams --> promptsAndPermissions
  teams --> runnerApp
  triage --> runs
  triage --> workspace
  triage --> builder
  triage --> serverState
  triage --> designSystem
  buildAndTooling --> configurationAndBootstrap
  buildAndTooling --> persistence
  buildAndTooling --> apiArchitecture
  buildAndTooling --> testing
  testing --> buildAndTooling
  testing --> persistence
  testing --> serverState
  testing --> apiBoundary
  fakeControlPlane --> apiBoundary
  fakeControlPlane --> runner
  fakeControlPlane --> workflowMcp
  fakeControlPlane --> tenancy
  fakeControlPlane --> testing
  fakeControlPlane --> buildAndTooling
  domainEvents --> persistence
  backgroundWork --> domainEvents
  delivery --> domainEvents
  runs --> domainEvents
  planPublishingAndImplementation --> domainEvents
  pullRequestFollowUp --> domainEvents
  pullRequestFollowUp --> jiraAndBitbucketClients
  plans --> jiraAndBitbucketClients
  builder --> plans
  builder --> runs
  builder --> workspace
  builder --> planPublishingAndImplementation
  builder --> domainEvents
  builder --> jiraAndBitbucketClients
  builder --> persistence
  builder --> httpEdge
  builder --> delivery
  builder --> serverState
  builder --> designSystem
  builder --> appShell
  builder --> pullRequestFollowUp
  runner --> runs
  runner --> harness
  runner --> workspace
  runner --> security
  runner --> configurationAndBootstrap
  runner --> httpEdge
  runner --> delivery
  runner --> builder
  runner --> designSystem
  runs --> runner
  backgroundWork --> runner
  security --> runner
  security --> tenancy
  serverState --> teams
  workflowMcp --> runner
  buildAndTooling --> runner

  registrations --> tenancy
  registrations --> persistence
  registrations --> configurationAndBootstrap
  registrations --> httpEdge
  registrations --> security
  registrations --> connectors
  registrations --> testing
  registrations --> teams
  registrations --> apiBoundary
  tenancy --> registrations
  workspace --> tenancy
  tenancy --> persistence
  tenancy --> configurationAndBootstrap
  tenancy --> httpEdge
  tenancy --> security
  tenancy --> connectors
  tenancy --> triage
  tenancy --> builder
  tenancy --> runs
  tenancy --> delivery
  tenancy --> runner
  tenancy --> workspace
  configurationAndBootstrap --> tenancy
  httpEdge --> tenancy
  runner --> tenancy
  workflowMcp --> tenancy
  workflowMcp --> triage
  runs --> tenancy
  delivery --> tenancy
  plans --> tenancy
  builder --> tenancy
  connectors --> tenancy
  harness --> tenancy
  harness --> runner
  overview --> tenancy
  pullRequestFollowUp --> tenancy
  jiraAndBitbucketClients --> tenancy
  domainEvents --> tenancy
  reassign --> plans
  reassign --> builder
  reassign --> delivery
  reassign --> runs
  reassign --> workspace
  reassign --> tenancy
  reassign --> runner
  reassign --> domainEvents
  reassign --> persistence
  reassign --> serverState
  reassign --> designSystem
  plans --> reassign
  builder --> reassign
  delivery --> builder
  builder --> teams
  plans --> teams
  runs --> teams
  triage --> teams
  runs --> triage
  runs --> builder
  workspace --> triage
  workspace --> designSystem
  connectors --> designSystem
  appShell --> runner
  appShell --> harness
  appShell --> workspace
  appShell --> policies

  outcomes --> builder
  outcomes --> runs
  outcomes --> delivery
  outcomes --> domainEvents
  outcomes --> tenancy
  outcomes --> persistence
  outcomes --> appShell
  outcomes --> serverState
  outcomes --> apiBoundary
  outcomes --> designSystem

  policies --> promptsAndPermissions
  policies --> connectors
  policies --> runs
  policies --> actors
  policies --> runner
  policies --> tenancy
  policies --> persistence
  policies --> appShell
  policies --> serverState
  policies --> apiBoundary
  policies --> designSystem
  policies --> runnerApp
  runs --> policies
  runnerApp --> runner
  runnerApp --> buildAndTooling
  runnerApp --> security
  runnerApp --> designSystem
  runnerApp --> testing
  runnerApp --> domainEvents
  runnerApp --> delivery
  runnerApp --> runs
  runnerApp --> workspace
  runner --> runnerApp

  admin --> designSystem
  admin --> teams
  admin --> tenancy
  admin --> appShell
  admin --> buildAndTooling
  teams --> admin
  click overview "overview.md"
  click actors "actors.md"
  click runs "runs.md"
  click promptsAndPermissions "prompts-and-permissions.md"
  click harness "harness.md"
  click connectors "connectors.md"
  click workspace "workspace.md"
  click delivery "delivery.md"
  click triage "triage.md"
  click pullRequestFollowUp "pull-request-follow-up.md"
  click plans "plans.md"
  click planPublishingAndImplementation "plan-publishing-and-implementation.md"
  click builder "builder.md"
  click reassign "reassign.md"
  click outcomes "outcomes.md"
  click policies "policies.md"
  click runnerApp "runner-app.md"
  click workflowMcp "workflow-mcp.md"
  click apiArchitecture "api-architecture.md"
  click httpEdge "http-edge.md"
  click persistence "persistence.md"
  click configurationAndBootstrap "configuration-and-bootstrap.md"
  click security "security.md"
  click backgroundWork "background-work.md"
  click runner "runner.md"
  click tenancy "tenancy.md"
  click domainEvents "domain-events.md"
  click costs "costs.md"
  click jiraAndBitbucketClients "providers.md"
  click webArchitecture "web-architecture.md"
  click apiBoundary "api-boundary.md"
  click serverState "server-state.md"
  click designSystem "design-system.md"
  click appShell "app-shell.md"
  click admin "admin.md"
  click teams "teams.md"
  click buildAndTooling "build-and-tooling.md"
  click testing "testing.md"
  click fakeControlPlane "fake-control-plane.md"
```

## The nodes

### Features — a page and the API behind it

| Node | Owns | Main code |
| --- | --- | --- |
| [Alerts](overview.md) | the alerts and the API behind them: every condition, its level, its message and where it sends the member, the plan usage alerts, and the banner's list. | `api/src/overview/`, `web/src/features/overview/`, `web/src/lib/i18n/en/overview.ts` |
| [Actors](actors.md) | the four agents as the code states them (one definition per actor in the explicit list `ACTOR_DEFINITIONS`, every per-actor table derived from it: `ACTOR_PROFILES` — name, description, timeout, policy —, the workflow tools, each role's access, the keys runs, the Builder and the prompts read), the actor rows seeded from them, the organization's maximum of resolvers an organization admin sets, each member's own resolvers (the tickets worked at once), and their field on Settings › Harness. | `api/src/actors/`, `web/src/features/actors/`, `web/src/lib/i18n/en/actors.ts` |
| [Runs](runs.md) | the life of a session: how it is queued, whether and with what it can start, how its job is handed to its owner's Runner and its log stored, how its outcome is recorded, its run token, the `RunFinished` event, the triages' routes, and the run page with its log. | `api/src/runs/run-events.service.ts`, `api/src/runs/run-dispatch.service.ts`, `api/src/runs/run-log.writer.ts`, … |
| [Prompts and permissions](prompts-and-permissions.md) | what an agent is told and what it may do: the four default prompts and the guides of the integrations, the members' Custom prompts — their drafts, versions and active ones (`/api/prompts`, and their page, Prompts) —, the Prompt Studio's library of blocks, built in and each member's (`/api/prompt-blocks`), which prompt a session gets, how its `{{placeholders}}` are filled, the session's policy and the MCP tools each role is granted (`SessionToolsUtils`, `SessionPolicyUtils`), the egress of a confined session through its Runner's proxy (`EgressService`, D133), and the labels and titles the agents put on the Jira tickets they create. | `api/prompts/`, `api/src/custom-prompts/`, `web/src/features/prompts/`, `api/src/runs/utils/prompt-renderer.utils.ts`, … |
| [Harness](harness.md) | the agent CLI the sessions run on: each harness told twice — what the API knows of it without running it, its `HarnessDescriptor` (the API's `harnesses/descriptors/`), and how the Runner runs it, its `HarnessAdapter` (`apps/runner`), Claude Code today, what the two agree on in the Runner's protocol —, whether sessions can start on it from what the member's Runner reports of the CLI, its login and its servers, the harness API key, the models and the default model, turning the CLI's `stream-json` output into log events, the plan usage of its account as the Runner reads it, the Runner's `ProcessUtils`, and the Harness page. | `api/src/harnesses/`, `runner/src/protocol/harnesses/`, `runner/src/harnesses/`, `runner/src/common/utils/process.utils.ts`, … |
| [Connectors](connectors.md) | the Connectors page and the API behind it: the connectors, how each one authenticates, the stored credentials (schemes, hint, expiry, health), the connection tests, and how a connector reaches the MCP configuration of an agent's run. | `api/src/connectors/connectors.controller.ts`, `api/src/connectors/connectors.module.ts`, `api/src/connectors/connectors.service.ts`, … |
| [Workspace](workspace.md) | the Projects page and the API behind it: each member's projects (D48: the repositories of their folder, or imported from their code host, one per repository), their scanning and git remote, the repository rule of a ticket, where a run works on them (the checkout), their enabled flag, the member's triage schedule as a project shows and sets it, their connectors by role, and the member's settings (`members_settings`). | `api/src/projects/`, `runner/src/protocol/projects/`, `runner/src/projects/`, `api/src/settings/settings.controller.ts`, … |
| [Delivery](delivery.md) | the Delivery ticket and human action rows (their statuses, claims, corrections by the human, their move with a Reassign, and what a resolver's session that stopped or failed asks its member, D159) and the Work page that shows them. | `api/src/work/tickets/tickets.service.ts`, `api/src/work/human-actions/human-actions.service.ts`, `api/src/work/work.controller.ts`, … |
| [Triage](triage.md) | the Triage page: the triages run in the sidebar with New triage at its foot, the enabled projects with the member's schedule of each — saved as it is chosen — and the triage running on each, and the triage chosen beside them with its bugs, each with Start Workflow, and Delete; and the members' triage schedules (`triage-schedules/`): the schedules due that the scheduler queues, a member's turned off by a deactivation, how far back a triage reads; and the claims of the errors' signatures (`error-signatures/`, D107). | `web/src/features/triage/`, `api/src/triage-schedules/`, `api/src/error-signatures/`, `api/src/runs/views/triages.controller.ts` |
| [Teams](teams.md) | the organization's people on the dashboard, and the platform above them: Settings › Teams (the teams and their members, the members and their roles, a member's password link, the open invitations with their links), the page an invitation's link opens (/join) and its three ways in, the sign-in page (/sign-in), the page a password link opens (/password), the person's menu with Change password and Sign out (D115), the super admin's control panel's pages (/admin, an organization's registry and the built-in prompt blocks, D116), in the control panel's own application (D178), Settings › Organization and its log retention (D119), and what a person signed in as nobody, of no organization, or a member of no team, reaches (D51). | `web/src/features/teams/`, `web/src/features/sign-in/`, `web/src/features/passwords/`, `admin/src/features/platform/`, `web/src/features/organization-settings/`, `web/src/lib/i18n/en/teams.ts` |
| [Pull request follow-up](pull-request-follow-up.md) | how the service follows a ticket after the resolver pushed it or asked a question: the pull request sync and the head commit of each pull request, the build sync and the CI builds of that commit, the review listener, the answer listener, the follow-up sessions that they, **Resume** and the answers to a stopped session's questions start, and the listener that makes a failed resolver session ask its member (D159). | `api/src/work/pull-request-sync/pull-request-sync.service.ts`, `api/src/work/builds/build-sync.service.ts`, `api/src/follow-up/`, … |
| [Plans](plans.md) | the Plan aggregate on both apps: plans and their repositories, the conversation with the planner and its questions, the plan's optional epic and the open epics it is chosen from, the drafts (ticket drafts with their blocking chain, ADR drafts, domain terms), what can be edited when, and the repository whose Documentation a plan publishes its ADRs and terms on. | `api/src/plans/plans.controller.ts`, `api/src/plans/plans.module.ts`, `api/src/plans/plans.service.ts`, … |
| [Plan publishing and implementation](plan-publishing-and-implementation.md) | what happens to a plan after the human decides: the publisher session that writes the drafts to Jira and Confluence item by item, re-publishing the changed tickets, the plan status it leaves, and implementation — how published tickets become resolver sessions once their blockers are merged, and the implementation state of each planned ticket. | `api/src/plans/publishing/`, `api/src/plans/implementation/`, … |
| [Builder](builder.md) | the Builder on both apps: the Builder tickets and their Steps, the fixed flow from plan to merge, the listener that moves the Steps from the domain events, Start (a ticket of the member's projects put in the flow, with its plan), QA Done, Cancel (until the merge), and the Builder page with the page of each Builder ticket. | `api/src/builder/`, … |
| [Reassign](reassign.md) | Reassign (D59): a plan moving to another member with everything open of it — its Builder tickets not yet merged or cancelled with their resolvers' tickets, its open human actions, its queued sessions — in one transaction onto the new owner's projects; who may ask it and who may take it; its two routes; and its dialog, opened from the plan's header, the Builder ticket's header and the Builder's row menu. | `api/src/reassign/`, `web/src/features/plans/components/ReassignDialog.tsx`, … |
| [Outcomes](outcomes.md) | what the agents delivered over any range of days, for the organization, a team or a member (D149): GET /api/outcomes, the North Star — tickets merged through the Builder — with the volume and the guardrails, the period asked beside the previous one, bucketed by day, week or month in the viewer's time zone, how each figure is defined and computed when read, and who reads whose; and the page /outcomes that shows them — tiles, the chart of the one chosen, the breakdown — over any days chosen, everything in its URL. | `api/src/outcomes/`, `web/src/features/outcomes/`, `api/test/outcomes/`, `e2e/tests/outcomes.spec.ts`, … |
| [Policies](policies.md) | a member's Policy (D153): what their sessions may do beyond the code's permissions — their rules (a command run outside the sandbox, a tool of one of their connectors, a destination their Runner's proxy lets through) and their command secrets, each for the agents it names —, the code's fixed limits no rule opens, /api/policies, what a session's job carries of it and how the Runner applies it, the Machine confirmations (D160: what the member's machine lets out of the sandbox, `tillerly-runner policy confirm`), the Permission requests (D154: what a session asks its member, the dialog that answers it), and Policies. | `api/src/policies/`, `web/src/features/policies/`, `runner/src/protocol/policies/`, `runner/src/sessions/command-secrets.service.ts`, … |
| [Runner app](runner-app.md) | the Runner app (D157, D158), Tillerly Desktop's shell (D180): the Electron app of the Runner's package, `tillerly-runner app`, in the Dock, the macOS menu bar and the Linux tray — its two windows: the dashboard's on the application's scheme `tillerly-app://dashboard/`, its `/api` forwarded by the main process with the desktop sign-in's token kept in `safeStorage`, the bridge `window.tillerlyDesktop` and the dashboard's `lib/desktop`, the links of `tillerly://`; and This machine (Settings of this machine, the pairing it approves by itself, the notifications muted, Confirm on this machine and Confirmed on this machine, D160) —, its menu, what it runs of the Runner's command to start, stop, restart, pair, update and change the Runner's service, the Runner's state it reads on the control socket, its login agent and launchers, the system's notifications of what waits for its member —, the commands of the Runner it added for it: `service status --json`, `service env`, `app [--url]`, `app uninstall`, and the API's side of its notifications: `GET /api/runner/notifications`, the listener that tells them, the member's mutes it applies and `GET`/`PUT /api/runner/notification-mutes` (D161), the summary of a stream opened, the protocol's `notifications/`. | `runner/src/runner-app/`, `runner/window/`, `runner/assets/`, `web/src/lib/desktop/`, `api/src/notifications/`, `runner/src/protocol/notifications/`, `e2e/tests/runner-app.spec.ts`, `e2e/tests/tillerly-desktop.spec.ts`, `e2e/tests/notifications.spec.ts`, … |
| [Workflow MCP server](workflow-mcp.md) | the workflow MCP server at `/mcp`: its transport, the run token check, and every tool each actor role may call, with its arguments, answers and refusals. | `api/src/mcp/`, `runner/src/common/utils/tool-result.utils.ts`, `api/test/mcp/tool-result.spec.ts`, … |
| [Registrations](registrations.md) | a person's own way in (D174) and its two pages, `/register` and `/password-reset`: a registration made a user, their own tenant and a sign-in by the six-digit code sent to its email; a password reset by a code; the one-time codes (D189: one table and one module, their HMAC, 15 minutes, five tries, three sends per email in 15 minutes); the mailer (the port `Mailer`, its SMTP adapter, the English mails, Mailpit); the work a route does after its answer (`AfterAnswerUtils`) | `api/src/registrations/`, … |

### Cross-cutting — apps/api

| Node | Owns | Main code |
| --- | --- | --- |
| [API architecture](api-architecture.md) | the module graph of `apps/api`: which Nest modules exist, the bounded context each one serves, what each imports and which tables it writes, `AppModule` and `CommonModule`, and every place where the code's dependency direction departs from the context map of `CONTEXT.md`. | `api/src/app.module.ts`, `api/src/common/common.module.ts`, `api/src/common/domain-error.ts`, `api/src/common/assert.ts`, … |
| [HTTP edge](http-edge.md) | how a request reaches the API and how it is answered: `main.ts` and `setUpEdge` (`edge.ts`: host, port, the proxy it trusts, the `/api` prefix with `/mcp` outside it, the shutdown hooks; no dashboard, D106), the rate limits (`rate-limit/`, D97), `ZodValidationPipe`, the exception filter and the `{ code, message }` bodies on the wire, the cursor pages of `PaginationUtils`, and `GET /api/health` (`health/`, D125). | `api/src/main.ts`, `api/src/common/pipes/zod-validation.pipe.ts`, `api/src/common/filters/domain-exception.filter.ts`, … |
| [Persistence](persistence.md) | the PostgreSQL database and the way the code reaches it: `schema.prisma` (every table, its keys, indexes and `onDelete`), the migration and its hand-written rules, `compose.yaml` (the development database), `prisma.config.ts`, `PrismaService` (the `pg` pool), `PrismaTransactions` (`Serializable`, the retry, the parts of a transaction), the reader of Prisma's errors (`PrismaErrorsUtils`), and the JSON readers `JsonUtils.parseValue` (a `jsonb` column) and `parseText` (a text that must parse). | `api/prisma/`, `api/prisma.config.ts`, `api/src/prisma/`, `compose.yaml`, … |
| [Configuration and bootstrap](configuration-and-bootstrap.md) | how the API and the Runner are configured — the API's `AppConfig` (`APP_CONFIG`), the Runner's `RunnerConfig` (`RUNNER_CONFIG`), the data directory and port both resolve the same way (`resolveDataDir`, `resolvePort`, each package's own copy), the API's environment file (`apps/api/.env`) and the eleven environment variables, the data directory and its layout — and what `BootstrapService` creates or updates at every start, with every default that is stated in more than one place. | `api/src/config/`, `runner/src/config/`, `api/src/bootstrap/`, `api/test/config/`, … |
| [Security](security.md) | the security posture of the local service as it is today — who can reach it (the `127.0.0.1` binding, the proxy in front of it online (D93), the local access policy: `Host`, fetch metadata, `Origin`, a Runner's Bearer, JSON bodies only, and the rate limits by address, D97), how the secrets it checks are kept (HMAC-SHA256 with `TILLERLY_TOKEN_KEY`, D95), how credentials are encrypted at rest (`SecretBoxUtils`, `CryptoService`, `secret.key`) and where they are read and decrypted, what reaches child processes and agents (their environment, the run's files, the run token), what is logged — and, under "Against the standards", the security backlog. | `api/src/common/crypto.service.ts`, `api/src/common/local-access.middleware.ts`, `api/src/common/local-access.ts`, … |
| [Background work](background-work.md) | the inventory of what the service does on its own: the eight `@Interval` loops of the API and the two of the Runner, the queue's dispatcher and the reconciliation at start — for each one its owner, cadence, what one tick does, overlap protection, idempotency, restart behaviour and failure handling. | `api/src/runs/scheduler.service.ts`, `api/src/work/pull-request-sync/pull-request-sync.service.ts`, `api/src/follow-up/review-listener.service.ts`, … |
| [Runner](runner.md) | the members' Runners and their link to the API: the Runner process that runs a member's sessions on their machine (`apps/runner`) with its pairing and credentials, its connection (the stream of events, the hello, the reports and their outbox, the reconnection, its revocation), the protocol under `/api/runner` (endpoints, SSE events, bodies — their schemas in the Runner's protocol, `apps/runner/src/protocol/`, which the API imports —, the pairing, the token guard), the Runners' rows (the API's `src/runners/`: the pairings Runners ask for, tokens, revocation, presence, why a member's sessions wait), Settings › Runner, the worktrees of each member's Runner (`src/worktrees/` of the API and of the Runner: listed by the Runner, kept in memory, deleted by their owner), and the API's side of the link, `RemoteRunner`, bound to the Runner port: one stream per member, jobs pushed to their owner's Runner, outcomes followed, runs followed again after a restart of the API. | `runner/src/runner/`, `api/src/runners/`, `api/src/runs/remote-runner/`, `runner/src/protocol/runs/remote-runner/`, `web/src/features/runner/`, … |
| [Tenancy](tenancy.md) | who is asking: the tenants every row belongs to — a person's own or an organization (D174) —, the organizations, their members and teams with their routes, the invitations into an organization and its teams with their API, the platform API a super admin calls with the platform's token from the server or signed in from the control panel (D114, D116) and the super admins it makes, the identity port and its adapter, the sign-in with an email and a password (the passwords, the sign-ins, their cookie, their life by the kind of user, the count of wrong passwords, D115), joining from an invitation's link, the password links and a change of password, the member guard every dashboard route passes with its access levels, GET /api/me, a member's deactivation, the organization's settings (its log retention, D119), a user's entitlements and the guard of the phase 2's routes (D185), the sign-in with no password of a person's machine (`POST /api/sign-ins/local`), and the development seed. | `api/src/tenancy/`, `api/src/tenants/`, `api/src/organization-settings/`, `api/src/sign-ins/`, `api/src/password-links/`, `api/src/platform/`, `api/src/organizations/`, `api/src/users/`, `api/src/members/`, `api/src/teams/`, `api/src/invitations/`, `api/src/deactivation/`, `api/test/tenancy/`, `api/test/members/`, `api/test/deactivation/`, `api/test/integration/tenancy.spec.ts`, … |
| [Domain events](domain-events.md) | the outbox: the `domain_events` table, the catalog of domain events and their payloads, how a producer appends an event in the transaction of its fact (`PrismaDomainEventWriter`), and how `DomainEventsService` delivers the events to their listeners — after a commit, at start and every minute — until each is handled. | `api/src/domain-events/`, … |
| [Costs](costs.md) | what a session costs: where the amount comes from — the harness's estimate, in dollars (D112) —, how a run stores its cost, and every place costs are summed and shown. | `api/src/common/utils/money.utils.ts`, `api/src/runs/utils/run-outcome.utils.ts`, … |
| [Providers](providers.md) | the hexagon's shell (D130): every vendor's adapters in `apps/api/src/providers/<vendor>/`, one plug-in per provider listed by `providers/providers.ts` — Atlassian's `JiraClient` behind the `TicketTracker` port, `BitbucketClient` behind the `CodeHost` port and its MCP server, GitHub's `GitHubClient` behind the `CodeHost` port too, Buildkite's `BuildkiteClient` behind the `CiProvider` port and its MCP server, Datadog's and Slack's MCP servers —; the ports and their families (`connectors/code-hosts/`, `trackers/`, `ci/`); what the domain offers the providers (`connectors/vendors/`: `VendorConnections`, the member's connection and its headers, and `VendorHttpUtils`); which connector's credential a request of a tracker's site uses, the auth headers of every stored credential, how payloads and refusals are read, and the read-only rule the clients keep. | `api/src/providers/providers.ts`, `api/src/providers/atlassian/atlassian.plugin.ts`, `api/src/connectors/vendors/vendor-connections.port.ts`, … |

### Cross-cutting — apps/web, apps/admin, packages/ui

| Node | Owns | Main code |
| --- | --- | --- |
| [Web architecture](web-architecture.md) | the folder shape of `apps/web` (`app/`, `features/<feature>/`, `ui/`, `lib/`), the import direction between them and the barrels that carry it, the `@/`, `@tillerly/contracts/*` and `@tillerly/runner/protocol/*` aliases, and its compiler and generator settings (`tsconfig.json`, `components.json`). | `web/tsconfig.json`, `web/components.json`, `web/src/features/*/index.ts`, … |
| [API boundary](api-boundary.md) | the one HTTP client of the dashboard (`lib/http/client.ts`: `fetch`, `ApiError`, `searchParams`), the features' `api.ts` (one function per endpoint, typed by the API's contract files), how a refusal becomes a sentence on screen, and the form helpers that validate a body with the contract's own schema before it is sent. | `web/src/lib/http/`, `web/src/lib/form/`, `web/src/features/*/api.ts`, … |
| [Server state](server-state.md) | how the dashboard holds server data: the QueryClient and its policy (`app/query-client.ts`), the named polling cadences, the paged lists, the writes and what each refreshes (`lib/query/`), and the convention of a key object and a queries module per feature. | `web/src/lib/query/`, `web/src/app/query-client.ts`, `web/src/features/*/keys.ts`, … |
| [Design system](design-system.md) | the look, the words and the shared building blocks of the dashboard and the control panel: `@tillerly/ui` (`packages/ui`, D178) — the theme (`global.css`), the vendored shadcn/ui primitives (`atoms/`), the domain-free molecules, organisms and page templates, the badge tones, the package's own words and how a failure reads (`ErrorSentenceContext`), the prompt editor's engine, the formatters and the layout's storage —, and the dashboard's i18next with its typed English bundles, and its link and kind-view helpers. | `packages/ui/src/`, `packages/ui/components.json`, `web/src/lib/i18n/`, … |
| [App shell](app-shell.md) | the frame every page of the dashboard renders in, the members' (the control panel is an application of its own, D178): the HTML entry and the site icons, the providers and their order, the router, the parsing of route parameters and the Page not found, who is asking before any frame is drawn, the sidebar with its navigation, its alerts banner and its Work badge, and where a person signed in as nobody is sent (/sign-in, D115) and a super admin (the control panel, /admin/, D178). | `web/src/app/main.tsx`, `web/src/app/Providers.tsx`, `web/src/app/Router.tsx`, … |
| [Admin app](admin.md) | `apps/admin`, the control panel's application (D178): a private Vite + React app for the super admin, served under `/admin` at the dashboard's origin — its entry, providers and router (basename `/admin`), its frame (`PanelShell`, `PanelFrame`, the header's pages), its sign-in page and header menu, its HTTP module (its one `fetch`), its words, its copies of the dashboard's people pieces, a block's text over the package's editor engine, its tests' setup and mocks, and how it is served in development, in the end-to-end stack and online. | `admin/src/app/`, `admin/src/lib/`, `admin/vite.config.ts`, … |

### Operations

| Node | Owns | Main code |
| --- | --- | --- |
| [Build and tooling](build-and-tooling.md) | the npm workspaces and their scripts, the Node version, the TypeScript, Nest CLI and Vite configuration of the apps, the Runner's protocol export, the releases by tag (D126), the formatting configuration, the package boundaries check, the documents check and the public text's check, the community's files (the licence, the notice, how to contribute and report) and the checks of a pull request (the gate, the end-to-end tests, the sign-offs). | `package.json`, `.nvmrc`, `.prettierrc`, … |
| [Testing](testing.md) | how the code is tested: the Vitest configuration of the API, the Runner and the dashboard, the layout and style of `apps/api/test` and `apps/runner/test`, the dashboard's tests beside its code with jsdom, Testing Library and MSW, what each suite covers, and what has no test, and the end-to-end tests of `e2e/` (D131): Playwright on a stack of their own, the vendors faked. | `api/vitest.config.mts`, `web/vitest.config.ts`, `web/src/test/`, `e2e/`, … |
| [Fake control plane](fake-control-plane.md) | the control plane a contributor develops against (D172): TypeScript on `node:http`, an acme world in memory, every row of `ANSWERS` and the Runner's whole wire answered, every request parsed by its contract and every answer by its schema, the `/mcp` relay answered with examples, a `/_control` for its tests, and its tests in `npm run verify`. | `fake-control-plane/` |

## Entry points

The fastest way from something you see — a page, a button, an MCP tool, a
background loop — to the node that owns it.

| Where you start | Node |
| --- | --- |
| / — opens the person's organization, else their own tenant, on its home, /t/:tenantId/work; any page of the frame is under /t/:tenantId, and a path with no tenant opens in that tenant; Work in, in the sidebar's head menu | [app-shell](app-shell.md#the-tenant-in-the-url) |
| /register, /password-reset — a person registers alone, or resets a forgotten password, each two steps of one page with a code sent by email | [registrations](registrations.md#the-pages) |
| /settings — opens on the first section the person reaches (Projects; Teams for a member of no team); for a member of a team, the first-start checklist above the sections (Projects, Connectors, Runner, Harness, Teams) | [app-shell](app-shell.md) |
| Alert list above every page — GET /api/alerts every 15 s, non-info alerts only | [overview](overview.md) |
| GET /api/health — what the monitoring's synthetic check calls from outside: 200 or 503, nothing else (D125) | [http-edge](http-edge.md) |
| /settings/harness → Tickets worked at once — the number of resolvers on a stepper, lowering it asks first; /settings/organization → the organization's limit, an admin's | [actors](actors.md) |
| /runs/:id — a session's page: the sessions of its plan, ticket or triages in the sidebar, its status and Stop/Cancel (confirmed), the live log filtered, its facts, destinations and final report | [runs](runs.md) |
| /outcomes — whose figures, the period (presets or the calendar) and Day, Week or Month at its head; a tile per figure with its change on the previous period, the chart of the one pressed (Spent stacked by agent, the previous period dashed, or a table), the breakdown by team or member, each row opening its scope; everything in the URL | [outcomes](outcomes.md) |
| GET /api/outcomes?scope=&id=&from=&to=&bucket=&tz= — what the agents delivered over any range of days, the organization's, a team's or a member's, beside the previous period, as far as the viewer may read it (D149; its page is /outcomes) | [outcomes](outcomes.md) |
| /policies (the sidebar, after Outcomes, D156) — the member's Policy: Commands outside the sandbox, MCP tools, Destinations and Command secrets, each with Add and its lines (Remove confirmed); what the code always refuses, and what it gives each agent | [policies](policies.md) |
| /prompts (the sidebar, after Policies) — opens on /prompts/triage; the four actors in the sidebar, each with what its sessions run | [prompts-and-permissions](prompts-and-permissions.md) |
| /prompts/:actor — the Prompt Library of an actor: Runs now and Back to the default, the member's Custom prompts (Duplicate, Rename, Activate…, Archive), New prompt, the Default prompt read-only with Customize default | [prompts-and-permissions](prompts-and-permissions.md) |
| /prompts/:actor/:promptId — the Library with that Custom prompt in its detail pane: its versions, Activate…; a session's Prompt fact links here | [prompts-and-permissions](prompts-and-permissions.md) |
| GET/POST/DELETE /api/policies, /api/policies/rules, /api/policies/command-secrets — a member's own rules and command secrets, refused by the code's fixed limits (D153) | [policies](policies.md) |
| The Permission request dialog, on any page, and its line under the Runner in the sidebar; GET /api/permission-requests, POST /api/permission-requests/:id/answer (D154) | [policies](policies.md) |
| The Runner app's menu in the menu bar or the tray — `tillerly-runner app [--url]`: the Runner's state, Stop/Start/Restart/Update (asked first while sessions run), the dashboard's pages, Settings of this machine… (D157) | [runner-app](runner-app.md) |
| Tillerly Desktop's dashboard window — `tillerly-app://dashboard/`, `/api` forwarded by the main process with the desktop sign-in's token, `window.tillerlyDesktop.openThisMachine()`, a `tillerly://join#…` or `password#…` link (D180) | [runner-app](runner-app.md#tillerly-desktops-shell-d180) |
| This machine, the Runner app's window — the pairing (Pair, the code, approved by the application once signed in, D180), then Settings of this machine: the state and its actions, This machine and Pair again…, Environment of the sessions (service env), Logs | [runner-app](runner-app.md) |
| `tillerly-runner service status --json`, `service env`, `app uninstall` — what the Runner app runs, and a member may in a terminal | [runner-app](runner-app.md) |
| The Runner app's window **Confirm on this machine**, opened by itself while a job waits for its machine to confirm a command or a command secret of its member's Policy, and **Confirmed on this machine** on Settings of this machine (D160) | [runner-app](runner-app.md), [policies](policies.md#the-machine-confirmations-d160) |
| `tillerly-runner policy confirm [--secret NAME] '<command>'` — a line of the member's Policy confirmed on a machine with no Runner app (D160); the control socket's `POST /confirmations` and `DELETE /confirmations/:id` | [policies](policies.md#the-machine-confirmations-d160), [runner](runner.md#the-control-socket-d157) |
| A notification of the system from the Runner app — "ACME-143 needs you", a build failed, a pull request opened, another agent's session failed; its click opening the dashboard — and its Notifications on Settings of this machine; GET /api/runner/notifications, the stream the app opens with the Runner's token (D158) | [runner-app](runner-app.md) |
| GET /api/runs/costs — the cost totals (today, 7 and 30 days, ever) of Settings › Harness | [costs](costs.md) |
| scheduler loop (30 s) — queues due automatic runs and re-dispatches waiting ones | [runs](runs.md) |
| RunQueueService enqueue* methods — how the scheduler, Run triage, the plans (turns, publish, implementation) and the follow-up listeners queue sessions | [runs](runs.md) |
| apps/api/prompts/<actor>/core.md and instructions.md — the default prompts of triage, resolver, planner, publisher, each its Core instructions and its Default instructions | [prompts-and-permissions](prompts-and-permissions.md) |
| GET and POST /api/prompts, GET, PATCH and DELETE (archive) /api/prompts/:id, PUT /api/prompts/:id/draft, POST /api/prompts/:id/versions, GET /api/prompts/:id/versions/:number, POST …/restore, PUT and DELETE /api/prompts/active/:actorType — a member's named Custom prompts of the four actors, their drafts, immutable versions and one active version per actor; GET /api/prompt-revisions/:hash — a Default prompt's part by its revision | [prompts-and-permissions](prompts-and-permissions.md#custom-prompts) |
| GET and POST /api/prompt-blocks, POST /api/prompt-blocks/:id/duplicate, PATCH and DELETE /api/prompt-blocks/:id — the Prompt Studio's library of blocks, the built-in ones and the member's own; GET and POST /api/platform/prompt-blocks, PATCH and DELETE /api/platform/prompt-blocks/:id — the built-in blocks, a super admin's | [prompts-and-permissions](prompts-and-permissions.md#prompt-blocks) |
| blocked reason 'The prompt needs these settings: …' — a placeholder without a value keeps a run queued | [prompts-and-permissions](prompts-and-permissions.md) |
| /settings/runner, /settings/runner/worktrees/:id — the code a Runner printed, Pair this Runner, Online / Connecting / Offline with the resolvers busy and the sessions queued, Revoke, the slots, the worktrees and the one chosen in the detail pane (Open the ticket, Delete the worktree), Pair another machine pinned under it | [runner](runner.md) |
| /settings/harness — setting rows: the harness with its readiness, Check now and its CLI's path, the account (auth mode, API key), the models (on or off, Make default); the plan usage and the cost by agent in the detail pane | [harness](harness.md) |
| run blocked reasons from readiness — 'Claude Code is not logged in…', 'No default model…', 'No harness is selected…' | [harness](harness.md) |
| the run log — every log line is produced by the Claude event parser | [harness](harness.md) |
| a new harness — one descriptor in `apps/api` (under `HARNESS_DESCRIPTORS`) and one adapter in `apps/runner` (under `HARNESS_ADAPTERS`), held together by a spec of the API | [harness](harness.md) |
| /settings/connectors, /settings/connectors/:id — the connectors in their groups with their state, the one chosen in the detail pane: auth mode, server name, URL, credential, Test, one footer; Add a connector | [connectors](connectors.md) |
| /settings/connectors → Add a tracker site — a connector for another site of a ticket tracker (Jira today), with its own credential (POST /api/connectors with a tracker) | [connectors](connectors.md) |
| Test button of a connector's detail — POST /api/connectors/:id/check, the probe per connector kind | [connectors](connectors.md) |
| /settings/harness API key form — CredentialForm and CredentialSummaryView reused for the harness credential | [connectors](connectors.md) |
| /settings/projects — where the projects come from (the repositories folder, or Import from the code host), the table of the repositories, Configure: connectors by role, ticket filter, the documentation's pages | [workspace](workspace.md) |
| Save and list repositories — PATCH /api/tenants/:tenantId/workspace then POST /api/projects/scan; the member's Runner answers POST /api/runner/scan, the page reads GET /api/projects/scan | [workspace](workspace.md) |
| GET/PATCH /api/tenants/:tenantId/workspace — the member's repositories folder and the source of their projects, read by the Projects page and the first-start checklist | [workspace](workspace.md) |
| /work — the human actions waiting for the human and the tickets of the resolvers | [delivery](delivery.md) |
| /triage, /triage/:id — the past triages in the sidebar and New triage, the enabled projects with their schedule and their triage now, the triage chosen with its bugs, Start Workflow and Delete | [triage](triage.md) |
| /settings/teams, /settings/teams/members/:id — the members, by team (`?team=`), and the one chosen beside them: their roles, their teams, what they are doing (GET /api/members/activity); New team, Rename, Add a member; the invitations, Create invitation (its link copied), Copy link, Revoke | [teams](teams.md), the activity [tenancy](tenancy.md#what-the-members-are-doing) |
| /settings/organization — the organization's log retention: chosen by an admin, read by a member; the most tickets a member works at once, an admin's | [teams](teams.md) |
| /sign-in — the sign-in page: an email and a password, then back to the page the person was sent away from; Change password, the theme and Sign out in the person's menu, at the head of the sidebar | [teams](teams.md#sign-in) |
| POST /api/sign-in, DELETE /api/sign-in — a sign-in begun with its cookie, or ended; the count of wrong passwords; who a request's cookie is signed in as | [tenancy](tenancy.md#signing-in) |
| POST /api/sign-ins/local — the sign-in with no password of a person's machine (D185), from Tillerly Desktop's main process, its first call making the person; `@Online()` and the guard of the phase 2's routes; the entitlements of `GET /api/me` | [tenancy](tenancy.md#entitlements-and-the-phase-2-d185) |
| POST /api/registrations, /api/registrations/verify, /api/password-resets, /api/password-resets/use — a registration by a code sent by email, a password reset by a code | [registrations](registrations.md) |
| /password#<token> — a password link's page: whose it is (POST /api/password-links/lookup), then the new password (POST /api/password-links/use), signed in; Change password in the person's menu (POST /api/me/password); Password link in Settings › Teams › Members (POST /api/members/:id/password-link) | [teams](teams.md#password), the API [tenancy](tenancy.md#password-links) |
| /admin, /admin/organizations/:organizationId, /admin/prompt-blocks, /admin/sign-in — the super admin's control panel, an application of its own at the dashboard's origin (D178), its pages in its header: the organizations and New organization, an organization's registry with Invite, Copy link, Revoke and a person's Password link, the built-in prompt blocks with New block, Edit, Move up and down and Delete; the dashboard sends a super admin there, the panel sends anyone else to the dashboard | [teams](teams.md#the-control-panel), its application [admin](admin.md) |
| /api/platform/* — the platform's routes: the token from the server (curl), or a super admin's sign-in from the dashboard (the control panel); POST /api/platform/super-admins, the token only | [tenancy](tenancy.md#the-platform), [the control panel](tenancy.md#the-control-panel) |
| /join#<token> — an invitation's link: what it offers (POST /api/invitations/lookup), then Join with a password (POST /api/invitations/join), Join signed in (POST /api/invitations/accept), or Sign in to join | [teams](teams.md#join), the API [tenancy](tenancy.md#joining-with-a-password) |
| 'You are in no team yet' / 'Not in an organization yet' — what a member of no team, or a person of no organization, reaches (D51) | [teams](teams.md) |
| GET /api/me, /api/teams, /api/members — who is asking, the teams and the members, and the guard's access levels | [tenancy](tenancy.md) |
| Resume button (Work, a Step of the Builder) — resuming a ticket left needs_human or in_progress, Fix the build, Read the comments of an open pull request | [delivery](delivery.md) |
| the ⋯ menu of a row of Your tickets on /work: Change the status, Remove — correcting or untracking a ticket | [delivery](delivery.md) |
| pull-request-sync loop (every 2 min) — pushed → pr_open, pr_open → merged \| declined | [pull-request-follow-up](pull-request-follow-up.md) |
| review-listener loop (every 2 min) — new reviewer comments start a review session | [pull-request-follow-up](pull-request-follow-up.md) |
| answer-listener loop (every 2 min) — a comment on the tracker of a ticket whose pull request is open (D82) queues a review, or a fix of a red build; a needs_human ticket is answered on Work (D159) | [pull-request-follow-up](pull-request-follow-up.md) |
| POST /api/tickets/:id/resume — Resume, Fix the build, Read the comments: a follow-up by hand and its refusals | [pull-request-follow-up](pull-request-follow-up.md) |
| a resolver's session that stopped or failed (D159) — ask_questions, the Needs you of a stopped session on /work/:id, Answer and resume (POST /api/human-actions/:id/answers), Fix it, the run's Why it stopped | [delivery](delivery.md#a-session-that-stops), the resumption and SessionFailureListener [pull-request-follow-up](pull-request-follow-up.md#answers-on-work-and-failed-sessions-d159) |
| /plans — the list of plans, the New plan form | [plans](plans.md) |
| /plans/:id — a plan: the chat with the planner, the Tickets / ADRs / Domain / Plan tabs | [plans](plans.md) |
| PlanRunListener (RunFinished) — the planner's answer, the stored harness conversation, the next turn, lost conversations | [plans](plans.md) |
| /plans/:id → Publish / Publish changes / Publish again — starts the publisher | [plan-publishing-and-implementation](plan-publishing-and-implementation.md) |
| /plans/:id → Implement / Start ready tickets — requests implementation and starts the ready tickets | [plan-publishing-and-implementation](plan-publishing-and-implementation.md) |
| plan-implementation loop (every 30 s) — starts the published tickets whose blockers are merged | [plan-publishing-and-implementation](plan-publishing-and-implementation.md) |
| /builder, /builder/:id — the Builder tickets in the sidebar, a ticket's page: its rail, the stream of a Step, its ask card, its checks and session, the canvas in a dialog | [builder](builder.md) |
| /builder/start — Start Workflow: the tickets of your projects | [builder](builder.md) |
| GET /api/project-tickets — the tickets of the enabled projects, each read with its Tickets filter (the Builder's panel), the sites that failed named | [builder](builder.md) |
| TicketTracker, TicketTrackersService — a ticket, the tickets of a site with their sprints, an imported ticket, the latest comments, the open epics, and the account, read through the tracker of a project | [providers](providers.md) |
| POST /api/builder-tickets — Start: a ticket of the member's projects put in the Builder, with its plan | [builder](builder.md) |
| DELETE /api/builder-tickets/:id, Cancel in the menu of a ticket's page — a ticket cancelled until it is merged: its sessions, its plan, its resolvers' ticket released | [builder](builder.md) |
| BuilderEventsListener — how a domain event moves the Steps of a Builder ticket | [builder](builder.md) |
| GET /api/plans/:id/assignees, POST /api/plans/:id/reassign, Reassign on a plan or a Builder ticket — a plan moved to a colleague with everything open of it | [reassign](reassign.md) |
| GET /api/members/:id/deactivation, POST /api/members/:id/deactivate, Deactivate in the detail of Settings › Teams — a member deactivated once nothing live is theirs | [tenancy](tenancy.md#deactivation), the dialog [teams](teams.md) |
| POST /mcp — stateless streamable HTTP, relayed by a Runner: Authorization: Bearer <Runner token>, x-run-token: <run token> (D94) | [workflow-mcp](workflow-mcp.md) |
| resolver tools: claim_ticket, update_ticket, add_human_action, ask_questions, … — what a resolver may do | [workflow-mcp](workflow-mcp.md) |
| planner and publisher tools — drafts and publishing | [workflow-mcp](workflow-mcp.md) |
| the Runner's tools on 127.0.0.1:<port>/mcp — open_worktree, sync_worktree, push_branch, remove_worktree, a resolver's tickets' repositories | [runner](runner.md#the-runners-tools), their git [workspace](workspace.md#the-tickets-repositories) |
| the Runner's relay on 127.0.0.1:<port>/workflow — every session's workflow MCP server, sent on to /mcp with the Runner's token (D94) | [runner](runner.md#the-relay-of-the-workflow-mcp-server) |
| apps/api/src/app.module.ts — AppModule: every module, the global modules, the schedule module, the conditional dashboard | [api-architecture](api-architecture.md) |
| adding a module or a cross-module import — the module table, the departures from the context map, the tables written by more than one module | [api-architecture](api-architecture.md) |
| /api/* — every endpoint of the dashboard: prefix, validation per controller, error bodies | [http-edge](http-edge.md) |
| an error message shown on the dashboard — the body every refusal answers, { code, message } (with the issues of a refused body), from DomainExceptionFilter | [http-edge](http-edge.md) |
| npm run db:migrate — prisma migrate dev against the same database as the service (reset danger) | [persistence](persistence.md) |
| the PostgreSQL database (`DATABASE_URL`; npm run db:up, compose.yaml) — the tables, the enum types, the JSON columns, the hand-written rules of the migration | [persistence](persistence.md) |
| TILLERLY_PORT, TILLERLY_DATA_DIR, DATABASE_URL, TILLERLY_ENV, TILLERLY_DEV_USER_EMAIL, TILLERLY_DEV_PASSWORD, TILLERLY_PUBLIC_URL, TILLERLY_TOKEN_KEY, TILLERLY_PLATFORM_TOKEN, TILLERLY_RATE_LIMIT_* — the environment variables, `apps/api/.env`, and what each decides | [configuration-and-bootstrap](configuration-and-bootstrap.md) |
| service start (BootstrapService.onApplicationBootstrap) — what is seeded, what an upgrade changes and never changes | [configuration-and-bootstrap](configuration-and-bootstrap.md) |
| ~/.tillerly/secret.key — the AES-256-GCM key, its creation and the directory modes | [security](security.md) |
| runs/<runId>/mcp.json — credential headers and the run token in clear while a run lives | [security](security.md) |
| loop scheduler (30 s) — SchedulerService.tick | [background-work](background-work.md) |
| loops pull-request-sync, review-listener and answer-listener (2 min) — the follow-up of pushed tickets | [background-work](background-work.md) |
| loop plan-implementation (30 s) — PlanImplementationService.tick | [background-work](background-work.md) |
| loop runner-reports (5 min, on the Runner) — the harnesses checked and the plan usage read on the member's machine | [runner](runner.md) |
| loop build-sync (1 min) — the CI builds of the head commit of every open pull request | [pull-request-follow-up](pull-request-follow-up.md) |
| loop domain-events-replay (1 min) — DomainEventsService delivering the outbox again | [domain-events](domain-events.md) |
| a domain event (TicketStatusChanged, RunFinished, …) — the catalog, the append in a transaction, the delivery | [domain-events](domain-events.md) |
| RunQueueService.dispatch and onApplicationBootstrap — the coalescing dispatcher, and the runs left running followed again or marked failed at start | [background-work](background-work.md) |
| the runner process of npm run dev -w @tillerly/runner, npm run runner (`apps/runner/src/runner/main.ts`) — Not paired. To pair this Runner …, Paired with …, Connected to …, Cannot connect to …, This Runner was revoked, a job taken, its reports | [runner](runner.md) |
| loop run-files-sweep (5 min, in the Runner process) — RunFilesSweepService.sweep, the files a killed Runner left | [runner](runner.md) |
| /api/runner/* — a Runner's stream of events (SSE: job, cancel, check, usage) and its POSTs: pair, hello, harnesses, usage, accepted, logs, init, result, configuration; /api/runners/* — Settings › Runner | [runner](runner.md) |
| blocked reason '<name> has no Runner paired…' or '<name>'s Runner (<machine>) is offline…' | [runner](runner.md) |
| ~/.tillerly/runner/credentials.json — a Runner's pairing: the control plane's URL and its token | [runner](runner.md) |
| /runs/:id — a run's Cost, in dollars | [costs](costs.md) |
| RunDispatchService.finish — the stored cost and the run log's result line | [costs](costs.md) |
| claim_error_signature, report_created_ticket (MCP tools) — the triage claims an error before it files its bug, and reports the bug | [triage](triage.md) |
| list_pull_requests, get_pull_request, list_pull_request_comments (MCP tools) — the resolvers' only access to their project's code host | [providers](providers.md) |
| Test on the Jira, a Jira site, Bitbucket, GitHub or Buildkite connector — checkAccess | [providers](providers.md) |
| apps/web/src/ — where a new web file goes and what it may import | [web-architecture](web-architecture.md) |
| apps/web/tsconfig.json paths — the `@/` alias, the `@tillerly/contracts/*` alias to the API contracts (D177) and the `@tillerly/runner/protocol/*` alias to the few values of the Runner's protocol it shows | [web-architecture](web-architecture.md) |
| features/<feature>/index.ts — what one feature lets the others use | [web-architecture](web-architecture.md) |
| http.get/post/put/patch/delete — every request of the dashboard | [api-boundary](api-boundary.md) |
| an error line under a form or a page — ErrorNotice: the sentence of the refusal's code, else the API's message | [api-boundary](api-boundary.md) |
| features/<feature>/api.ts — the endpoints a feature calls, and the contract types of each | [api-boundary](api-boundary.md) |
| every page — what polls and how often (LIVE_MS, SLOW_MS, REMOTE_MS) | [server-state](server-state.md) |
| Load more — the paged lists (the tickets and the done human actions of Work, the past triages, the repositories to import) | [server-state](server-state.md) |
| any button that writes — useWrite: the key prefixes read again once it succeeds | [server-state](server-state.md) |
| status badges on every page — the tone of a state (StatusBadge); its words are the feature's label table | [design-system](design-system.md) |
| a confirmation dialog — ConfirmButton | [design-system](design-system.md) |
| loading, empty, failed and stale — Async, the four states of a query decided once | [design-system](design-system.md) |
| any word on screen — i18next: the English bundle of the feature, typed keys | [design-system](design-system.md) |
| the sidebar — navigation to every page, the Work badge | [app-shell](app-shell.md) |
| the banner above every page, for a member of a team — the blocking alerts with Fix it | [app-shell](app-shell.md) |
| an unknown URL, or a Builder ticket, plan or session URL whose id does not parse — the Page not found, inside the shell | [app-shell](app-shell.md) |
| npm run dev — the Runner built first, then the Runner (for its protocol) and the API compiled in watch mode, the API on 4100 restarted by `node --watch` when its build or the protocol's (`apps/runner/dist/protocol`) changes, Vite on 5173 with the /api proxy and wait-for-api; no Runner (the member's service, or the repository's started by hand) | [build-and-tooling](build-and-tooling.md) |
| npm run verify — the format check, the typecheck, the boundaries check (`npm run boundaries`: what each package may import of the others, and no vendor's or harness's name in the domain's code), the tests of the API, the Runner and the dashboard, and the documents check (`docs:changed`) | [build-and-tooling](build-and-tooling.md) |
| apps/api/tsconfig.json, tsconfig.build.json + nest-cli.json — the incremental build information kept inside dist/, which `nest build`'s deleteOutDir removes with it (`npm run dev` compiles with `tsc` and never cleans dist/) | [build-and-tooling](build-and-tooling.md) |
| npm test — vitest run in apps/api, then in apps/runner, then in apps/web | [testing](testing.md) |
| npm run fake -w @tillerly/fake-control-plane — the fake control plane on 127.0.0.1:4180, the example person printed; the dashboard's Vite reaches it with TILLERLY_PORT=4180, a Runner with --url | [fake-control-plane](fake-control-plane.md) |
| npm run e2e — Playwright over the API and the dashboard started on their own database and ports, the vendors faked (D131) | [testing](testing.md#the-end-to-end-tests) |
| apps/api/test/ — the API specs, one folder per module | [testing](testing.md) |
| apps/web/src/**/*.test.ts(x) — the dashboard's tests, beside the module or screen they test | [testing](testing.md) |

## Reading paths

**New to the codebase** — [CONTEXT.md](../CONTEXT.md) →
[api-architecture](api-architecture.md) → [runs](runs.md) →
[web-architecture](web-architecture.md) → [server-state](server-state.md).

**About to change what an agent does** — [runs](runs.md) →
[prompts-and-permissions](prompts-and-permissions.md) →
[workflow-mcp](workflow-mcp.md) → [harness](harness.md) →
[security](security.md).

**About to add an endpoint, or call one** — the feature's node →
[http-edge](http-edge.md) → [api-boundary](api-boundary.md) →
[server-state](server-state.md).

**About to change the schema** — [persistence](persistence.md) (start with its
gotchas) → the feature's node → [testing](testing.md).

**About to add a page or a component** — [web-architecture](web-architecture.md)
→ [design-system](design-system.md) → [app-shell](app-shell.md) →
[server-state](server-state.md).

**Something runs when it should not, or does not run** —
[background-work](background-work.md) → [runs](runs.md) → the feature's node.

**Touching credentials, child processes or anything an agent reads** —
[security](security.md) → [connectors](connectors.md) → [harness](harness.md).

**About to move code between the API and the Runner, or into the Runner's protocol** —
[CONTEXT.md](../CONTEXT.md#decisions) (D96) → [runner](runner.md) →
[harness](harness.md) → [build-and-tooling](build-and-tooling.md).

## Keeping it true

`npm run docs` checks this file against [`graph.json`](graph.json) — edge for
edge — and both against the filesystem; `npm run docs:changed` adds the rule
that **code and the nodes describing it move together**. Details in
[`README.md`](README.md#keeping-it-honest).

## Where this graph is not the authority

- **How to write code** — [`.claude/skills/nestjs-backend/`](../.claude/skills/nestjs-backend/SKILL.md)
  and [`.claude/skills/react-frontend/`](../.claude/skills/react-frontend/SKILL.md).
  That is standards; this is behaviour.
- **What the words mean, and what was decided** — [`CONTEXT.md`](../CONTEXT.md).
- **What the tool is, for the person using it** — [`README.md`](../README.md).
- **The code itself.** Every claim here points at a file. Where the two
  disagree, the file is right.
