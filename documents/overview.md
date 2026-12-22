# Alerts

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/overview.md](generated/overview.md) (D190).

The alerts read the [Agent Runtime](../CONTEXT.md#agent-runtime) (plan usage, blocked reasons), [Integrations](../CONTEXT.md#integrations) (credentials and connectors), [Workspace](../CONTEXT.md#workspace) and [Delivery](../CONTEXT.md#delivery) (human actions), and turn what needs the member into **alerts**: "Everything the human must do for the agents to keep running, most urgent first: renew the expired or expiring credentials, log in the harness, unblock the waiting runs." There is no Overview page: the banner is where the alerts are shown. The module and the web feature keep the name `overview`, after the page they were part of.

## On the dashboard

The shell's [`AlertBanner`](../apps/web/src/app/shell/AlertBanner.tsx) ([app-shell](app-shell.md)) reads `GET /api/alerts` every 15 s (`useAlerts`, `overviewKeys.alerts`, `SLOW_MS`, [`queries.ts`](../apps/web/src/features/overview/queries.ts); `getAlerts` in [`api.ts`](../apps/web/src/features/overview/api.ts)) and, above every page, shows through [`AlertList`](../apps/web/src/features/overview/components/AlertList.tsx) the alerts `urgentAlertsOf` keeps — those whose level is not `info` ([`alert-rules.ts`](../apps/web/src/features/overview/alert-rules.ts)) — each a row across the page (`role="alert"`, D138): the glyph of its level (`ALERT_GLYPH`: an error the red square, a warning the solid dot, D139), its title in bold, its message, and **Fix it →**, a link to the alert's `link` — none while that page is the one shown (`leadsElsewhere`, the tenant left out): on a connector's own panel its alert's Fix it would lead nowhere, from another connector's it leads there. The sections of Settings in the sidebar read the same alerts to mark the one an alert leads to ([app-shell](app-shell.md#settings)). Two alerts are told apart by their title and message (`alertKeyOf`). With no urgent alert, or before the alerts are read, or when they cannot be, the banner says nothing. The `info` alerts are shown nowhere: the checklist of Settings ([app-shell](app-shell.md)) says what the first start needs instead.

Every word is the API's but **Fix it**, in the `overview` namespace of the bundle ([`en/overview.ts`](../apps/web/src/lib/i18n/en/overview.ts)). The feature has no write; every write that changes an alert states an effect that reads `overviewKeys.all` again (`session`, `ticket`, `project`, `connector`, `harness`, `humanAction`, `runner`, `settings` of [`effects.ts`](../apps/web/src/lib/query/effects.ts), D197), the keys being [`lib/query/keys/overview.ts`](../apps/web/src/lib/query/keys/overview.ts)'s. The barrel ([`index.ts`](../apps/web/src/features/overview/index.ts)) exports `ALERT_GLYPH`, `urgentAlertsOf`, `useAlerts` and `AlertList` (`{ alerts: readonly Alert[] }`).

## The API

The alerts are of the organization of the member looking: its enabled projects, its open human actions, its waiting runs ([tenancy](tenancy.md#the-reads-of-a-tenant)).

[`overview.controller.ts`](../apps/api/src/overview/overview.controller.ts), under `/api`. The controller only delegates: every fact is asked of the service of the module that owns it, never read from another module's table. `OverviewModule` imports `HarnessesModule`, `RunsModule`, `RunnersModule`, `CredentialsModule`, `WorkModule` and `ProjectsModule` (`SettingsService` and the connectors, `ConnectorsModule.forPlugins`, are global), and provides `AlertsService` with `AlertRulesUtils`, `UsageAlertsUtils` and `WaitingReasonsUtils`.

| Endpoint | What it does | Answers |
| --- | --- | --- |
| `GET /api/alerts` | `AlertsService.list(member)`: the alerts of the member who asks | `Alert[]`: `{ level: 'error' \| 'warning' \| 'info', title, message, link }` |

No refusal of its own (no input); the member guard's apply, the route being one of the work ([tenancy](tenancy.md)): `403 NOT_A_MEMBER`, and `403 NOT_IN_A_TEAM` for a member of no team (D51), whom the shell does not ask (`BANNER_OF`, [app-shell](app-shell.md)). No background loop and no event of its own: the plan usage it reads is the one the members' Runners send ([harness](harness.md#plan-usage)). There is no `GET /api/overview`: the cost totals are read from `GET /api/runs/costs` ([costs](costs.md)).

**Read, not owned**: [`harnesses.service.ts`](../apps/api/src/harnesses/harnesses.service.ts) (`selectedView`), [`harness-usage.service.ts`](../apps/api/src/harnesses/harness-usage.service.ts) (`get`), [`credentials.service.ts`](../apps/api/src/credentials/credentials.service.ts) (`withOwners`), [`credential-expiry.utils.ts`](../apps/api/src/credentials/utils/credential-expiry.utils.ts) (`of`, `formatDay`, `daysLeftWords`), [`connectors.service.ts`](../apps/api/src/connectors/connectors.service.ts) (`list`), [`runs.service.ts`](../apps/api/src/runs/views/runs.service.ts) (`waitingReasons`), [`settings.service.ts`](../apps/api/src/settings/settings.service.ts) (`getWorkspace`), [`projects.service.ts`](../apps/api/src/projects/projects.service.ts) (`countEnabled`), [`human-actions.service.ts`](../apps/api/src/work/human-actions/human-actions.service.ts) (`countOpen`).

## Every alert

`AlertsService.list(viewer)` ([`alerts.service.ts`](../apps/api/src/overview/alerts.service.ts)) gathers the facts of each group from its owner's service and turns them into alerts with `AlertRulesUtils` ([`alert-rules.utils.ts`](../apps/api/src/overview/utils/alert-rules.utils.ts)) and `UsageAlertsUtils`. It concatenates five groups, in this order, then sorts them by level (`LEVEL_ORDER`: `error`, `warning`, `info`; the sort is stable, so the group order holds within a level, and within a group the order its owner answers). Every link is one of `ALERT_LINKS` (`overview.constants.ts`): the pages of the configuration are under `/settings/`, and the web's paths of those pages are read from it.

### Harness

From `HarnessesService.selectedView(viewer)` and `HarnessUsageService.get(harnessId, viewer)`, in `AlertsService`: the harness the viewer runs on as the Harness page shows it — its health from their Runner's report, their API key and their default model ([harness](harness.md#readiness)) — and their usage view, which an API key leaves without windows (D44):

| Condition | Level | Title | Message | Link |
| --- | --- | --- | --- | --- |
| no harness at all: the catalogue has not even its default one (a member who selected none runs on the default one) | error | No harness | Choose the harness the agents run on | `/settings/harness` |
| its health is `error` (not `unknown`: never checked raises nothing) | error | `<harness>` is not ready | its status message, else "Check it on the Harness page" | `/settings/harness` |
| otherwise, one per window of the last plan usage reading at 100 % or more | error | `<harness>`: `<window>` limit reached | The sessions of the agents fail until it resets `<when>` | `/settings/harness` |
| otherwise, one per window at 90 % or more (`USAGE_WARNING_PERCENT`, `overview.constants.ts`) | warning | `<harness>`: `<window>` at `<percent>`% | At 100% the sessions of the agents fail until it resets `<when>` | `/settings/harness` |

The usage alerts come from `UsageAlertsUtils.alertsOf` ([`usage-alerts.utils.ts`](../apps/api/src/overview/utils/usage-alerts.utils.ts)); "it resets" has no time when the window gives none. They read the windows of `HarnessUsageService.get(harnessId, viewer)`, the usage view built from the last reading the member's Runner sent, kept in memory ([harness](harness.md#plan-usage)). This is the **plan usage reading** policy of [CONTEXT](../CONTEXT.md#policies): "From 90% of a limit the alert banner warns, at 100% it says that the sessions fail until the reset."

### Credentials

For every credential of the member who asks (of their connectors, used or not, D30, and their key of the harness while the harness chosen signs in with it — `harnessKeyInUse`, `KEY_IN_USE` by its sign-in: kept with the account's login, the key stops nothing and is said nowhere), from `CredentialsService.withOwners(member)`, by `AlertRulesUtils.credentialAlerts`. `<owner>` is the connector's or the harness's name, else "A"; the link is the connector's own panel (`/settings/connectors/<id>`, `OwnedCredential.connectorId`), and `/settings/harness` for a credential owned by no connector — a harness's, since a credential has exactly one owner (`credentials_of_one_owner`, a `CHECK` of PostgreSQL). The expiry is `CredentialExpiryUtils.of` ([connectors](connectors.md)).

| Condition | Level | Title | Message |
| --- | --- | --- | --- |
| expired (it has a date, and the date is not after now) — and then nothing else for it | error | `<owner>` credential expired | It expired on `<1 Jan 2020>`: create a new token and save it here |
| refused (`status: 'error'`) | error | `<owner>` credential refused | its status message, else "Renew it" |
| expiring (within `EXPIRING_WITHIN_DAYS`, 14 days) | warning | `<owner>` credential expires in `<N>` days ("in 1 day", "today" on its last valid day: `CredentialExpiryUtils.daysLeftWords`) | It expires on `<1 Jan 2020>`: renew it before then, or the agents stop |

A refused credential that is also expiring gives both alerts. The expiry states are those of [connectors](connectors.md).

### Connectors

For every connector of `ConnectorsService.list(viewer)` — the order of the Connectors page, built-in first, then by name — whose `usedBy` is not empty (some project chose it in a role, [connectors](connectors.md)), by `AlertRulesUtils.connectorAlerts`:

| Condition | Level | Title | Message | Link |
| --- | --- | --- | --- | --- |
| credential mode and no credential | warning | `<name>` not connected | The agents need it: add its credential | its own panel, `/settings/connectors/<id>` |
| else, the connector's status is `error` and its credential is not refused | warning | `<name>` has a problem | its status message, else "Check it" | its own panel, `/settings/connectors/<id>` |

A Jira connector a project chose for its Tickets is in its `usedBy`: a missing credential is a connector alert. Atlassian, reached through a project's Tickets on Jira, is in `usedBy` only for a project that chose it for its Documentation ([connectors](connectors.md)).

### Runs

One alert per distinct blocked reason among the viewer's own queued runs that have one (`RunQueriesService.waitingReasons(viewer)`, counted by `AlertRulesUtils.runAlerts`; a colleague's session waits on what only they unblock, D70). **A wait for the viewer's Runner is said live** ([`WaitingReasonsUtils`](../apps/api/src/overview/utils/waiting-reasons.utils.ts)): each waiting run carries its code (`runs.blocked_code`), and a run coded `runner_connecting`, `runner_offline` or `runner_not_paired` says the viewer's Runner's wait now (`RunnersService.waitOf`, the rule of [runner](runner.md#pairing-d54-d75)) — none once it is connected —, so the alert changes with the sidebar at the same reading, and names the viewer's machine, never the Runner (D205); any other wait, and one stored before its code was, says its stored sentence:

| Condition | Level | Title | Message | Link |
| --- | --- | --- | --- | --- |
| queued runs blocked by the same reason | error | 1 session waiting / `<N>` sessions waiting | the [blocked reason](../CONTEXT.md#agent-runtime), which says where its cause is fixed | by the wait's code (D150, `WAIT_LINKS`): Settings › This machine for a wait the machine's state says — offline, connecting, never paired —; `/settings` for any other (`ALERT_LINKS.settings`) |

**The sessions the viewer's pause holds are one alert of their own** (D204): while they are paused now, the
runs coded for their Runner or for the pause say no reason (`WaitingReasonsUtils.pausedCountOf`), and
`AlertRulesUtils.pauseAlerts` says how many wait, with `action: 'resume'`: the row's **Resume** in place of
**Fix it** (`AlertList`). With none waiting there is no alert: the sidebar says the pause.

| Condition | Level | Title | Message | Link |
| --- | --- | --- | --- | --- |
| runs the pause holds | warning | Your machine is paused | 1 session waits / `<N>` sessions wait until you resume it | `/settings/runner`, `action: 'resume'` |

### Work

From the viewer's repositories folder and where their projects come from (D45, `SettingsService.getWorkspace(viewer)`), `ProjectQueriesService.countEnabled(viewer)` and `HumanActionsService.countOpen(viewer)`, read at once, by `AlertRulesUtils.workAlerts`:

| Condition | Level | Title | Message | Link |
| --- | --- | --- | --- | --- |
| projects from a folder, and none set | info | No repositories folder | Set the folder that holds your repositories | `/settings/projects` |
| else, no enabled project | info | No project enabled | Choose the repositories the agents work on | `/settings/projects` |
| open human actions | info | `<N>` items need you | Pull requests to open, comments to answer, decisions to take | `/work` |

## The rules

- **An alert is computed, never stored**: every call of `GET /api/alerts` reads the current rows; nothing marks an alert as seen or dismissed.
- **Most urgent first**: `LEVEL_ORDER` (`error` 0, `warning` 1, `info` 2).
- **An expired credential hides its other alerts**; a not-ready harness hides the usage alerts; a missing folder hides "No project enabled" — never for who takes their projects from the code host (D83), who needs no folder.
- **A connector problem is not repeated for a refused credential**: the connector warning is skipped when its credential is refused, which the credential alert already says.
- **Within a level, the order is the groups' and their owners'**: the harness first, then the credentials, the connectors in the order of the Connectors page (built-in first, then by name), the runs, the work.

## Gotchas

- **No usage alert right after a start.** The usage view is built from the readings kept in memory, which the members' Runners send after each hello and every 5 minutes. After a restart of the API, the banner says nothing about a member's plan usage until their Runner is back and has read it.
- **The `info` alerts reach nobody.** No page lists them; the checklist of Settings says what the first start needs instead, from the views it reads, not from them.
- **A credential alert does not mean a run needs it.** Credential alerts cover every stored credential, used or not; connector alerts cover only the connectors some project chose in a role (`usedBy`).
- **Run alerts group by the exact text** of the blocked reason: two reasons that differ by a date are two alerts.

## Against the standards

**The contract is not complete**
- `UsageAlert.level` is a union written inline (`'error' | 'warning'`, `overview.interface.ts`), beside `alertLevelSchema` of `overview.validators.ts`, whose `z.infer` `AlertLevel` is → a schema derived from `alertLevelSchema` (`alertLevelSchema.exclude(['info'])`), its type `z.infer` of it.

**Branching left in the service and the utils**
- `AlertsService.harnessAlerts` keeps two `if`s (no harness, harness not ready) in the service; `AlertRulesUtils.credentialAlerts` branches on the expiry state, `connectorAlerts` is three `if`s, `workAlerts` a nested ternary, `UsageAlertsUtils.alertsOf` two `if`s on the percent → per group, a table of alert rules (`{ holds(facts), alert(facts) }`), the harness's facts gathered before its rules, each table unit-tested like `alertsOf`.

**Hand-written plurals**
- "1 session waiting" / "N sessions waiting" (`runAlerts`) and "1 session waits" / "N sessions wait" (`pauseAlerts`) in `AlertRulesUtils`, "in 1 day" / "in N days" of a near expiry in `CredentialExpiryUtils.daysLeftWords` (a table of its own, [connectors](connectors.md)), and "`<N>` items need you" has none ("1 items need you") → one plural helper for the words the API composes.

**Aggregate in the database**
- `RunViewsRepository.waitingReasons` loads the reason of every blocked run, and `AlertRulesUtils.runAlerts` counts each reason by filtering the whole list again → `groupBy` on `blockedReason` in the run repository, answering each reason with its count.

**Reads repeated**
- `harnessAlerts` reads the selected harness (`HarnessesService.selectedView`), then `HarnessUsageService.get` reads it again (`findMachine`) for its usage view → the usage view asked of the harness already read.

## Tests

`UsageAlertsUtils.alertsOf` is tested in a spec of the harness, [`claude-usage.spec.ts`](../apps/api/test/harnesses/claude-usage.spec.ts), built with `new`: a window at 92 % warns with its reset time, one at 100 % errs with "it resets" and no time, one at 40 % says nothing (the rest of the file is [harness](harness.md)'s). `AlertsService` is tested with `new` over stand-ins of its sources. `AlertRulesUtils.workAlerts` has its own, [`work-alerts.spec.ts`](../apps/api/test/overview/work-alerts.spec.ts): the folder asked only of who lists projects from one. [`credential-alerts.spec.ts`](../apps/api/test/overview/credential-alerts.spec.ts) proves `credentialAlerts` and `connectorAlerts`: a near expiry said in whole days, "in 7 days" then "today" on its last day, and each alert's Fix it — a connector's credential's, a connector not connected and one with a problem on its own panel, a credential owned by no connector, a harness's, on the Harness page. The banner is tested by the shell ([`AlertBanner.test.tsx`](../apps/web/src/app/shell/AlertBanner.test.tsx), [app-shell](app-shell.md)).

Not tested: the rest of `AlertRulesUtils`, a pure util — a credential refused, an expired one that says only that, a connector no project uses, `runAlerts` and `pauseAlerts` with their plurals; `AlertsService` beyond the harness's alerts (the group order, the level sort, the other links).

Every spec, what it proves and its describes: [generated/overview.md](generated/overview.md#tests).
