# Connectors

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/connectors.md](generated/connectors.md) (D190).

A **connector** is a service the agents use (Atlassian, Datadog, Slack, Bitbucket, a custom MCP server) or the service itself uses for them (Bitbucket, GitHub, the **Jira connector**, a **Jira site** a human adds for another site of Jira). Each one is either **authorized in the harness** (the harness holds the login, the service stores nothing) or uses a **credential** stored here, encrypted. This is the [Integrations](../CONTEXT.md#integrations) context; its aggregate rules ("at most one credential per connector, and one per harness", "a secret is never returned by the API once stored", "a credential refused by its service blocks runs until a new test succeeds") are in [Aggregates and invariants](../CONTEXT.md#aggregates-and-invariants). The `HarnessServersReported` [domain event](../CONTEXT.md#domain-events) lands here, as a direct call of the run dispatch ([below](#harnessserversreported)).

The HTTP clients that use the Bitbucket, GitHub, Jira and Buildkite credentials are described in [providers](providers.md). The encryption itself (`CryptoService`, `SecretBoxUtils`, `secret.key`) is in [security](security.md).

## Connectors

A row of `connectors` ([`schema.prisma`](../apps/api/prisma/schema.prisma)): its member's (`tenant_id`, `member_id`, D30, [tenancy](tenancy.md#the-owner-of-a-row): `POST /api/connectors` names the member who adds it), `key` (unique per member, `(member_id, key)`: every member has their own built-in connectors), `name`, `description`, `kind`, `authMode`, `authScheme`, `url`, `harnessServerName`, `tracker`, `builtIn`, and the outcome of the last check (`status`, `statusMessage`, `checkedAt`). The enums are zod enums of [`connectors.validators.ts`](../apps/api/src/connectors/connectors.validators.ts) (`connectorKindSchema`, `connectorAuthModeSchema`, `authSchemeSchema`, `ticketTrackerSchema`) and `healthStatusSchema` of `common/`.

| Field | Values | Meaning (from the schema comments and the service) |
| --- | --- | --- |
| `kind` | `mcp` | An MCP server the agent calls. |
| | `api` | An HTTP API this service calls for the agent (Bitbucket) or for the dashboard and the Builder (Jira, and every Jira site). It never enters a run's MCP config. |
| `authMode` | `harness` | Authorized inside the harness, on a server its sessions load: for Claude Code a claude.ai connector, never a server of `claude mcp add`, which no session loads (D182). |
| | `credential` | A credential stored here. |
| `authScheme` | `basic`, `bearer`, `key_pair` (two keys, an API key and an application key) | How the stored secret becomes HTTP headers (`AuthHeadersUtils`, [`auth-headers.utils.ts`](../apps/api/src/connectors/utils/auth-headers.utils.ts)). |
| `tracker` | `jira`, or `null` | A **site of a ticket tracker**: it fills the **Tickets** role, and the projects that choose it are read with its credential ([below](#sites-of-a-ticket-tracker)). `null`: not a tracker. A value the code no longer reads is read as `null` (`storedTrackerSchema` of [`trackers.validators.ts`](../apps/api/src/connectors/trackers/trackers.validators.ts), which every mapper of a stored tracker parses with: the connectors', the projects', the tickets'). |
| `status` | `unknown`, `ok`, `error` | The connector's health: the last **Test**, or what the harness reported at the start of a run. |

### The built-in connectors

Created at every start, for every member, by `ConnectorsService.ensureDefaults(owners)` (called by the bootstrap with `MembersService.owners()`, [configuration-and-bootstrap](configuration-and-bootstrap.md)) from the **catalogue** — the connectors of the plug-ins, in the order of their list ([below](#plug-ins-one-folder-per-vendor)), provided under `CONNECTOR_CATALOGUE` —, through `ConnectorRepository.ensureDefault`: created with `builtIn: true`; an existing row only gets `builtIn: true`, its `kind`, its `tracker` and its `description` forced back to the code's (the dashboard never edits a built-in's description, so a better sentence reaches every installation at its next start), so the member's URL, auth mode and server name survive a restart. Then `ConnectorRepository.removeRetiredDefaults(owner, keys)` deletes, in one statement, the member's built-in rows whose key the catalogue no longer has — with their credential and policy rules, which cascade — and answers the keys of those it kept because a project still uses them (the foreign key restricts that delete), each logged as a warning (D167). A key the catalogue drops is so gone at the next start, whatever ran before: a built-in row its migration deletes (`buildkite-mcp`'s, D163) is created again by an API still running older code, and a tool allowed on it from the Policies page then blocks every resolver's run with "Buildkite MCP has no credential" — until the next start of the current code removes it. `minimumTools` is the catalogue's only, never a column: `ensureDefault` leaves it out of the row, and the test of an MCP server reads it from the catalogue by key. Each row is a `CatalogueConnector`: the `defaults` ensured (`ConnectorDefaults`), its `guidance` for the dashboard ([below](#the-page)), and its `group`: where Settings › Connectors lists it — `jira` in `tickets`, `bitbucket` and `github` in `code_host`, `buildkite` in `ci`, `datadog` in `logs`, `atlassian` in `documentation`, `slack` in `other` (`connectorGroupSchema`, the order `CONNECTOR_GROUPS` of [`connectors.constants.ts`](../apps/api/src/connectors/connectors.constants.ts)). `ConnectorCatalogueUtils.groupOf(key, tracker)` answers it, a connector a human added `tickets` when it is a site of a tracker, else `other` (`CUSTOM_CONNECTOR_GROUP`); `ConnectorView.group` carries it. The keys and rows are pinned by [`connector-plugins.spec.ts`](../apps/api/test/connectors/connector-plugins.spec.ts): GitHub's after Jira's. Every built-in has `tracker: null` but `jira`, the default site of Jira (`tracker: 'jira'`).

| Key | Kind | Starts as | Scheme | URL | Harness server name | Role it fills / who uses it |
| --- | --- | --- | --- | --- | --- | --- |
| `atlassian` | mcp | credential (D182; an older row made as `harness` keeps it) | basic | `https://mcp.atlassian.com/v2/mcp` | — | **Documentation**; and the MCP server the agents reach a project's **Tickets** on Jira through |
| `datadog` | mcp | harness | key_pair | `https://mcp.datadoghq.eu/api/unstable/mcp-server/mcp` | `claude_ai_Datadog` | **Logs** |
| `slack` | mcp | harness | bearer | `https://mcp.slack.com/mcp` | `claude_ai_Slack` | none: integrated in no role, so no agent reaches it |
| `bitbucket` | api | credential | basic | `https://api.bitbucket.org/2.0` | — | the code host: the resolvers' sessions wait for its credential (`CODE_HOST_ACTORS`, [actors](actors.md)) |
| `github` | api | credential | bearer | `https://api.github.com` | — | the code host of the projects on github.com, the CI of their pull requests, GitHub Actions, and the **Tickets** of those on GitHub Issues (D129: `tracker: 'github'`, a tracker's site whose project key is an Issues repository, `ticketsKey: 'repository'`): one fine-grained token of one owner — Contents, Metadata, Pull requests and Actions read, Issues read and write (its card's help `help.credential.github`) —, which the agents' MCP server is sent too (`agentMcp`, below); the resolvers' sessions of a project on GitHub wait for its credential |
| `gitlab` | api | credential | bearer | `https://gitlab.com/api/v4` | — | the code host of the projects on gitlab.com (D162, [providers](providers.md#gitlabclient)), and the **Tickets** of those on GitLab's issues ([providers](providers.md#gitlabissuesclient)), and the CI of their merge requests, GitLab CI: a fine-grained token, read-only for this service, Read, Create and Update on Work Item and Execute on MCP tool for the agents, who reach GitLab's MCP server (`agentMcp`, `GITLAB_MCP`: `/mcp` under the card's URL, `core,work_items,ci`, D166) with it — its help is the token's steps, in the words of GitLab's token page; a tracker's site (`tracker: 'gitlab'`), its project key an **Issues project** (`ticketsKey: 'projectPath'`) |
| `buildkite` | api | credential | bearer | none: set to `https://api.buildkite.com/v2/organizations/<slug>`, which names the organization | — | the build sync ([pull-request-follow-up](pull-request-follow-up.md)), and a Fix the build session reading a red build's logs over REST through `BuildkiteLogReader` (D163, its token carrying `read_builds` and `read_build_logs`; [providers](providers.md#ciprovider-buildkiteclient-githubactionsclient-and-gitlabpipelinesclient)). The `buildkite-mcp` connector was removed (D163): a migration deletes its seeded rows and credentials, and it is seeded no more |
| `jira` | api | credential | basic | none: its **Site URL**, which the member sets | — | **Tickets**, on its site, like every Jira site |

No connector is chosen per agent: a project chooses its connectors **by role**, each among the connectors the code integrates for that role ([workspace](workspace.md)), and a session reaches the connectors of the projects it works on, with the tools of its agent's access to each role ([prompts-and-permissions](prompts-and-permissions.md)). A custom MCP server added here fills no role, and no agent reaches it until the code integrates it.

### Plug-ins: one folder per vendor

Every vendor is a **plug-in** (D100) of its **provider**, the company of its account (D130): one `providers/<vendor>/<vendor>.plugin.ts` per provider — Atlassian's brings its MCP server, Bitbucket and Jira; GitHub's its code host; Buildkite's its CI and its MCP server; Datadog's and Slack's their MCP servers ([providers](providers.md#the-hexagon-d130)) — exporting a `ConnectorPlugin` ([`connector-plugin.interface.ts`](../apps/api/src/connectors/connector-plugin.interface.ts)) — its catalogue rows, its integrations (each naming its guide), its providers, and its adapters by port. [`providers/providers.ts`](../apps/api/src/providers/providers.ts) holds the explicit list, never discovered: Atlassian, GitHub, Datadog, Slack, Buildkite, the catalogue's order. The AppModule, the composition root and the only file of the domain that imports the list (`npm run boundaries`), imports `ConnectorsModule.forPlugins(CONNECTOR_PLUGINS)` once; the module is **global**, so the modules that read a port or the connectors import nothing. `forPlugins` provides the core (the services, the mapper, the utils — `VendorFailureSentencesUtils` among them, which every provider's client reads —, the repository, `VendorConnections`), every plug-in's providers — each provider's failure strategy among them (D196) —, and builds `CODE_HOSTS`, `TICKET_TRACKERS`, `CI_PROVIDERS`, `CONNECTOR_CATALOGUE` and `CONNECTOR_INTEGRATIONS` from the list. It imports `CredentialsModule` and `HarnessesModule`, and exports `ConnectorsService`, `RunConnectorsService`, `ConnectorHealthService`, `CodeHostsService`, `TicketTrackersService`, `TrackerSprintsUtils`, `IntegrationsUtils`, `ConnectorToolsService` and `ConnectorNamesUtils` (for [policies](policies.md), D155) and `CI_PROVIDERS` — no client: every caller outside the module reads a port. `ConnectorPlugin` is not a contract file: it names classes. A new provider is its folder, one line in the list, a guide, and its words in the dashboard's bundle (a help key in the contract's unions, below).

```mermaid
classDiagram
  class ConnectorPlugin {
    <<interface>>
    connectors: CatalogueConnector[]
    integrations: Integration[]
    providers: Provider[]
    codeHosts: Type~CodeHost~[]
    ticketTrackers: Type~TicketTracker~[]
    ciProviders: Type~CiProvider~[]
  }
  class ConnectorsModule {
    +forPlugins(plugins) DynamicModule
  }
  class CodeHost {
    <<port>>
    connectorKey
    name
    refusedStatuses
    checkAccess()
    pullRequestUrl()
    pullRequestCreateUrl()
  }
  class TicketTracker {
    <<port>>
    kind
    refusedStatuses
    checkAccess()
    ticketUrlTemplate(siteUrl)
  }
  class CiProvider {
    <<port>>
    connectorKey
    refusedStatuses
    checkAccess()
    buildsOf()
  }
  class Registry~T~ {
    has(key) find(key) get(key) all()
  }
  ConnectorsModule ..> ConnectorPlugin : CONNECTOR_PLUGINS, explicit list
  ConnectorPlugin ..> CodeHost : codeHosts → CODE_HOSTS
  ConnectorPlugin ..> TicketTracker : ticketTrackers → TICKET_TRACKERS
  ConnectorPlugin ..> CiProvider : ciProviders → CI_PROVIDERS
  BitbucketClient --|> CodeHost
  JiraClient --|> TicketTracker
  BuildkiteClient --|> CiProvider
  TicketTrackersService --> Registry~T~ : trackers by kind
  ConnectorProbesService ..> CodeHost : checks by connector key
  ConnectorProbesService ..> CiProvider : checks by connector key
  ConnectorProbesService ..> TicketTracker : checks a site
```

### The families of the module

The module is a root with five families, each a sub-folder with its own contract files (`<family>/<family>.interface.ts`, `.types.ts`, `.validators.ts`, `.errors.ts`, `.constants.ts`, the ones it has); the vendors' adapters are outside it, in `providers/` (D130, [providers](providers.md#the-hexagon-d130)). The root keeps what the module as a whole answers: the connectors and their views, the records, the catalogue, a run's connectors, `VendorError` and `AuthHeadersUtils` (which `VendorConnections` and a run's MCP servers share). `vendors/` is what the domain offers the providers: `VendorConnections`, `VendorHttpUtils` (the one JSON request of the clients, and of the MCP probe) and `VendorFailureSentencesUtils` (how a connection fails, in the sentences of each provider's failure strategy, D196). The plug-in list stays explicit ([`providers/providers.ts`](../apps/api/src/providers/providers.ts)).

```mermaid
flowchart TB
  subgraph root["connectors/ (the root)"]
    CS["ConnectorsService<br/>CRUD, credentials, views, ensureDefaults"]
    RC["RunConnectorsService<br/>resolveForRun"]
    CH["ConnectorHealthService<br/>recordHarnessServers"]
    Repo["ConnectorRepository · ConnectorMapper · prisma/"]
    Integrations["integrations/"]
  end
  subgraph vendors["vendors/"]
    VC["VendorConnections port · StoredVendorConnections<br/>VendorHttpUtils · VendorFailureSentencesUtils"]
  end
  subgraph probes["probes/"]
    CP["ConnectorProbesService<br/>check, the probes"]
    MCP["McpProbeClient · McpVerdictsUtils"]
  end
  subgraph codehosts["code-hosts/"]
    CHost["CodeHost port · CodeHostsService"]
  end
  subgraph trackers["trackers/"]
    TT["TicketTracker port · TicketTrackersService<br/>TrackerSitesUtils · TrackerSprintsUtils"]
  end
  subgraph ci["ci/"]
    CI["CiProvider port"]
  end
  subgraph providers["providers/ (outside the module, D130)"]
    Plugins["providers.ts"]
    BB["atlassian/code-host/"]
    Jira["atlassian/tracker/"]
    BK["buildkite/ci/"]
  end
  CS --> CP
  CS --> TT
  CP --> CHost
  CP --> TT
  CP --> CI
  CP --> MCP
  BB -. implements .-> CHost
  Jira -. implements .-> TT
  BK -. implements .-> CI
  Plugins --> BB
  Plugins --> Jira
  Plugins --> BK
  BB --> VC
  Jira --> VC
  BK --> VC
```

| Family | Holds | Its contract |
| --- | --- | --- |
| the root | the connectors (`ConnectorsService`), a run's connectors (`RunConnectorsService`), their health from a run (`ConnectorHealthService`), the repository and mapper, the catalogue (`ConnectorCatalogueUtils`), `integrations/` | `connectors.*`: `ConnectorView`, the records, `ConnectorDefaults`, `RunConnectors`, the bodies, `VendorError`, `CONNECTOR_CATALOGUE`, `VENDOR_TIMEOUT_MS`, `REFUSED_STATUSES` |
| `probes/` | the connection test (`ConnectorProbesService`), `McpProbeClient`, the outcomes of an MCP server's test (`McpVerdictsUtils`), the check of an API's agents' MCP server (`AgentMcpCheckUtils`, `AgentMcpCheckFailed`, D166); a connector's tools read live for Policies' picker, writing nothing (`ConnectorToolsService`, `ToolListingUtils`, D155: [policies](policies.md)) | `probes.interface.ts` (`ApiCheck`, `ProbeOutcome`, `McpProbeResult`, the verdicts), `probes.constants.ts` (`MCP_PROBE_TIMEOUT_MS`) |
| `vendors/` | what the domain offers the providers (D130): `VendorConnections` and `StoredVendorConnections`, `VendorHttpUtils`, `VendorFailureSentencesUtils` (D196) | `vendors.interface.ts` (`VendorConnection`, `VendorConnectionFailures`, `VendorFailureSentences`, `VendorFailureStrategy`, `VendorConnectorPresence`, `VendorSiteQuery`, `ClientConnection`, `VendorFailures`, `VendorRequest`, `VendorJsonAnswer` — a body with its answer's headers —, `VendorTextRequest` and `VendorTextResponse`, the tail of a text and its whole size), `vendors.constants.ts` (a Content-Range's total, the bytes inside a UTF-8 character, the words of a credential `VENDOR_TOKEN` and `VENDOR_CREDENTIAL`) |
| `code-hosts/` | the `CodeHost` port, `CodeHostsService` | `code-hosts.interface.ts` (`PullRequest`, `CodeHostRepository`, `BranchRef` and the rest), `.errors.ts` (`CodeHostError`), `.constants.ts` (`CODE_HOSTS`, `CODE_HOST_REPOSITORY_PAGE`) |
| `trackers/` | the `TicketTracker` port, `TicketTrackersService`, `TrackerSitesUtils`, `TrackerSprintsUtils` | `trackers.validators.ts` (`ticketTrackerSchema`, `storedTrackerSchema` and the states), `.types.ts` (`TrackerKind`), `.interface.ts` (`TrackerTicket` and the rest), `.errors.ts` (`TrackerError`, `NoTicketTracker`, `TicketSiteNotSet`, `TrackerAdapterMissing`, `TrackerUnknown`), `.constants.ts` (`TICKET_TRACKERS`, `TRACKER_MAX_TICKETS`, `TRACKER_MAX_EPICS`, `TICKET_KEY_SLOT`) |
| `ci/` | the `CiProvider` port, `CiProvidersService` | `ci.validators.ts` (`buildStateSchema`), `.types.ts` (`BuildState`), `.interface.ts` (`CiBuild`, `CiBuildsQuery`, `CiMcp`), `.errors.ts` (`CiError`), `.constants.ts` (`CI_PROVIDERS`) |

### Integrations

An **integration** is the code's: for a connector, the role it fills, the MCP connector the agents reach it through, its tools by access, and the guide its prompts read. The plug-ins bring them (`ConnectorPlugin.integrations`: Jira's `JIRA_TICKETS`, Atlassian's `CONFLUENCE_DOCUMENTATION`, Datadog's `DATADOG_LOGS`, in their `<vendor>.constants.ts`), provided under `CONNECTOR_INTEGRATIONS`, one row per role filled:

| Role | Fills it | Agents reach it through | Read tools | Write tools | Guide |
| --- | --- | --- | --- | --- | --- |
| `tickets` | every connector with `tracker: 'github'` (the built-in `github`) | `github` itself: GitHub's MCP server with the card's token | `get_me`, `issue_read`, `list_issues`, `search_issues`, `list_issue_types`, `list_issue_fields`, `get_label` | `issue_write`, `add_issue_comment`, `update_issue_comment`, `sub_issue_write` | [`github.md`](../apps/api/src/providers/github/prompts/github.md) |
| `tickets` | every connector with `tracker: 'gitlab'` (the built-in `gitlab`) | `gitlab` itself: GitLab's MCP server with the card's token | `get_user`, `get_work_item`, `list_work_items`, `get_work_item_types`, `search_labels`, `list_milestones` | `save_work_item`, `save_note`, `link_work_items` | [`gitlab.md`](../apps/api/src/providers/gitlab/prompts/gitlab.md) |
| `tickets` | every connector with `tracker: 'jira'` (the built-in `jira` and every Jira site) | `atlassian` | the Atlassian read tools (`getAccessibleAtlassianResources`, `atlassianUserInfo`, `discover`, `executeRead`, `getContentFormatGuide`, `search`) and Jira's search, issue, issue types, link types and transitions | create, edit, transition, comment, link | [`prompts/guides/jira.md`](../apps/api/src/providers/atlassian/prompts/jira.md) |
| `documentation` | `atlassian` | `atlassian` | the Atlassian read tools and Confluence's content, search, page, descendants, CQL | create and update Confluence content and pages, and `executeWrite` | [`confluence.md`](../apps/api/src/providers/atlassian/prompts/confluence.md) |
| `logs` | `datadog` | `datadog` | the ten Datadog read tools the triage had (skills, logs, error tracking, spans, traces, entities) | none | [`datadog.md`](../apps/api/src/providers/datadog/prompts/datadog.md) |

- `executeWrite` runs any operation `discover` finds, on Jira as on Confluence: it is a write of the documentation only, so an agent that writes tickets but not the documentation (the triage, a resolver) never gets it.
- `ACCESS_GRANTS`: write access grants the read tools too.
- `IntegrationsUtils` ([`integrations.utils.ts`](../apps/api/src/connectors/integrations/utils/integrations.utils.ts), exported, built over the injected `CONNECTOR_INTEGRATIONS`): `rolesOf(connector)` (the `roles` of a `ConnectorView`, and what a project's rules check), `fills`, `toolsOf({ connector, role, access })` — the MCP connector and the tools; `null` for a connector no integration names in that role —, and `toolsOnServer(agentConnectorKey)`, every integration's read and write tools on one server, each once: what Policies offers when the server cannot be listed (D155).
- The contract of the family: `connectorRoleSchema` (`tickets` · `documentation` · `logs`) and `toolAccessSchema` (`read` · `write`) in [`integrations.validators.ts`](../apps/api/src/connectors/integrations/integrations.validators.ts), their types and `RoleAccess` in `integrations.types.ts`, `Integration` and `RoleTools` in `integrations.interface.ts`. What each agent may do in each role is the actors' table (`ROLE_ACCESS`, [actors](actors.md)).
- The prompts read the guides of the roles a session reaches as `ticketsGuide`, `documentationGuide` and `logsGuide` ([prompts-and-permissions](prompts-and-permissions.md)). A plan publishes its ADRs and terms on the Documentation connector of one of its repositories ([plans](plans.md#where-a-plan-publishes-its-adrs-and-terms)).

### Sites of a ticket tracker

A **Jira site** connector ([CONTEXT](../CONTEXT.md#integrations)) is a connector a human adds for one site of Jira, with its own credential. `POST /api/connectors` with `tracker` stores it as `kind: 'api'` (`ConnectorMapper.kindOf`: with a tracker, an API the service reads itself; without, an MCP server), `authMode: 'credential'`, `builtIn: false`, and its URL is the site. A project chooses it as its **Tickets** connector ([workspace](workspace.md)).

**Every Jira connector is a site**: the built-in `jira` as every Jira site a human added. **The site of a Tickets connector** (`TrackerSitesUtils.siteOf`) is its own URL, without its trailing slashes, and nothing else; `null` when it has none, and then the projects that chose it are not read (`unconfigured` on the Builder; a Start or an import refused `NO_TICKET_TRACKER`). `TicketTrackersService.siteUrlOf(connection)` answers it, reading nothing, and is the `siteUrl` of a tracker's `ConnectorView` and of a project's Tickets. The workspace's Atlassian site URL and the API base of a scoped token (`api.atlassian.com/ex/jira/<cloud id>`) are not offered: the built-in connector's description says so. `ConnectorRepository.findTrackersForUse(owner, tracker)` reads every connector of a tracker of the member with its stored credential, and the Jira client picks the one of the site it reads (`TrackerSitesUtils.connectorFor`, [providers](providers.md)). A site connector adds nothing to a run's MCP config: the agents reach Jira through `atlassian`.

The ticket reads themselves sit behind the `TicketTracker` port, whose adapters this module provides under `TICKET_TRACKERS` and serves through `TicketTrackersService` (`of` — a `Registry` of the trackers by kind ([harness](harness.md#the-descriptor-and-the-adapter) for the generic registry) —, `at`, `siteUrlOf`, `ticketUrlTemplateOf` and `ticketUrlTemplateOfConnection` — the page of a ticket on a site, which the tracker's adapter answers ([delivery](delivery.md)) —, `kindRefusalOf` — the `400 TRACKER_UNKNOWN` of a site of a tracker no plug-in brings, which `ConnectorsService.create` asserts before its insert —, and `siteOf({ tickets, projectName })` with its `400 NO_TICKET_TRACKER` "`<project>` does not say where its tickets are: choose its Tickets connector on Settings › Projects" and `400 TICKET_SITE_NOT_SET` "`<connector>` has no site URL: set it on Settings › Connectors to read the tickets of `<project>`"): described in [providers](providers.md).

### Server name

The **server name** prefixes a connector's tools in a session ([CONTEXT](../CONTEXT.md#integrations)). `ConnectorNamesUtils.serverNameOf` ([`connector-names.utils.ts`](../apps/api/src/connectors/utils/connector-names.utils.ts)) derives it:

- `api` connector: none.
- `harness` mode: `toolPrefixOf(harnessKey, harnessNameOf(connector))`, where `harnessNameOf` is `harnessServerName ?? name` and `toolPrefixOf` is the rule of the harness the member's agents run on: `ConnectorNamesUtils` resolves its `HarnessDescriptor` by key through `HarnessDescriptors` and asks its `toolPrefixOf` ([harness](harness.md#the-descriptor-and-the-adapter), the API's). The key is `HarnessesService.selectedKey(owner)`, read once per list, view or report. Claude Code's rule (`hn`, read in its binary, 2.1.280): every character outside `[a-zA-Z0-9_-]` becomes `_`, and for a claude.ai connector the runs of `_` become one and none is left at either end — "claude.ai Datadog (2)" is `claude_ai_Datadog_2`. Nothing in `connectors/` knows a harness.
- `credential` mode: the connector `key` (the key of the server in the generated MCP config).

Read back the other way (D155): `ConnectorNamesUtils.toolOf(harnessKey, connector, harnessTool)` gives the tool of the connector's server a harness named (`mcp__atlassian__createJiraIssue` is `createJiraIssue` of `atlassian`), or `null`. The server is named before the harness's rule as the Runner's permissions name a grant — the name the harness knows a `harness` connector by, the key of a `credential` one (a table by auth mode, `serverNames`) —, and the harness's `HarnessDescriptor.toolOf` reads the rest; a harness the API does not know (`HarnessDescriptors.find`) gives `null`, never a refusal. What a session was refused is matched to a connector with it ([policies](policies.md)).

**A member just made**: `ConnectorsService.welcome(owners)` gives the start's defaults (`ensureDefaults`) at once to the members a join or a registration has just made — at an invitation's join, the person's own tenant's member beside their organization's —, after their transaction is committed: a failure is logged and never answered, and the next start gives what is missing ([registrations](registrations.md)).

## Whose credential reads

D31: a connector is a member's, and so every read through one names whose: the ports take the member as their first argument — `CodeHost.listRepositories(owner, query)`, `getRepository`, `listOpenPullRequests(owner, repo)`, `listPullRequestsOfBranch`, `getPullRequest`, `fullCommitHash`, `listComments`, `currentAccountIds`, `checkAccess`; `CiProvider.isConfigured(owner)` and `buildsOf(owner, query)`; every method of `TicketTracker` — and the clients find that member's connector by key (`ConnectorRepository.findForUse(owner, key)`) or, for a tracker, among that member's sites (`findTrackersForUse(owner, tracker)`).

| Read | Whose credential |
| --- | --- |
| the pull request sync, the review listener (and the accounts whose comments are replies), the build sync, the answer listener, the closure check of `update_ticket` | the ticket's owner; a repository is listed once per owner of its tickets (`OwnerUtils.byOwner`) |
| an agent's pull request tools, its session's MCP connectors (`resolveForRun`) and the MCP servers its harness reports (`recordHarnessServers`) | the run's owner |
| the Builder's list and its Start, a plan's epics, the import of a ticket, the repositories of the code host listed and read for an import | the member who is looking, or who starts it (the plan's owner) |
| **Test** | the connector's own member |
| the Connectors page and the alerts | the member who is looking: only their connectors and credentials |

A member with no connector of a kind reads nothing with it: their tickets are not synced, their runs wait for the connector, as a member's without a credential do.

## Credentials

A row of `credentials`: its member's (`tenant_id`, `member_id`: a connector's credential is its connector's owner's, a harness's key the member's who saves it), `connectorId` (unique) **or** `harnessId` (unique per member, `(harness_id, member_id)`), exactly one of them, `label`, `username`, `secret` (encrypted), `hint`, `expiresAt`, `status`, `statusMessage`, `validatedAt`. Both foreign keys cascade on delete. `CredentialsService` ([`credentials.service.ts`](../apps/api/src/credentials/credentials.service.ts)), in its own `CredentialsModule` — a domain of its own, `apps/api/src/credentials/`, so that `HarnessesModule` imports it without the connectors; it exports the service, `CredentialMapper`, `CredentialExpiryUtils` and `CredentialProblemUtils` —, serves the connectors and the harness API key ([harness](harness.md) calls `saveForHarness`, always `bearer`, and reads the key back with `harnessApiKey`). It writes through `CredentialRepository` ([`credential.repository.ts`](../apps/api/src/credentials/credential.repository.ts), implemented by `PrismaCredentialRepository`) and maps through `CredentialMapper` ([`credential.mapper.ts`](../apps/api/src/credentials/credential.mapper.ts)). A member deactivated keeps none (`deleteAllOf(owner)`, every credential of theirs, in the deactivation's transaction through `PrismaTransactions.client()`, [tenancy](tenancy.md#deactivation)): their connectors stay, with no credential.

### Schemes and the secret

The secret is the JSON of `credentialSecretSchema` (`{ token?, apiKey?, applicationKey? }`, [`credentials.validators.ts`](../apps/api/src/credentials/credentials.validators.ts)), encrypted with `CryptoService.encrypt`. `CredentialSecretUtils` ([`credential-secret.utils.ts`](../apps/api/src/credentials/utils/credential-secret.utils.ts)) decides what each scheme needs, from tables: a rule table of what the body must hold (`refusalOf`, in the order the dashboard reports it), the secret each scheme stores and the value its hint shows (`seal`), and whether it keeps a username (`usernameOf`).

| Scheme | Required in the body | Stored secret | Username kept | Headers sent |
| --- | --- | --- | --- | --- |
| `basic` | `token` and `username` (the account email) | `{ token }` | yes | `Authorization: Basic base64(username:token)` |
| `bearer` | `token` | `{ token }` | no (`null`) | `Authorization: Bearer <token>` |
| `key_pair` | `apiKey` and `applicationKey` | `{ apiKey, applicationKey }` | no (`null`) | `DD_API_KEY`, `DD_APPLICATION_KEY` |

`secretOf` decrypts a `StoredCredential`'s `encryptedSecret` and reads it with `JsonUtils.parseText` and `credentialSecretSchema`, which never throws what it read: a plaintext that is not a credential is refused `409 CREDENTIAL_UNREADABLE` "The stored secret of {label} cannot be read: save the credential again"; it is called when headers are built (a run's MCP config, the test of an MCP connector, every Jira or Bitbucket request) and when the harness API key is read. Where each of those reads the encrypted column is listed in [security](security.md).

### What the dashboard sees of a secret

`CredentialMapper.toSummary` builds `CredentialSummary` ([`credentials.validators.ts`](../apps/api/src/credentials/credentials.validators.ts), a schema, D177) field by field from a `CredentialRecord`: `id`, `label`, `username`, `hint`, `expiresAt`, `expiry` (`state`, `daysLeft`), `status`, `statusMessage`, `validatedAt`, `updatedAt`. Never the secret: the record is read with `credentialSelect`, which does not select the `secret` column, so the row a view is built from never holds it. Only `storedCredentialSelect` (`credentialSelect` plus `secret`) reads it, into `StoredCredential.encryptedSecret`. The **hint** is `••••` followed by the last 4 characters of the token (of the API key for Datadog), or only `••••` when the value has 4 characters or fewer. The dashboard never prefills a secret: **Replace** and **Renew** open an empty form, every secret field starts empty (`emptyCredentialForm` in [`form.ts`](../apps/web/src/features/connectors/form.ts)), so "unchanged" is not a value the form can hold — a save always sends a new secret, and the expiry is changed alone by `PATCH …/credential`, whose body has no secret. The secret inputs are `type="password"` with `autoComplete="new-password"` (`SCHEME_INPUT_TYPE`, used by [`CredentialForm.tsx`](../apps/web/src/features/connectors/components/CredentialForm.tsx)).

### Expiry

`CredentialExpiryUtils` ([`credential-expiry.utils.ts`](../apps/api/src/credentials/utils/credential-expiry.utils.ts)), the one reader of an expiry:

- The day the member picks is the last valid day: `endOfDay` stores `<day>T23:59:59.999Z` (through `CredentialMapper.expiresAtOf`).
- `of({ expiresAt, now })`: `none` without a date; otherwise `daysLeft = ceil((expiresAt − now) / 1 day)`; `expired` when `expiresAt ≤ now`; `expiring` when `daysLeft ≤ EXPIRING_WITHIN_DAYS` (14); else `ok`. `expiredOn` is the day (`formatDay`, `YYYY-MM-DD`) of an expired credential, else `null`.
- An expired credential blocks the runs that need it (`CredentialProblemUtils`), makes every Jira or Bitbucket call fail before any request (the clients' `connection()`), raises an alert (`AlertRulesUtils.credentialAlerts`), fails a connection test without calling the service, and makes a harness in API-key mode not ready (`HarnessReadinessUtils`).

### Health

Two statuses, kept apart:

| Status | Written by | Means | Effect |
| --- | --- | --- | --- |
| `credential.status` | `CredentialsService.recordValidation`, from a connection test only, and only while the credential still holds the secret that test read (`where: { id, secret }`): a test still running when the credential is saved again records nothing, and the new credential keeps its own test's outcome | whether the service accepted the secret | `error` (**refused**) blocks every run that needs the connector |
| `connector.status` | every test, `recordHarnessServers`, a `PATCH` of the connector (back to `unknown`), removing the credential (back to `unknown`) — all through `ConnectorRepository` | whether the connector worked the last time anyone looked | `error` raises a warning alert, blocks nothing |

Saving a credential resets its status to `unknown` (then the save tests it). Changing the label, username or expiry keeps the status. The only ways out of **refused** are a successful test or a new credential.

## Connection test

`POST /connectors/:id/check` and every credential save run `ConnectorsService.check`, which asks `ConnectorProbesService.check` ([`connector-probes.service.ts`](../apps/api/src/connectors/probes/connector-probes.service.ts)) and answers the connector as it now is: the probes read the connector with its stored credential (`findForUseById`), picks the probe from the table `probes` by auth mode and, for a stored credential, from `credentialProbes` by kind, and records the outcome on the connector. An `api` connector is checked through its ports' adapters, **all of them**, every check built from the registries, never from a vendor's class: a site of a tracker by its tracker's adapter (`trackerCheckOf`: `TicketTrackersService.of(tracker).checkAccess(connector, connector.key)` — the built-in Jira and GitHub connectors and every Jira site), and by every adapter of its key (`apiChecks`, built in the constructor: the code hosts of `CODE_HOSTS` and the CI providers of `CI_PROVIDERS` by their `connectorKey`, each given the repository of an enabled project of the member on that code host, `enabledCodeHostRepo`), and by **the agents' MCP server of its vendor** when it is under the connector's URL (`agentMcpCheckOf`, `ConnectorCatalogueUtils.testedAgentMcpOf`, D166: GitLab's; GitHub's, at an address of its own, is not asked yet): its tools listed through `McpProbeClient` the way a session reaches it — its headers and the credential's, joined by `RunConnectorPartsUtils.headersOf`, the secret decrypted for that call alone —, said by `AgentMcpCheckUtils` ([`agent-mcp-check.utils.ts`](../apps/api/src/connectors/probes/utils/agent-mcp-check.utils.ts)): "The agents can use `<name>`'s MCP server: N tools", or thrown as `AgentMcpCheckFailed` (`probes.errors.ts`) with the server's status and its words, cut at `AGENT_MCP_CAUSE_MAX_CHARS` (300) — "`<name>`'s MCP server, which the agents use, refused the token (403): …" or "… did not answer: …" —; a 401 **or a 403** refuses the credential (`AGENT_MCP_REFUSED_STATUSES`), since the agents can then do nothing through it, though the service's own REST reads still work. The **GitHub** card is so checked three times — its token's identity (the tracker's), the pull requests of a repository (the code host's), its workflow runs (the CI's) —, and a token missing Actions or Issues fails the test naming the permission. Each check is an `ApiCheck`: the call, and the port's `refusedStatuses`. An `api` connector with none answers `error` "`<name>` cannot be tested" (`noProbe`). "Tests the connector the way the agents will use it."

| Connector | What the test does | `credential.status` after |
| --- | --- | --- |
| harness mode | the readiness of the selected harness ([harness](harness.md)) — a harness not ready is an `error` with its message; then what the member's Runner last reported of the server (`descriptor.serverStatusOf` over the readiness's `servers`, [`claude-harness.descriptor.ts`](../apps/api/src/harnesses/claude/claude-harness.descriptor.ts); the servers read with `claude mcp list` on the Runner's machine; the server found by the prefix of its tools, so "claude.ai Datadog (2)" is `claude_ai_Datadog_2`; a listed server that is not a claude.ai connector is an `error` however connected the list says it is, "<name> is not a claude.ai connector: Claude Code's sessions load only the claude.ai connectors of its account, never a server added with claude mcp add. Store a credential here, or use a claude.ai connector", D182): no CLI is run here | unchanged |
| credential mode, no credential or expired | nothing is called: `error` with `CredentialProblemUtils.problemOf` without the refusal rule — "`<name>` has no credential: add one on the Connectors page" or "The `<name>` credential expired on `<day>`: renew it on the Connectors page". A refusal does not stop a test: "the check is how it gets cleared". | unchanged |
| `tracker: 'jira'` (the `jira` connector, a Jira site) | the `TicketTracker` port's `checkAccess(owner, connector.key)` — Jira's (`GET rest/api/3/myself` with that connector's credential, on its URL; with none, refused before any request: "`<name>` has no site URL: set its Site URL on the Connectors page"): "Can read Jira as `<name>`" | `ok`; `error` on a `JiraError` with status 401; unchanged on any other failure, a 403 included |
| `bitbucket` (a code host's connector) | the `CodeHost` port's `checkAccess` ([providers](providers.md)) on the repository of an enabled project of the member on that code host (`ConnectorRepository.enabledCodeHostRepo(owner, codeHost)`), else on the account: "Can read the pull requests of `<repo>`" or "The credential works" | `ok`; `error` on a `CodeHostError` (Bitbucket's `BitbucketError`) with status 401 or 403; unchanged otherwise |
| `github` (the code host's, the tracker's and the CI provider's connector) | the three checks, their messages joined by `; `: "Can read GitHub's issues as `<login>`", "Can read the pull requests of `<repo>`" and "Can read the workflow runs of `<repo>`" — or, with no enabled project on GitHub, "The credential works" and "No enabled project on GitHub to read the workflow runs of yet"; a check that fails says why (a 403 on the runs: "reading workflow runs needs the token's Actions read-only permission") | `ok` when all pass; `error` when one is refused (401); unchanged when one fails otherwise |
| `gitlab` (the code host's, the tracker's and the CI provider's connector, and its agents' MCP server, D166) | the four checks, their messages joined by `; `: "Can read GitLab's issues as `<name>`", "Can read the merge requests of `<project>`", "Can read the pipelines of `<project>`" and "The agents can use GitLab's MCP server: N tools" — the last asked at `<card URL>/mcp`; a legacy, project or group token, one without Execute on MCP tool, or any token while no top-level group of the member allows the server, is refused there with a 403, though GitLab's REST API takes it | `ok` when all pass; `error` when one is refused — a 401 of any, or a 403 of the MCP server —; unchanged when one fails otherwise |
| `buildkite` (a CI provider's connector) | the `CiProvider` port's `checkAccess` — Buildkite's (`GET <url>/builds?per_page=1`, which the `read_builds` scope allows): "Can read the builds of the organization"; no URL is an error that says how to set it | `ok`; `error` on a `CiError` with status 401 or 403; unchanged otherwise |
| another `api` connector (none today) | nothing is called: `error` "`<name>` cannot be tested" | unchanged |
| `mcp`, no URL | `error` "No MCP server URL" | unchanged |
| `mcp` | `McpProbeClient.probe` ([`mcp-probe.client.ts`](../apps/api/src/connectors/probes/mcp-probe.client.ts)): connects over streamable HTTP with the stored headers, introducing itself as `tillerly` (D124), and lists the tools, 20 s in total (`MCP_PROBE_TIMEOUT_MS`): "Connected: N tools" | `ok`; `error` when the server answered 401/403 ("The server refused the credential (`<status>`): check it, or create a new one"); unchanged when it was not reachable ("Not reachable: …") |
| an MCP server connected with fewer tools than its `minimumTools` in the catalogue (`atlassian`: 5) | "Connected, but with only N tools: `<missing>`" — for Atlassian "the API token misses the granular Jira scopes (read:jira-work and the write scopes), so the Jira tools are hidden" | `error` |

**A connector's tools read live** (D155): `ConnectorToolsService.toolsOf(owner, id)` ([`connector-tools.service.ts`](../apps/api/src/connectors/probes/connector-tools.service.ts), exported for [policies](policies.md)' `GET /api/policies/connectors/:id/tools`) asks the connector's MCP server for its tools the way a session reaches it — an MCP connector's own URL, an API's vendor's server (`ConnectorCatalogueUtils.agentMcpOf`, GitHub's), its headers and the credential's joined by `RunConnectorPartsUtils.headersOf` — once, through `McpProbeClient`, and **writes nothing**: neither the connector's status nor the credential's validation, which the connection test alone records. Why the server is not asked, or gave nothing, is `ToolListingUtils` ([`tool-listing.utils.ts`](../apps/api/src/connectors/probes/utils/tool-listing.utils.ts)), three rule tables: before the probe, the first row that applies — a connector the harness authorizes (`harness_login`: its login is the harness's, never held here), an API with no MCP server (`not_mcp`, a site of a tracker), no URL (`no_url`), a credential missing, expired (`CredentialProblemUtils`, `includeRefusal: false`: a refused one is asked again) or absent (`no_credential`) —; of the probe — refused (`credential_refused`), not answered (`unreachable`) —; and the answer — the server's list (`server`), else the integrations' tools on its key (`IntegrationsUtils.toolsOnServer`, `integration`), else none —, the server's words only when it did not answer. The secret is decrypted in the probe step alone, and the headers go to the server only.

The rows of the MCP table above are one rule table, `McpVerdictsUtils` ([`mcp-verdicts.utils.ts`](../apps/api/src/connectors/probes/utils/mcp-verdicts.utils.ts)), the first row that applies: refused (the credential recorded `error`), not reachable (nothing recorded), fewer tools than the catalogue's minimum (`ConnectorCatalogueUtils.minimumToolsOf`; recorded `error`), else connected (recorded `ok`); the service records what the row says (`validations`, none or one). `McpProbeClient` decides 401/403 from the error's numeric `code`, else from a `401` or `403` found in its message (`httpStatusOf`). Every `api` check runs through `resultOf`: an API answers or not, and a refusal is a `VendorError` (the base of `TrackerError`, `CodeHostError` and `CiError`) whose status is among the port's `refusedStatuses` — 401 and 403, Jira's and GitHub's 401 only. A connector's checks run together (`probeWith`), and what their results record is a rule table too, `ApiVerdictsUtils` ([`api-verdicts.utils.ts`](../apps/api/src/connectors/probes/utils/api-verdicts.utils.ts)), every message joined: one refused records the credential `error`; one failed otherwise — not reachable, a timeout, a 5xx, a permission missing on one repository — records nothing, so a refused credential stays refused until a test succeeds; all passed record `ok`. The test still answers a failure, so the card shows it; only `credential.status` is left alone.

## How a connector reaches an agent

`RunPlannerService` ([`run-planner.service.ts`](../apps/api/src/runs/planning/run-planner.service.ts)) asks `SessionToolsUtils` which connectors a session needs — the MCP connectors of the integrations of its projects' roles, and the code host's for a resolver ([prompts-and-permissions](prompts-and-permissions.md#permissions)) — and calls `RunConnectorsService.resolveForRun({ keys, agentKeys, adapter, servers, binaryPath })` ([`run-connectors.service.ts`](../apps/api/src/connectors/run-connectors.service.ts)) — the servers and the CLI path its owner's Runner reported — which answers `{ mcpServers, harnessNames, blockers }` (`RunConnectors`). It reads those connectors with their stored credentials in one query (`findManyForUse`), then for each key, in order, takes the part from the table `runParts` by auth mode:

1. No connector with that key: blocker "The connector `<key>` does not exist".
2. `harness` mode (`harnessPart`): `harnessNames[key] = harnessNameOf(connector)`, the name the harness knows the server by ("claude.ai Datadog"); whether the server is connected is read from the run owner's Runner's last report (`descriptor.serverStatusOf({ servers, name, binaryPath })`, `RunConnectorsInput.descriptor`: their login's servers on their machine, matched by tool prefix); a server not connected, needing a login, not listed, or listed but one the harness's sessions do not load (for Claude Code, any server but a claude.ai connector, D182) is a blocker with the descriptor's message. Nothing is added to the MCP config: the harness loads its own servers — and the Runner fails a session whose init lacks one ([runs](runs.md#execution-the-dispatch-and-the-runner)).
3. `credential` mode (`credentialPart`, whose items 3 to 6 here are the rows of `RunConnectorPartsUtils`, [`run-connector-parts.utils.ts`](../apps/api/src/connectors/utils/run-connector-parts.utils.ts), the first that applies; the secret is decrypted only for a server that joins the run): no credential, expired, or refused (`credential.status === 'error'`) — `CredentialProblemUtils.problemOf` with the refusal rule ([`credential-problem.utils.ts`](../apps/api/src/credentials/utils/credential-problem.utils.ts)) — is a blocker, phrased for the Connectors page (for example "The Bitbucket credential expired on `<day>`: renew it on the Connectors page"; a refusal is its status message followed by ". Renew it on the Connectors page").
4. `api` kind with no MCP server for the session: nothing more (the service calls Bitbucket for the resolvers through the workflow MCP tools). The key only gates the run. An API's catalogue row may name its vendor's MCP server, which the agents reach with the same credential (`CatalogueConnector.agentMcp`, a `CatalogueAgentMcp`: its URL whole — `base: 'none'` — or joined after the connector's URL less its trailing slashes — `base: 'connector_url'`, none while the connector has no URL, D166 —, resolved by `ConnectorCatalogueUtils.agentMcpFor(connector, agentKeys)`: GitHub's, `https://api.githubcopilot.com/mcp/` with `X-MCP-Toolsets: issues,context,actions`; GitLab's, `/mcp` under its card's URL, so `https://gitlab.com/api/v4/mcp` — its issues' tools for a session of a project whose Tickets are on GitHub, its actions' for a Fix the build of a red workflow run): it is the session's server only when the session is granted tools on it (`RunConnectorsInput.agentKeys`, the servers of the session's grants), so a resolver on a GitHub code host whose Tickets are on Jira never carries the token.
5. `mcp` without a URL (`RunConnectorPartsUtils.serverOf`, by kind: an MCP connector's own URL, an API's vendor's server): blocker "`<name>` has no MCP server URL: set it on the Connectors page".
6. Otherwise `harnessNames[key] = null` (the server is in the session's MCP config under its key) and `mcpServers[key] = { type: 'http', url, headers }`: the server's own headers (GitHub's and GitLab's toolsets) then `AuthHeadersUtils.build(…the decrypted secret…)`.

Any blocker keeps the run queued with the blockers joined by ` · ` as its [blocked reason](../CONTEXT.md#agent-runtime). The planner adds `workflow: null`, and grants a session the tools of the servers it reaches only (`SessionPolicyUtils.of`); the harness adapter names them as its harness does — Claude Code's `mcp__claude_ai_Datadog__…` is the adapter's ([prompts-and-permissions](prompts-and-permissions.md#permissions)). The job carries these servers in `secrets.mcpServers`; the `LocalRunner` adds the `workflow` server, and the Claude adapter writes the servers, headers included, to `mcp.json` (`0600`) in the run's private folder, removed when the run ends ([runs](runs.md), [security](security.md)).

### HarnessServersReported

When a session's `init` event arrives, the Runner reports it and the dispatch calls `ConnectorHealthService.recordHarnessServers(event.mcpServers, owner)` ([`connector-health.service.ts`](../apps/api/src/connectors/connector-health.service.ts)) — the run's owner, whose connectors it updates (`findMcp`) — without waiting for it, and logs a failure as a warning ([`run-dispatch.service.ts`](../apps/api/src/runs/dispatch/run-dispatch.service.ts)). For every `mcp` connector, the server whose `toolPrefixOf` equals that of `harnessServerName` (harness mode) or `key` (credential mode) sets the connector `ok` "Connected in the run of `<YYYY-MM-DD HH:MM>` UTC" when its status is `connected`, else `error` "The harness reported "`<status>`" in the run of … UTC". Connectors not in the report keep their status. The credential's status is never touched.

## The page

Route `/settings/connectors`, a section of Settings, and `/settings/connectors/:id` (`CONNECTOR_ROUTE`, `connectorPath`), the connector chosen: the design's [`09-settings-connectors`](../design/dashboard/reference/png/09-settings-connectors.png). `/settings/connectors` goes, `replace`, to the first connector that blocks runs, else the first listed ([`FirstConnectorRedirect`](../apps/web/src/features/connectors/components/FirstConnectorRedirect.tsx), `firstConnectorOf` of [`connector-groups.ts`](../apps/web/src/features/connectors/connector-groups.ts)) — with none, or until they are read, the page itself —, and a URL naming one not listed goes back there (`isUnlisted` of `lib/pages/selection`). Both routes draw [`ConnectorsPage.tsx`](../apps/web/src/features/connectors/ConnectorsPage.tsx) (`CONNECTORS_PAGE`, `CONNECTOR_PAGE` of [`pages.tsx`](../apps/web/src/features/connectors/pages.tsx), the `:id` parsed by `idRouteSchema`), the `connectors` feature; every word is in the `connectors` namespace, [`en/connectors.ts`](../apps/web/src/lib/i18n/en/connectors.ts). Title "Connectors", **Add a connector** beside it, description "The services the agents use. Keep them authorized in Claude, or store a credential here: it is encrypted on this machine and sent only to its service."

```
┌ main ─────────────────────────────────────────┬ detail (≥ 1,100 px, else a sheet) ┐
│ Connectors                 [Add a connector ▾]│ Code host                         │
│ Tickets                                       │ Bitbucket                         │
│  Jira                         ✓ Connected     │ The resolvers read their pull …   │
│ Code host                                     │ ┌ Blocks your runs ─────────────┐ │
│▌ Bitbucket                    ■ Refused on 12…│ │ Bitbucket refused this cred…  │ │
│  GitHub                       ◌ Not connected │ └───────────────────────────────┘ │
│ CI                                            │ Account email [developer@…   ]    │
│  Buildkite                    ◌ Not connected │ API token     [••••9f2a       ]   │
│ Logs                                          │ Expires on    [dd/mm/yyyy     ]   │
│  Datadog                      ✓ Authorized in…│ Used by     acme-api              │
│ Documentation · Other …                       │ Last test   2 hours ago · Problem │
│ An expired or refused credential blocks …     │ Remove   [Discard] [Test] [Save]  │
└───────────────────────────────────────────────┴───────────────────────────────────┘
```

The two panes are `DetailPanes` of `ui/organisms` (D138, their sizes kept as `connectors`, D143), the detail a sheet under 1,100 px opened by choosing a row, or **Details** in the header. The connectors go through `Async`, in the list and in the detail: a spinner while they load, the refusal when it fails with nothing to show, the stale line when a refresh fails while they are on screen.

**The rows** ([`ConnectorList`](../apps/web/src/features/connectors/components/ConnectorList.tsx), [`ConnectorRow`](../apps/web/src/features/connectors/components/ConnectorRow.tsx)): every connector in its **group** — Tickets, Code host, CI, Logs, Documentation, Other, the API's `group` in the contract's order (`groupsOf`; a group with none is not shown, `GROUP_LABEL`) —, each in the API's order: its name, its description on one line, and its **state** with its glyph (`connectorStateOf`, `STATE_GLYPH`, `STATE_LABEL` of [`connector-state.ts`](../apps/web/src/features/connectors/connector-state.ts) and `labels.ts`), read from what the API answers, no field of its own: authorized in the harness, "Authorized in `<account>`" (the account of the member's harness, `HarnessView.guidance.account` read by `useHarnessAccount` ([`harness-account.ts`](../apps/web/src/features/connectors/harness-account.ts)), "the harness" while it is not read, D105), or "Problem" once a check failed; stored here, the first that holds of "Not connected" (none stored), "Expired on `<day>`", "Refused on `<day>`" (its last test), "Expires in N days" (within `EXPIRING_WITHIN_DAYS`, the needs-you glyph), "Connected", "Not checked". The row is a link to its connector, the one shown marked on pale green (`SELECTED_ROW`, D148). Under them: "An expired or refused credential blocks the runs that need it."

**Add a connector** ([`AddConnectorMenu`](../apps/web/src/features/connectors/components/AddConnectorMenu.tsx)): a menu of **Your own MCP server** and **A tracker site**, each a dialog — [`AddConnector`](../apps/web/src/features/connectors/components/AddConnector.tsx) (Key, Name, URL, Authentication) and [`AddSite`](../apps/web/src/features/connectors/components/AddSite.tsx) ("Another site of a ticket tracker, with its own credential: the projects that choose it as their Tickets are read on it, read-only."; the Tracker select only when the API brings several trackers, `soleSiteTrackerOf`; **Add the site**) —; the one added is shown, its dialog closed, to set its credential.

**The connector chosen** ([`ConnectorDetail`](../apps/web/src/features/connectors/components/ConnectorDetail.tsx), the detail pane, "Connector" to a screen reader): its group, its name, its description; then, for a credential refused or expired, the black card **Blocks your runs** (`AskCard`, `blockOf`): "`<name>` refused this credential on `<day>`." or "This credential of `<name>` expired on `<day>`.", and the projects that use it — "acme-api uses it: its runs wait until a new test passes.", "No project uses it yet." — (the API keeps no trace of which runs wait, so the card names the projects); a site of a tracker with no URL, "Set the site URL: the projects on this connector are not read until then." (`needsSite`); for an MCP server, the toggle **Authorized in `<account>`** / **Credential stored here** ([`AuthModeToggle`](../apps/web/src/features/connectors/components/AuthModeToggle.tsx), a `Segmented`, saved as it is chosen: `PATCH { authMode }`, pressing the pressed one sends nothing). Then its fields, by how it authenticates ([`ConnectorFields`](../apps/web/src/features/connectors/components/ConnectorFields.tsx), `FIELDS_OF`), with the help from the API (`ConnectorView.guidance` names the bundle's key of each: `credentialHelpOf`, `harnessHelpOf`, `apiUrlExampleOf` in [`connector-help.ts`](../apps/web/src/features/connectors/connector-help.ts)):

- **authorized in the harness**: how to authorize it there, and **Server name in `<account>`** (empty: its name);
- **stored here**: how to create the credential; the URL when it has one — **MCP server URL** for an MCP server, **API URL** when the plug-in names an example of it (Buildkite's), **Site URL** for a site of a tracker (`urlFieldOf` of [`connector-card.ts`](../apps/web/src/features/connectors/connector-card.ts)); Bitbucket's is not edited here —; the inputs its scheme asks for (`SCHEME_INPUTS`: **Account email** and the token for Basic, the token for bearer, **API key** and **Application key** for a key pair) — **always empty**: a stored secret never comes back, its last characters are the placeholder ("••••9f2a", `inputHintsOf`) with "Stored encrypted. Never shown again: only its last characters." —; **Expires on**, the stored day, "The dashboard warns you 14 days before, and the agents stop when it expires." (`EXPIRING_WITHIN_DAYS`, from the contract). No label is asked: a new credential is "`<name>` token", a replaced one keeps its label.

Then its facts ([`connector-facts.ts`](../apps/web/src/features/connectors/connector-facts.ts), `FactRows`): **Used by** (the projects, or "No project"), **Last test** ("2 hours ago · Connected", or "Never"), **Account** (the credential's username, when it has one), **Tools** (`mcp__<serverName>__…`, when it has a server name); and the API's words of its last check (in red when it found a problem).

**One footer**, at the bottom of the pane: **Remove** (the stored credential, asking "Remove `<label>`?" — "The agents that need it stop until you add a new one."), **Delete connector** (a connector a human added, asking "Delete `<name>`?" — "Its credential is deleted too. A project that uses it keeps it from being deleted: choose another connector in its configuration on Settings › Projects first."; deleted, the page goes back to Connectors), **Discard** (back to what is stored), **Test** (`POST /connectors/:id/check`), and the one button that sends what changed (`connectorSavesOf` of [`connector-form.ts`](../apps/web/src/features/connectors/connector-form.ts), `useSaveConnectorForm`), named by it (`primaryOf`, `PRIMARY_LABEL`): **Connect** with a secret typed and none stored, **Replace the credential** with a secret typed over a stored one, else **Save**; disabled while the form says what is stored. It writes, **in order**, the connector (`PATCH { url }` or `{ harnessServerName }`, the one its mode shows, emptied as `null`) — so that a credential is tested on its new address —, then the credential stored or replaced and tested (`PUT /credential`), else its expiry alone (`PATCH /credential { expiresAt }`); a part that fails stops the ones after it. Every part is parsed by the contract's own schema first (`updateConnectorBodySchema`, `credentialInputBodySchema`, `credentialUpdateBodySchema`): a field it refuses is said beside it with its bound (`FIELD_ISSUES`), takes the focus, and nothing is sent. On success "`<name>` saved" is toasted (it follows the promise, said even once another connector is shown) and the edits are dropped; a refusal is said in the detail, what was typed kept.

**What the member changed is held by the page** (`useKeyedEdits` of [`lib/form/use-edits.ts`](../apps/web/src/lib/form/use-edits.ts), keyed by the connector: a sheet closed keeps it, another connector starts from what is stored), and **leaving it unsaved asks first** (`useLeaveGuard` of `lib/form`, `LeaveChangesDialog` of `ui/molecules`): "Discard your changes to `<name>`?" — "What you changed is not saved: its credential and its settings stay as they are." —, **Keep editing** or **Discard**, as on Projects.

`CredentialForm` and `CredentialSummaryView` (which shows the credential's `HealthBadge` and `ExpiryBadge`) are exported by the feature's barrel ([`index.ts`](../apps/web/src/features/connectors/index.ts)) for the API key form of the Harness page ([harness](harness.md)), which passes its own words as props (`secretLabel`, `usernameLabel`, `expiryHint`, `okLabel`), `expires={false}` (an Anthropic key has no expiry the member knows: no **Expires on**, and no `onChangeExpiry`, so the summary offers no **Change expiry date**) and its own refusals (`error`, `removeError`); the Connectors page does not use them.

The page's path, `CONNECTORS_PATH` ([`paths.ts`](../apps/web/src/features/connectors/paths.ts)), is read from `ALERT_LINKS.connectors` of the overview contract: the link of the alerts' **Fix it**; the router, the Settings sections, the Projects page's code host refusal (`CodeHostRefusal`) and the Builder's notice read it. A help text wraps inside the detail pane even where an address has no space to break at (Buildkite's API URL ran past it before, [`ConnectorHelp`](../apps/web/src/features/connectors/components/ConnectorHelp.tsx)); each field the schema refuses is the package's [`SchemaField`](../packages/ui/src/molecules/SchemaField.tsx), its sentence from `FIELD_ISSUES` (D191); the scheme's inputs go through [`SchemeInputField`](../apps/web/src/features/connectors/components/SchemeInputField.tsx), a table by input — the username a `SchemaField`, a secret or an application key, which no sentence refuses, a `FormField` handing its control the same `SchemaControl` —, so the add form and the credential form draw them alike.

**Polling**: none. `useConnectors` (`connectorKeys.list`, [`keys.ts`](../apps/web/src/features/connectors/keys.ts)) has no `refetchInterval`; it refreshes on window focus (the client default) and after a write. Every write of the page invalidates `connectorKeys.all`, `actorKeys.all`, `workspaceKeys.all` (the projects name the connectors they chose), `overviewKeys.all` (a connector's health and a credential's expiry are alerts) and `builderKeys.projectTicketViews` (the tickets of the Builder's list are read with the credentials of the tracker connectors) ([`queries.ts`](../apps/web/src/features/connectors/queries.ts), [server-state](server-state.md)).

## The API

Every route reads and writes the connectors and credentials of the member asking (D30, [tenancy](tenancy.md#the-reads-of-a-tenant)): a connector of another member, even of the same organization, answers `404 CONNECTOR_NOT_FOUND`.

Controller [`connectors.controller.ts`](../apps/api/src/connectors/connectors.controller.ts), under `/api`. Every answer that is not a 204 is a `ConnectorView` (or a list of them), built by `ConnectorMapper.toView`. Bodies are parsed by `ZodValidationPipe` with [`connectors.validators.ts`](../apps/api/src/connectors/connectors.validators.ts): a body that does not parse is `400 REQUEST_REJECTED`, with zod's summary as the message and the `issues` beside it ([http-edge](http-edge.md)). Every other refusal is a class of [`connectors.errors.ts`](../apps/api/src/connectors/connectors.errors.ts), answered `{ code, message }`, and given to `assertFound` or `assertAffected` as a function, `() => new X()`, built only when it is thrown (D122).

| Endpoint | What it does | Body (field: type, bounds) | Answers | Refusals |
| --- | --- | --- | --- | --- |
| `GET /api/connectors` | every connector, built-in first then by name, with `serverName`, `credential` summary, `roles` (the roles of a project it fills), `siteUrl` (a tracker's site), `usedBy` (the projects that use it, in any role), `group` (where the dashboard lists it) | — | `ConnectorView[]` | — |
| `POST /api/connectors` | a custom MCP server (`kind: 'mcp'`), or with `tracker` a site of that tracker (`kind: 'api'`); `authMode: 'credential'`, `builtIn: false`; an insert that relies on the unique key | `key`: `/^[a-z][a-z0-9-]{1,30}$/`; `name`: 1–60, trimmed; `description`: ≤ 300, default `''`; `url`: URL; `authScheme`: `basic`\|`bearer`\|`key_pair`; `tracker`?: a tracker's kind, `/^[a-z][a-z0-9-]{1,30}$/` | `ConnectorView` | `400 TRACKER_UNKNOWN` "No adapter reads the tracker `<kind>`: a site can be of a tracker the service reads only"; `409 CONNECTOR_KEY_TAKEN` "A connector with the key `<key>` already exists"; `400 REQUEST_REJECTED` |
| `PATCH /api/connectors/:id` | changes the connector and resets its status to `unknown` | `name`: 1–60; `description`: ≤ 300; `url`: URL \| null; `authMode`: `harness`\|`credential`; `authScheme`; `harnessServerName`: ≤ 100 \| null (all optional) | `ConnectorView` | `404 CONNECTOR_NOT_FOUND` "Connector `<id>` not found"; `400 API_CONNECTOR_NEEDS_CREDENTIAL` "`<name>` is called by this service, so it needs a stored credential" (`api` kind to `harness`); `400 BUILT_IN_AUTHENTICATION_FIXED` "The authentication of `<name>` cannot change" (built-in, another scheme); `400 REQUEST_REJECTED` |
| `DELETE /api/connectors/:id` | deletes it; its credential cascades | — | 204 | `404 CONNECTOR_NOT_FOUND`; `400 BUILT_IN_NOT_DELETABLE` "`<name>` is built in: it cannot be deleted"; `400 CONNECTOR_IN_USE` "`<name>` is used by `<projects>`: choose another connector for them on Settings › Projects first" (`ConnectorRulesUtils.deleteRefusal` over the record's `usedBy`, and PostgreSQL's foreign key from `project_connectors` when a project chose it meanwhile: `PrismaConnectorRepository.delete` answers `false` on that violation) |
| `POST /api/connectors/:id/check` | the connection test above; stores the outcome | — | `ConnectorView` | `404 CONNECTOR_NOT_FOUND`; for a harness-mode connector, the readiness's `404 NO_HARNESS_SELECTED` "No harness is selected: choose one on the Harness page" |
| `PUT /api/connectors/:id/credential` | creates or replaces the connector's credential (`upsert` on the unique `connectorId`), then tests it | `label`: 1–100; `username`: ≤ 200; `token`, `apiKey`, `applicationKey`: strings (all trimmed); `expiresAt`: ISO date \| null | `ConnectorView` | `404 CONNECTOR_NOT_FOUND`; `400 KEY_PAIR_NEEDS_BOTH_KEYS` "A key pair needs both its API key and its application key"; `400 TOKEN_REQUIRED` "The token is required"; `400 BASIC_NEEDS_USERNAME` "Basic auth needs the account email as username"; `400 REQUEST_REJECTED` |
| `PATCH /api/connectors/:id/credential` | label, username or expiry; no test | `label`: 1–100; `username`: ≤ 200; `expiresAt`: ISO date \| null (undefined keeps it) | `ConnectorView` | `404 CONNECTOR_NOT_FOUND`; `404 CONNECTOR_HAS_NO_CREDENTIAL` "`<name>` has no credential"; `404 CREDENTIAL_NOT_FOUND` "Credential `<id>` not found" (removed meanwhile); `400 REQUEST_REJECTED` |
| `DELETE /api/connectors/:id/credential` | deletes the credential if any, sets the connector `unknown` | — | `ConnectorView` | `404 CONNECTOR_NOT_FOUND` |

`ConnectorsService` is also called in-process — `integrated(owner, ids)` by the projects (the connectors of the member a change names, with the roles each fills and the tracker of a site: `IntegratedConnector` `{ id, name, roles, tracker }`, the tracker resolving the project a project's Tickets are saved with, D134), `list` by the alerts, `ensureDefaults` by the bootstrap and by an accepted invitation ([tenancy](tenancy.md)) —; the run planner calls `RunConnectorsService.resolveForRun`, the run dispatch `ConnectorHealthService.recordHarnessServers`; `CredentialsService.withOwners(owner)` gives the alerts every credential of the member with its connector or harness. No background loop, no MCP tool.

## The rules

- **One credential per connector, one per harness and member**: the unique indexes on `credentials.connector_id` and on `credentials (harness_id, member_id)`, written through `upsert` (`PrismaCredentialRepository.saveForConnector`, `saveForHarness`).
- **A credential is a connector's or a harness's, exactly one, and a connector's is its member's** (D32, [persistence](persistence.md#the-migrations)): the `CHECK` `credentials_of_one_owner` (`(connector_id IS NULL) <> (harness_id IS NULL)`), and the composite foreign key `credentials (connector_id, member_id)` → `connectors (id, member_id)`, on the unique `(id, member_id)` of `connectors`. A run reads its connectors by its owner (`findManyForUse`) and the credential through its connector: a credential saved under another member is refused by PostgreSQL rather than reaching the connector's owner's sessions. Both seen refusing in [`constraints.spec.ts`](../apps/api/test/integration/constraints.spec.ts).
- **A connector key is unique for its member**: the unique index on `connectors (member_id, key)`; `PrismaConnectorRepository.create` inserts and maps that unique violation (`PrismaErrorsUtils.isUniqueViolation`) to `null`, which the service answers `409 CONNECTOR_KEY_TAKEN`.
- **A secret is never returned**: the views are built field by field from records read with `credentialSelect`, which has no `secret` column; only the reads for use select it, and only `secretOf` decrypts it.
- **An `api` connector needs a stored credential** and **a built-in connector keeps its scheme and cannot be deleted**: the rule tables of `ConnectorRulesUtils` ([`connector-rules.utils.ts`](../apps/api/src/connectors/utils/connector-rules.utils.ts)), checked in memory by `update` and `delete` through `assertNoRefusal`.
- **A connector a project uses cannot be deleted**: the foreign key of `project_connectors.connector_id` (`ON DELETE RESTRICT`); the rule table says it first with the projects named.
- **A connector fills only the roles the code integrates it for**: the plug-ins' integrations (`CONNECTOR_INTEGRATIONS`), checked by the projects' rules when a project chooses it ([workspace](workspace.md)).
- **Refused or expired blocks runs; a test is still allowed**: `CredentialProblemUtils.problemOf({ includeRefusal })`, refusal included for runs, excluded for tests.
- **The day picked is the last valid day**: `CredentialExpiryUtils.endOfDay`.

## Gotchas

- **A connector authorized in Claude Code works only as a claude.ai connector** (D182). A session starts with `--setting-sources ""`, which loads no server of `claude mcp add`; `claude mcp list` still lists them connected, so a check that trusted the list would let a session run without that server's tools — a Publisher session with no Atlassian tools, ending as if it had succeeded. The Claude descriptor refuses a listed server that is not a claude.ai connector, and Atlassian is born with a stored credential; an older Atlassian row made as `harness`, its server `Atlassian`, has its runs blocked with the reason until its member stores the credential.
- **A help key the bundle lacks is silent.** The catalogue's guidance keys are strings: a plug-in that names a key the English bundle does not have shows no help in its detail, and nothing fails but `connector-help.test.ts`, which holds only the fixtures' keys — a new plug-in's key needs its words in the bundle and in the fixtures. GitHub's `help.credential.github` is in the bundle and in no fixture of the web: no unit test reads it, and `e2e/tests/github.spec.ts` saves its token on the card without reading the help.
- **The GitHub token reaches the agents.** The `github` connector's token is sent to a session given GitHub's issue tools, as an MCP server's header in `mcp.json`: a token with Contents read reads code through the API it is meant for, but a confined session's sandbox denies `api.github.com` and its tools are the granted ones only. The card says what it is for; a token wider than the card's permissions is the member's to narrow.
- **ticketsKey falls back to a project key.** `ConnectorGuidance.ticketsKey` names the field of a project's form on Settings › Projects (`workspace:configure.ticketsKey.<key>`): a connector a human added, or a key the bundle lacks, is a "Project key" (`ticketsKeyLabelOf`, [workspace](workspace.md)).
- **A tracker's kind is any lowercase key to the contract.** `ticketTrackerSchema` takes any `/^[a-z][a-z0-9-]{1,30}$/`; only `ConnectorsService.create` refuses one no plug-in brings (`TRACKER_UNKNOWN`). A row of a tracker whose plug-in is gone reads as no tracker (`TicketTrackersService.of` answers `null`).
- **A connector a project uses cannot be deleted** (`400 CONNECTOR_IN_USE`). The rule reads the projects that use it; a project that chose it between the read and the delete is kept by PostgreSQL's foreign key, and the refusal then says "used by a project", unnamed.
- **Atlassian's `usedBy` counts its Documentation only.** A project on a Jira site reaches Atlassian through its Tickets (the tracker's MCP companion), but `usedBy` lists the projects whose rows name the connector: the alerts of a connector "the agents use" (`usedBy` not empty, [overview](overview.md)) miss Atlassian when no project chose it for Documentation. It is built in, so it cannot be deleted anyway.
- **A custom MCP server reaches no agent.** Integrated in no role, it is listed and tested here, and no session gets it; the Slack connector is in the same case.
- **One button, three writes, in order**: the detail's button sends the connector first, then the credential (tested on the new address), else the expiry alone. A part that fails stops the ones after it, and the ones before it are saved: a new URL saved with a token refused leaves the URL saved and the credential as it was — the detail says the refusal, the form keeps the token typed.
- **Leaving asks only inside the app.** `useBlocker` holds a navigation of the router — another row, another page, Back —, never a reload or a closed tab: a token typed and not sent is dropped then, without a word. The edits live in the page: a sheet closed on a narrow window keeps them.
- **A server authorized in the harness is as connected as the Runner's last report says.** After logging in to it (`/mcp`), the waiting runs stay blocked until the Runner checks again: **Check now** on the Harness page, a change of the harness, or its next round (5 minutes). **Test connection** reads the same report, it does not check again.
- **The server name fallback is not the same everywhere.** `serverNameOf`, `harnessPart` and `probeHarnessServer` use `harnessNameOf` (`harnessServerName ?? name`); `recordHarnessServers` (`reportedServerOf`) uses `harnessServerName` only, so a harness-mode connector with no server name is never updated from a run.
- **A refused credential is still used outside runs.** Only `resolveForRun` asks `CredentialProblemUtils` with the refusal rule. The Jira and Bitbucket clients check only the expiry, so the pull request sync, the listeners, the workflow MCP pull request tools and the Builder keep calling with a refused token ([providers](providers.md)).
- **An unreachable server does not refuse a credential, nor clear a refusal.** A probe that fails without a refusal (Jira: 401; Bitbucket and Buildkite: 401 or 403; an MCP server: 401 or 403) records nothing on the credential, so a refused one stays refused until a test succeeds: writing `unknown` would let the runs start again with a revoked token after a test made offline.
- **Jira 403 is not a refusal; Bitbucket 403 is.** Every probe asks one rule, `VendorHttpUtils.isRefused` (`REFUSED_STATUSES`: 401 or 403, [providers](providers.md)); a port's adapter names its own (`refusedStatuses`: Jira's `JIRA_REFUSED_STATUSES`, 401 only), and `McpProbeClient` reads the same rule for an MCP server.
- **A Jira site is the projects' choice, its URL its site.** Changing the URL of a site connector, the built-in one's included, moves every project that chose it to that site. The Jira client still picks the credential by site (`TrackerSitesUtils.connectorFor`): two connectors with one URL are read with the one a human added, then the first.
- **A Jira site's detail has no help text and no toggle**: the guidance is the catalogue's, found by key, so a site a human added has `NO_GUIDANCE`; and an `api` connector cannot be authorized in the harness.
- **The code host's test picks a repository arbitrarily**: `enabledCodeHostRepo` is a `findFirst` with no `orderBy` over the member's enabled projects on that code host (`projects.code_host`): any of them, never another code host's.
- **Changing `authScheme` on a custom connector keeps the old secret.** The secret shape is chosen at save time; switching `bearer` to `key_pair` makes `AuthHeadersUtils.build` send empty `DD_*` headers until a new credential is saved. The UI does not offer the change, the API accepts it.
- **`update` resets the status to `unknown` without testing**, and so does removing a credential (`ConnectorRepository.resetStatus`; both clear `checkedAt` through `UNCHECKED` of `connectors.constants.ts`). Changing the URL of a working connector shows **Not checked** until the next test or run.
- **A token the REST API takes may be one the agents' MCP server refuses** (D166): gitlab.com reads a legacy personal access token over REST, while its MCP server answers it 403 `insufficient_scope`; the test asks the MCP server under the card's URL, and records that 403 as a refusal. The SDK's error carries the server's body (`Streamable HTTP error: Error POSTing to endpoint: {…}`), which the test says as it is, cut at 300 characters.
- **A save is a test, and a test can be slow.** **Connect** and **Replace the credential** wait for the probe: up to 20 s for an MCP server, 20 s per Jira or Bitbucket request. **Test** on a harness-mode connector is immediate: it reads the Runner's report.
- **Some credential refusals come only from the API.** The schema reads a token, an API key and an application key as any string, so a token of spaces passes the form, is trimmed to nothing, and is refused `TOKEN_REQUIRED` under the form — like `KEY_PAIR_NEEDS_BOTH_KEYS` and `BASIC_NEEDS_USERNAME`, the rules of `CredentialSecretUtils`. The browser's `required` stops only an empty field.
- **The toggle answers `''` when its pressed item is pressed again** (a single Radix toggle group): `authModeChange` turns it into no write, never into a `PATCH` with an empty mode.
- **A sentence with markup goes through `Trans`.** `RichText` renders `<code>`, `<strong>`, and a procedure's `<ol>` of `<li>` steps (GitLab's token, D166) of the bundle — so `ConnectorHelp` is a `<div>`, never a `<p>`, which cannot hold a list —; an entity (`&lt;cloud id&gt;`) is text thanks to `shouldUnescape`, but a bare `<` in a sentence would be read as a tag.
- **A table of plural keys is typed by its group.** `t(label, { count })` over a table typed with every key of the namespace does not compile (i18next types the options of a union of keys as all their interpolations together): `EXPIRY` is typed `GroupKey<'connectors', 'expiry'>` (`lib/i18n/keys.ts`), `FIELD_ISSUES` `GroupKey<'connectors', 'invalid'>`.

## Against the standards

- **The credential form lets the browser refuse first** — [`CredentialForm`](../apps/web/src/features/connectors/components/CredentialForm.tsx)'s `<form>` has no `noValidate` and its inputs are `required` (the username `type="email"`): an empty secret, or an email with no `@` the schema would accept, is refused by the browser in its own words, before the contract's schema and the API — every other form of the dashboard is `noValidate`, its refusals in the bundle's words (react-frontend, law 3) → `noValidate`, and the secrets each scheme requires refused by the API (`TOKEN_REQUIRED`, `KEY_PAIR_NEEDS_BOTH_KEYS`), as they already are when the browser lets them through.
**Reads of the secret where it is not used**
- `ConnectorProbesService.check` reads the connector for use (`findForUseById`, the encrypted secret included) for every test, but only `probeMcp` decrypts it: a harness-mode connector, and the Jira and Bitbucket probes (whose clients read the credential again), carry a secret they never use → pick the probe from `findById`, and read the stored credential only in `probeMcp` ([security](security.md)).

**Cross-module table access**
- `connectorSelect` reads `project_connectors` and `projects` (Workspace's tables) for `usedBy`, and `enabledCodeHostRepo` the `projects` table → ask `ProjectsService` (it imports this module: a cycle, so the export of a read model, or `usedBy` built by Workspace).

**Invariants without a constraint**
- None left: "a credential belongs to exactly one owner" and "a credential's member is its connector's" (D32) are held by PostgreSQL (`credentials_of_one_owner` and the composite foreign key onto `connectors (id, member_id)`, [The rules](#the-rules)). (`connectors.kind`, `auth_mode`, `auth_scheme`, `status` and `credentials.status` are PostgreSQL enum types, D109: the database refuses another value.)

**Plain `if`s left in the probes**
- `probeMcp` (`if (!connector.url)`), `probeHarnessServer` (`if (!harness.ok)`), `probeCredential` (`problem || !credential ? …`), `trackerCheckOf` (a ternary on `connector.tracker`), and `probeApi`, a ternary between the checks and `noProbe` → the "no URL" a row before the probe, the harness's readiness a discriminated table. What an API connector's checks record is a rule table (`ApiVerdictsUtils`); `resultOf`'s `try`/`catch` is the edge of an adapter's call. What an MCP server's outcome records (`McpVerdictsUtils`) and what a stored credential brings to a run (`RunConnectorPartsUtils`) are rule tables.

**A nested ternary in a util**
- `ConnectorNamesUtils.serverNameOf` picks the name by kind, then by auth mode, in two ternaries → a table by kind and auth mode.

**A derived value repeated**
- `reportedServerOf` names a connector by `harnessServerName` alone where everything else asks `ConnectorNamesUtils.harnessNameOf` (see Gotchas) → one name, asked.

**Claude Code's naming wired into the connectors**
- The catalogue's `harnessServerName` is one string per connector, Claude Code's (`claude_ai_Datadog`): a second harness would need a name per harness → a column or a map per harness: a decision not taken yet.
- The server name's placeholder on a connector authorized in the harness (`connectors:card.serverNamePlaceholder`) is Claude Code's naming of a claude.ai connector, `claude.ai Datadog` (D182): the web names a harness's words where they should come from the harness's guidance (`HarnessView.guidance`) → an example of a server name in the plug-in's guidance, read by the card.

**`unknown` read by hand**
- `McpProbeClient.httpStatusOf(error: unknown)` reads `error.code` with `typeof` checks and falls back to a `/\b(401|403)\b/` search in the message → narrow the SDK's HTTP error type with a schema in one named reader.

**Web: one busy for two writes**
- `CredentialSummaryView` takes one `busy` for the expiry change and the removal (`changeExpiry.isPending || remove.isPending`): both buttons spin while either runs. The prop is kept because the Harness page passes it → a pending flag per write.

**Web: a refusal shows the API's English**
- `errors.ts` has no sentence for any code of this node (`CONNECTOR_KEY_TAKEN`, `TOKEN_REQUIRED`, `BASIC_NEEDS_USERNAME`, `KEY_PAIR_NEEDS_BOTH_KEYS`, `TRACKER_UNKNOWN`, `CONNECTOR_HAS_NO_CREDENTIAL`, `CREDENTIAL_NOT_FOUND`, `CONNECTOR_NOT_FOUND`, `NO_HARNESS_SELECTED`, `BUILT_IN_NOT_DELETABLE`, `API_CONNECTOR_NEEDS_CREDENTIAL`, `BUILT_IN_AUTHENTICATION_FIXED`, `CREDENTIAL_UNREADABLE`), so the page shows the API's message: the bundle's stated choice (the message carries the names and values of the refusal), against the skill's "every refusal code has a sentence".

**Web: the key's rule said in words**
- A refused key reads "Use lowercase letters, digits and dashes, starting with a letter": the regex of `createConnectorBodySchema` restated in a sentence, without its length (2 to 31 characters), which the contract does not expose apart from the regex → the bound as a constant of the contract, interpolated.

**Web: validated on submit only**
- A refused field is checked again at the next submit, not when it loses the focus (`references/ui-ux.md`, Forms).

## Tests

Every util spec builds the util it tests with `new`; the integration specs run on a migrated PostgreSQL database, the page's specs against MSW typed by the contract. A test of a credential records its outcome only for the secret it read, which the probe's specs and the repository's both hold.

Tested in the specs of other nodes: a credential of no connector nor harness, or of both, refused by `credentials_of_one_owner`, and a colleague's credential for a member's connector refused by the composite foreign key (D32), in [`constraints.spec.ts`](../apps/api/test/integration/constraints.spec.ts) ([persistence](persistence.md)); a connector a project uses kept by its foreign key, and a built-in connector the catalogue dropped deleted with its policy rule unless a project uses it (D167), in [`project-connectors.spec.ts`](../apps/api/test/integration/project-connectors.spec.ts) and [`retired-connectors.spec.ts`](../apps/api/test/integration/retired-connectors.spec.ts) ([workspace](workspace.md)); that a run asks for its owner's credentials, a plan's turn and the next one once a Reassign moved the plan, in [`run-planner.spec.ts`](../apps/api/test/runs/run-planner.spec.ts) ([runs](runs.md)); the connector and the site of a Jira connector, the test of one with no URL and the headers per scheme, in [`tracker-sites.spec.ts`](../apps/api/test/connectors/tracker-sites.spec.ts), [`jira-site.spec.ts`](../apps/api/test/connectors/jira-site.spec.ts) and [`auth-headers.spec.ts`](../apps/api/test/connectors/auth-headers.spec.ts) ([providers](providers.md)); a listing whose server refuses the credential leaving the connector's status and the credential's validation as they were, in [`policy-refusals.spec.ts`](../apps/api/test/integration/policy-refusals.spec.ts).

Not tested: `CredentialSecretUtils` (the required fields per scheme and their order, the hint, the username); `expiredOn` and `endOfDay`; `CredentialProblemUtils`; `ConnectorRulesUtils.updateRefusal`; `ConnectorNamesUtils.serverNameOf` (its `toolPrefixOf` is the descriptor's — Claude Code's `ClaudeServerNameUtils`, tested in [`claude-server-name.spec.ts`](../apps/api/test/harnesses/claude-server-name.spec.ts)); `resolveForRun`'s own blocker (a key with no connector); `probeMcp`'s URL guard; `recordHarnessServers` name matching; `McpProbeClient`'s 401/403 detection; the mappers, and that no view's select reads `secret`; the `409` on a duplicate key; the uniqueness of the credential per connector.

Every spec, what it proves and its describes: [generated/connectors.md](generated/connectors.md#tests).
