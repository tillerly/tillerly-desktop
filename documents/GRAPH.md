# The graph

Every arrow means **"you cannot fully understand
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

**The counts, the diagram and the table of the nodes** — each node, what it owns and its main
code, by group — are generated from [`graph.json`](graph.json) (D190):
[generated/graph.md](generated/graph.md). So are each node's header, its files and its tests:
`documents/generated/<node>.md`, linked at the top of the node.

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
| Tillerly Desktop's menu in the menu bar or the tray — `npm run app -w @tillerly/desktop` from a checkout: the machine's state and the sessions it runs, Pause/Resume/Stop now (D204), with another's control plane Stop/Start/Restart, the update, Open Tillerly, Quit (D157) | [desktop](desktop.md#the-menu) |
| Tillerly Desktop's dashboard window — `tillerly-app://dashboard/`, `/api` forwarded by the main process with the desktop sign-in's token, `window.tillerlyDesktop` (the machine, the update, this machine's API's start), a `tillerly://join#…` or `password#…` link (D180) | [desktop](desktop.md#tillerly-desktops-shell-d180) |
| The machine's settings in Tillerly Desktop — the variables of the sessions, the confirmed commands, the notifications, the sandbox's folders, the CLI's path, the logs, and the pairing with another's control plane: the bridge's `changeMachine` and `actOnMachine`, confirmed in the main process, written by the Runner's `config` command (D206) | [desktop](desktop.md#settings--this-machine-d206) |
| The services of the user Tillerly Desktop writes and drives in its main process — the Runner's (`runner/main.js --service`) and the API's (`desktop/api-service.js`): install, start, stop, restart, their variables, their reports (D78, D184, D200) | [desktop](desktop.md#the-services-it-writes-d78-d157) |
| The window **Confirm on this machine**, opened by itself while a job waits for its machine to confirm a command or a command secret of its member's Policy, and **Confirmed commands** on Settings › This machine (D160) | [desktop](desktop.md#machine-confirmations-d160), [policies](policies.md#the-machine-confirmations-d160) |
| `tillerly-runner policy confirm [--secret NAME] '<command>'` — a line of the member's Policy confirmed on a machine with no Tillerly Desktop (D160); the control socket's `POST /confirmations` and `DELETE /confirmations/:id` | [policies](policies.md#the-machine-confirmations-d160), [runner](runner.md#the-control-socket-d157) |
| A notification of the system from Tillerly Desktop — "ACME-143 needs you", a build failed, a pull request opened, another agent's session failed; its click opening the dashboard — and its Notifications on Settings › This machine; GET /api/runner/notifications, the stream the application opens with the Runner's token (D158) | [desktop](desktop.md) |
| GET /api/runs/costs — the cost totals (today, 7 and 30 days, ever) of Settings › Harness | [costs](costs.md) |
| scheduler loop (30 s) — queues due automatic runs and re-dispatches waiting ones | [runs](runs.md) |
| RunQueueService enqueue* methods — how the scheduler, Run triage, the plans (turns, publish, implementation) and the follow-up listeners queue sessions | [runs](runs.md) |
| apps/api/prompts/<actor>/core.md and instructions.md — the default prompts of triage, resolver, planner, publisher, each its Core instructions and its Default instructions | [prompts-and-permissions](prompts-and-permissions.md) |
| GET and POST /api/prompts, GET, PATCH and DELETE (archive) /api/prompts/:id, PUT /api/prompts/:id/draft, POST /api/prompts/:id/versions, GET /api/prompts/:id/versions/:number, POST …/restore, PUT and DELETE /api/prompts/active/:actorType — a member's named Custom prompts of the four actors, their drafts, immutable versions and one active version per actor; GET /api/prompt-revisions/:hash — a Default prompt's part by its revision | [prompts-and-permissions](prompts-and-permissions.md#custom-prompts) |
| GET and POST /api/prompt-blocks, POST /api/prompt-blocks/:id/duplicate, PATCH and DELETE /api/prompt-blocks/:id — the Prompt Studio's library of blocks, the built-in ones and the member's own; GET and POST /api/platform/prompt-blocks, PATCH and DELETE /api/platform/prompt-blocks/:id — the built-in blocks, a super admin's | [prompts-and-permissions](prompts-and-permissions.md#prompt-blocks) |
| blocked reason 'The prompt needs these settings: …' — a placeholder without a value keeps a run queued | [prompts-and-permissions](prompts-and-permissions.md) |
| /settings/runner — Settings › This machine: the machine's state and its sessions, Pause, Revoke, its settings in Tillerly Desktop, the code a Runner printed, Pair with this code, Pair another machine | [runner](runner.md#the-page), [desktop](desktop.md#settings--this-machine-d206) |
| /settings/worktrees, /settings/worktrees/:id — the worktrees of the machine, Refresh, and the one chosen in the detail pane (Open the ticket, Delete the worktree) | [runner](runner.md#the-worktrees-d84) |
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
| pull-request-watch loop (every 2 min) — one read of each member's open pull requests per code host; its sync (pushed → pr_open, pr_open → merged \| declined) and its review listener (new reviewer comments start a review session) | [pull-request-follow-up](pull-request-follow-up.md) |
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
| loops pull-request-watch and answer-listener (2 min) — the follow-up of pushed tickets | [background-work](background-work.md) |
| loop plan-implementation (30 s) — PlanImplementationService.tick | [background-work](background-work.md) |
| loop runner-reports (5 min, on the Runner) — the harnesses checked and the plan usage read on the member's machine | [runner](runner.md) |
| loop build-sync (1 min) — the CI builds of the head commit of every open pull request | [pull-request-follow-up](pull-request-follow-up.md) |
| loop domain-events-replay (1 min) — DomainEventsService delivering the outbox again | [domain-events](domain-events.md) |
| a domain event (TicketStatusChanged, RunFinished, …) — the catalog, the append in a transaction, the delivery | [domain-events](domain-events.md) |
| Pause, Resume and Stop now… in the sidebar, on Settings › This machine and in the tray — PUT /api/me/pause | [runs](runs.md) |
| RunQueueService.dispatch and onApplicationBootstrap — the coalescing dispatcher, and the runs left running followed again or marked failed at start | [background-work](background-work.md) |
| the runner process of npm run dev -w @tillerly/runner, npm run runner (`apps/runner/src/runner/main.ts`) — Not paired. To pair this Runner …, Paired with …, Connected to …, Cannot connect to …, This Runner was revoked, a job taken, its reports | [runner](runner.md) |
| loop run-files-sweep (5 min, in the Runner process) — RunFilesSweepService.sweep, the files a killed Runner left | [runner](runner.md) |
| /api/runner/* — a Runner's stream of events (SSE: job, cancel, check, usage) and its POSTs: pair, hello, harnesses, usage, accepted, logs, init, result, configuration; /api/runners/* — Settings › This machine | [runner](runner.md) |
| blocked reason '<name>'s machine is not set up yet…' or '<name>'s machine (<machine>) is offline…' | [runner](runner.md) |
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
| any button that writes — useWrite: the effects it states (lib/query/effects.ts), the reads they make the dashboard read again once it succeeds | [server-state](server-state.md) |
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
| npm test — vitest run in apps/api, then in apps/runner, apps/desktop, packages/ui, apps/web and apps/admin | [testing](testing.md) |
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

`npm run docs:write` writes what [`graph.json`](graph.json) and the code declare into
[`generated/`](generated/graph.md) (D190); `npm run docs` refuses a generated file behind them, a
file of a node with no row and a node that does not link its generated file, and checks the
graph against the filesystem; `npm run docs:changed` adds the rule that **code and the nodes
describing it move together** — the node's prose, or what is generated of it. Details in
[`README.md`](README.md#keeping-it-honest).

## Where this graph is not the authority

- **How to write code** — [`.claude/skills/nestjs-backend/`](../.claude/skills/nestjs-backend/SKILL.md)
  and [`.claude/skills/react-frontend/`](../.claude/skills/react-frontend/SKILL.md).
  That is standards; this is behaviour.
- **What the words mean, and what was decided** — [`CONTEXT.md`](../CONTEXT.md).
- **What the tool is, for the person using it** — [`README.md`](../README.md).
- **The code itself.** Every claim here points at a file. Where the two
  disagree, the file is right.
