# Policies

> **Owns** a member's Policy (D153): what their sessions may do beyond the code's permissions — their
> rules (a command run outside the sandbox, a tool of one of their connectors, a destination their
> Runner's proxy lets through) and their command secrets, each for the agents it names —, the code's
> fixed limits no rule opens, `/api/policies`, what a session's job carries of it and how the Runner
> applies it, the Machine confirmations (D160: what the member's machine lets out of the sandbox,
> `apps/runner/src/confirmations/` and `tillerly-runner policy confirm`), the Permission requests (D154:
> what a session asks its member, the dialog that answers it, `apps/web/src/features/permission-requests/`),
> and Policies, by agent (D155), in the sidebar after Outcomes (D156).
> **Depends on** [prompts-and-permissions](prompts-and-permissions.md), [connectors](connectors.md), [runs](runs.md) (what a session was refused), [actors](actors.md), [runner](runner.md), [tenancy](tenancy.md), [persistence](persistence.md), [app-shell](app-shell.md), [server-state](server-state.md), [api-boundary](api-boundary.md), [design-system](design-system.md), [runner-app](runner-app.md) (the window a Machine confirmation is asked in).
> **Depended on by** [runs](runs.md), [app-shell](app-shell.md).

An agent's permissions are the code's (`ACTOR_PROFILES`, [prompts-and-permissions](prompts-and-permissions.md#permissions)).
A member widens them for their own sessions (D153), in layers: the code's permissions, then the code's
**fixed limits**, then the member's **Policy** (an organization's ceiling between the two is not
built). A layer below never opens what one above closes: the API refuses a rule a fixed limit names,
and the Runner refuses the job again whatever it says. The Runner also runs outside the sandbox only
what **its machine confirmed** (D160, [below](#the-machine-confirmations-d160)): the API sends the
Policy, the machine decides what of it leaves the sandbox. And a running session **asks** its member
for what its Policy does not allow (D154), they answer in a dialog on any page of the dashboard, and
the answer comes back to its Runner ([below](#the-permission-requests-d154)). The words are those
of [`CONTEXT.md`](../CONTEXT.md): Policy, Rule, Command secret, Machine confirmation, Permission request.

## A rule and a command secret

| Kind | Target, as the member writes it | Stored as (`policy_rules.target`) | For |
| --- | --- | --- | --- |
| `command` | the whole command, run exactly as written, no argument added, `gcloud auth print-access-token`: the program and its arguments, one space apart — no operator, quote, variable, glob, redirection nor `~` (`POLICY_COMMAND`) | the words | an agent that runs commands: the Resolver |
| `tool` | a tool of one of the member's connectors, by its name; `*` for every tool of a custom MCP server (a connector the code integrates in no role) | the tool's name, `connector_id` beside it | any agent |
| `destination` | a host as the commands ask for it (`localhost`, `127.0.0.1`, a name, `*.domain`) and a port | `host:port` | the Resolver |

A **command secret** (`command_secrets`) is a variable (`SECRET_VARIABLE`, never a name of
`RESERVED_VARIABLE`) and the command that prints its value, for the agents it names (the Resolver). Only
the command is kept: the value is read on the member's machine, by their Runner, before each session.

Every rule and command secret is its member's own: `/api/policies` reads and writes the caller's alone, a
tool's rule names a connector of theirs (`ConnectorsService.get`, and the composite foreign key
`(connector_id, member_id)`), and it goes with its connector. There is no change of a rule: it is removed
and added again.

## The code's fixed limits

Checked by the API before a rule or a command secret is written (`PolicyLimitsUtils`, a table of rows
each listing its refusal — none when its limit holds —, the first given), and by the Runner again on
every job (`MemberPolicyUtils`, the same shape):

| Refusal | When |
| --- | --- |
| `AGENT_RUNS_NO_COMMAND` | a command, a destination or a command secret for an agent whose shell is `none` (`RUNS_COMMANDS`) |
| `COMMAND_NEVER_OUTSIDE_THE_SANDBOX` | a command — a rule's or a command secret's — whose program (its first word's last part, in lower case, its version dropped: `PROGRAM_VERSION`, so `/usr/bin/Python3.12` is `python`) is in `NEVER_OUTSIDE_THE_SANDBOX`: git, whose push is the Runner's alone (D86); a shell or an interpreter; what installs or runs a package, another program or the repository's own code, which the session writes; an editor or a pager, which opens a shell; what relays a connection |
| `DESTINATION_NEVER_REACHED` | the loopback (`localhost`, `127.0.0.1`) on the API's port |
| `ALL_TOOLS_OF_CUSTOM_SERVER_ONLY` | every tool (`*`) of a connector the code integrates in a role |
| `VARIABLE_RESERVED` | a variable that changes how a program or the sandbox's proxy starts (`PATH`, `NODE_OPTIONS`, `DYLD_*`, `HTTPS_PROXY`…: `RESERVED_VARIABLE`). The harness's own (Claude Code's `CLAUDE*`, `ANTHROPIC_*`) its adapter names (`HarnessAdapter.reservedEnvPrefixes`): the Runner refuses them, once it knows the job's harness; the API, which names no harness, does not |
| `POLICY_FULL` | one line more of a kind than a session's job carries — 50 commands, 50 destinations, 20 command secrets (`POLICY_CAPACITY`, from the protocol's `JOB_*_MAX`) —, counted before the write: past it every session of its agents would be refused. On Settings › Policies the count is read before the write, outside it: two lines added at the same instant may pass it by one, and the job is then refused as before ([below](#against-the-standards)); a Permission request's Always counts it again in the transaction that writes the rule, where two at once cannot (`PolicyRulesService.grant`). A tool has no bound |

The rest no rule opens either: the code hosts and the control plane by name, the link-local addresses
(the proxy, D133), the hidden files (`denyRead`).

## A session

```mermaid
sequenceDiagram
  participant P as RunPlannerService (API)
  participant Q as PolicyQueriesService
  participant C as RunConnectorsService
  participant R as LocalRunner (Runner)
  participant M as MachineConfirmationsService
  participant S as CommandSecretsService
  participant E as EgressService
  participant H as Harness (Claude Code)
  P->>Q: forSession(owner, agent)
  Q-->>P: tools, and commands · destinations · secrets
  P->>C: the session's connectors, the tools' ones too
  P->>P: policy.mcp += the tools; prompt += the variables and commands (PolicyPromptUtils)
  P->>R: job.memberPolicy (needs member_policy, D137)
  R->>R: the fixed limits again (MemberPolicyUtils)
  R->>M: grantsOf(job): the lines its machine confirmed (D160)
  M-->>R: the grants kept, or the run ends (a command secret refused)
  R->>S: each command secret confirmed, outside the sandbox, before the harness
  S-->>R: the values, or the run ends
  R->>E: open(…, allowedDestinations)
  R->>H: env += the values; excludedCommands + Bash(<command>), the commands confirmed only
  H-->>R: lines, each value written as its variable (RedactionUtils)
```

- **The API** (`SessionReadinessService.factsOf`): `memberPolicy` reads the rules and command secrets
  naming the session's agent (`PolicyRepository.forAgent`, two statements). Its tools join the session's
  grants and its connectors as the code's do — a tool's connector is resolved for the session, its grant
  `null` for every tool of a custom server (`ServerGrant.tools`, the union of a server's grants, `null`
  winning) —; the rest is the job's `memberPolicy`. The prompt gets a note naming each variable and
  command (`PolicyPromptUtils.noteOf`, `POLICY_PROMPT`), never a value, which the API never holds.
- **The wire** (D137): `memberPolicy` is a field of the job added optional with its default, read by
  every Runner; a job carrying a command, a destination or a command secret needs the capability
  `member_policy` (`RUN_CAPABILITY_NEEDS`), so an older Runner's run is refused before it is handed
  over (`RUNNER_LACKS_CAPABILITY`). Tools need none: they are grants of the policy, which any Runner
  reads.
- **The Runner** (`LocalRunner.runHeld`, `runIn`): the fixed limits checked first, a job past them never
  starts (`MEMBER_POLICY_REFUSED`). Then what its machine confirmed of the Policy
  (`MachineConfirmationsService.grantsOf`, [below](#the-machine-confirmations-d160)): a command not
  confirmed stays in the sandbox, a command secret not confirmed ends the run before its harness. Then
  each command secret confirmed is run by `CommandSecretsService` — never a
  shell (`execFile`), in the member's home, with the Runner's environment less its own secrets, at most
  `COMMAND_SECRET_TIMEOUT_MS` —; a command that fails or prints nothing ends the run before its harness,
  naming the variable and the exit code, never its output (`COMMAND_SECRET_FAILED`). The values go into
  the harness's environment (`RunEnvironmentUtils`, which also gives the command its environment: the
  Runner's less its own secrets); every line of the log, the last error line, the result's summary and
  the commands it was denied write each value as its variable (`RedactionUtils`, values of
  `REDACTED_MIN_CHARS` or more). The destinations go to the session's proxy, which lifts its loopback refusal for their host and
  port (`EgressRulesUtils.refusalOfAddress`), never on the local API's port, never a link-local
  address's — no confirmation guards a destination: the proxy's checks are its guard. The commands
  confirmed reach the harness's sandbox (`JobInSandbox.outsideCommands`, then
  `HarnessSandbox.outsideCommands`).
- **The Claude adapter** writes each command as `sandbox.excludedCommands` (the command alone, Claude
  Code's exact pattern: neither `:*` nor `*`) and an allow rule `Bash(<command>)`
  (`ClaudePermissionsUtils.commandPatternOf`): the command with another argument runs in the sandbox; an
  excluded command still needs its rule, and a compound command leaves the sandbox only when each of its
  parts is excluded (Claude Code 2.1.280, read in its binary).

## The Machine confirmations (D160)

The control plane sends the Policy; **the member's machine decides what of it leaves the sandbox**.
In
[`apps/runner/src/confirmations/`](../apps/runner/src/confirmations/confirmations.module.ts): a
compromised API could send a command the fixed limits do not name — they are a list of names, never a
boundary —, and a confirmation born on the machine, from the line the Runner will run, on a channel the
API does not reach, is what stops it.

- **A line** (`confirmationLineSchema`, the Runner's own contract `confirmations.validators.ts`, never the
  protocol's): a command run outside the sandbox (`variable` null), or a command secret's variable and
  command. Compared by its **exact words** (`ConfirmationLinesUtils`): a command the API sends with
  another argument is a line not confirmed, asked again. A job's destinations are not lines.
- **Kept** in `<dataDir>/runner/confirmations.json` (`RunnerConfig.confirmationsPath`, `0600` through
  `JsonFileService`, `confirmationsFileSchema`): the lines confirmed, each with an id and when, under
  **the pairing they belong to** — a fingerprint of the credentials (`pairingOf`: an HMAC-SHA256 of the
  control plane's URL and the token with **the machine key**, never the token; D176) —, so a
  machine paired again finds none. The machine key, `<dataDir>/runner/machine.key`
  ([`MachineKeyService`](../apps/runner/src/confirmations/machine-key.service.ts), `RunnerConfig.machineKeyPath`),
  is 32 random bytes made at its first use — by the Runner or by `policy confirm`, whichever asks first,
  an exclusive create —, `0600` in a `0700` folder, never sent: the control plane knows the URL and the
  token, never the key, so it cannot write a file this machine reads as confirmed. A key that is not 32
  bytes is refused (`MACHINE_KEY_UNREADABLE`), never replaced; removing it asks every line again. Lines
  kept under a plain SHA-256 fingerprint, an older Runner's, are under another pairing, so they are
  asked again, once: migrating them would trust the value being fixed. Nothing of a
  refusal is kept: a line refused is asked again at the next job. The writes of one process run
  one after the other (`MachineConfirmationsService.write`), so two jobs confirmed at once are both kept.
- **Asked before the harness** (`LocalRunner.runIn`, after the working area, before the command
  secrets): `grantsOf` takes the job's lines its machine has not confirmed and answers them by **a table
  of ways**, the first that holds — nothing unconfirmed: granted, nothing asked; a [Runner app](runner-app.md)
  watching the control socket (`GET /watch`, which `ControlServer` tells through `watching`): asked —;
  else **refused at once**. Asked, the job is added to `asking` (a `BehaviorSubject`: its id, its run, the
  keys of its tickets, the lines, when), which the control socket's state carries
  ([runner](runner.md#the-control-socket-d157)); the app's window **Confirm on this machine** answers
  every line at once (`POST /confirmations`, `answer`). The session waits **within its timeout**:
  the wait is taken from its harness's (`ActiveJob.waitedMs`, `HarnessProcessService`). A cancel or the
  Runner's stop ends the wait (`CONFIRMATION_STOPPED`) and **the job as its stop says** — cancelled, or
  interrupted —, as any job stopped before its harness (`RunOutcomeUtils.stoppedResultOf`, [runner](runner.md)),
  never as one its Runner refused; no answer within the timeout ends it not started,
  `CONFIRMATION_NOT_ANSWERED`. **The Runner app gone** while a job waits — it quit, its watch closed
  (`watching(false)`) — answers the job as one with no app to ask: refused at once, never left waiting
  for an answer nobody can give.
- **What follows an answer**: what is confirmed is **read again once answered**, never from before the
  wait — a line removed from Confirmed on this machine meanwhile is not let out, a command secret removed
  ends the run as one refused —; confirmed, the lines are kept and the job runs them; refused — or with no
  app to ask —, **a command stays in the sandbox**, the session starting without it, and its log says so
  ("<command> stays in the sandbox: not confirmed on this machine (refused in the Runner app)", or "(no
  Runner app to ask: confirm it with tillerly-runner policy confirm '<command>')"); **a command secret
  ends the run** before its harness, as one whose command failed: `COMMAND_SECRET_NOT_CONFIRMED`,
  naming the variable and how to confirm it, never a value.
- **Removed** from Settings of this machine's **Confirmed on this machine** (`DELETE
  /confirmations/:id`, `forget`): asked again at the next job that needs it.
- **From a terminal**, on a machine with no Runner app: `tillerly-runner policy confirm [--secret
  NAME] '<command>'` ([`policy-commands.service.ts`](../apps/runner/src/confirmations/policy-commands.service.ts),
  `PolicyCommandsModule`, an application of its own: no pairing, no connection, no server), the line kept
  as the app's are and printed ("Confirmed on this machine: <command> fills $NAME"); refused
  `CONFIRMATION_NOT_PAIRED` on a machine not paired.
- **The sessions never answer for their machine**: the control socket is a Unix socket, and a confined
  session's sandbox reaches none (`allowAllUnixSockets: false`, written explicitly by
  `ClaudeSettingsUtils`, [harness](harness.md)).

```mermaid
sequenceDiagram
  participant API
  participant R as LocalRunner
  participant M as MachineConfirmationsService
  participant F as confirmations.json
  participant C as ControlServer (control.sock)
  participant A as Runner app
  participant H as Harness
  API->>R: job (memberPolicy: commands, command secrets)
  R->>M: grantsOf(runId, tickets, grants, signal, timeoutMs)
  M->>F: the lines confirmed under this pairing
  alt every line confirmed
    M-->>R: the grants as given
  else a Runner app watching GET /watch
    M->>C: asking += the job (its tickets, its lines)
    C-->>A: event: status (asking)
    A->>A: Confirm on this machine, opened by itself, in front
    alt Confirm
      A->>C: POST /confirmations {id, confirmed: true}
      C->>M: answer
      M->>F: the lines kept (one write after the other)
      M-->>R: the grants, the wait (waitedMs)
    else Refuse
      A->>C: POST /confirmations {id, confirmed: false}
      M-->>R: the commands left out; a command secret: COMMAND_SECRET_NOT_CONFIRMED
    else the Runner app gone (watching false)
      M-->>R: refused as with no app to ask
    else cancelled, or the Runner stopped
      M-->>R: CONFIRMATION_STOPPED: the job ends cancelled · interrupted
    else the timeout passed
      M-->>R: CONFIRMATION_NOT_ANSWERED: not started
    end
    M->>F: what is confirmed, read again: a line removed meanwhile left out
  else no Runner app
    M-->>R: refused at once, the log naming tillerly-runner policy confirm
  end
  R->>H: excludedCommands: the commands confirmed only; its timeout less the wait
```

## The page

Policies (`/policies`, in the sidebar after Outcomes with a shield, D156; by agent, D155): **a
tab per agent**, those that run commands first, the one open in the URL (`?agent=`, `agent-tabs.ts`), each
with the count of the member's lines for it. A tab says whether its agent runs commands, then:

- **Refused recently**, when there is any: what its agent's sessions of the last
  `POLICY_REFUSALS_WINDOW_DAYS` (14) were refused that a rule can allow (`GET /api/policies/refusals`,
  below), each with how many sessions, when last — a link to the last — and **Allow**, which opens the
  rule's dialog filled (`refusals.ts`). A rule written reads it again: what it allows leaves it.
- **Tools**, by MCP server (`servers.ts`): the code's — the workflow server's, the Runner's, each
  connector's that fills a role (`AgentGrantsView.servers`) — and the member's tool rules together, the
  code's marked *code* and locked, the member's *yours* and removable; a server's tools behind its row.
  **Allow a tool** opens the picker: a connector, its tools read from its server now
  (`GET /api/policies/connectors/:id/tools`, `picker.ts`) as checkboxes — those the agent has checked and
  locked, every tool (`*`) for a custom server —, and a tool typed by its name, always (a tool beyond
  the list, or a server that cannot be read, which says why); only a connector that is an MCP server is
  offered (`pickableConnectorsOf`): a site whose tools are another server's is not; a rule per tool ticked (`useAddToolRules`, one after the other).
- For an agent that runs commands, **Commands outside the sandbox**, **Network** (the destinations) and
  **Command secrets**: each line the member's, removable (an alert dialog naming a rule or a command
  secret and the agents it is for), its empty sentence otherwise; **Allow a command**, **Allow a host**,
  **Add a secret**. A line is for the tab's agent, and for those ticked under "Also for" in its dialog.
- **Always refused**: one sentence; the programs no rule lets out, by kind (`ProgramKind`), on demand.

| Part | What it states |
| --- | --- |
| Question | *What may this agent do, and what was it refused?* |
| Primary action | Allow — a refused line's, or a section's |
| States | loading, a skeleton (`PolicySkeleton`); nothing refused: no section; a section empty; a server's tools not read: why, and the field of a name; error (the page's); a refusal in its dialog or beside its Remove |
| Words | Policy, Rule, Command secret (glossary) |

## The endpoints of the page (D155)

- `GET /api/policies` gives each agent the servers the code gives it tools on (`CodeGrantsUtils`): the
  workflow's, the Runner's, and for each role its access reaches, the member's connectors that can fill it
  grouped by the server their tools are on (`IntegrationsUtils.toolsOf`), with the role's fillers — a
  project picks which one a session uses.
- `GET /api/policies/connectors/:id/tools` (`ConnectorToolsService`, [connectors](connectors.md)): the
  member's connector's tools read from its server now, with its stored credential, nothing written and
  nothing stored; when its server cannot be read — the harness's own login, no MCP
  server, no address, no credential, refused, no answer (`ToolListingUtils`) —, the code's list of it if
  it has one (`source: 'integration'`), and why (`miss`).
- `GET /api/policies/refusals?agent=` (`PolicyRefusalsService`): its agent's sessions of the member of the last
  `POLICY_REFUSALS_WINDOW_DAYS`, read by `RunRefusalsModule` ([runs](runs.md)) in two statements — the
  tools its harness denied, the hosts its proxy refused as `loopback`, never on the API's port —; a denied
  tool kept when it is one of a connector of the member's (`ConnectorNamesUtils.toolOf`, its harness's
  naming, the longest server's name winning) and a valid tool name, a host when it is a valid
  destination; each dropped when a rule of the agent's allows it already. `Bash` names no command: a
  command the sandbox refused is never listed.

## Where it lives

| What | Where |
| --- | --- |
| The protocol: a command, a destination, a command secret, the job's `memberPolicy`, the fixed limits, the capability; a Permission request's kind, answer, the request the Runner posts (`permissionAskedSchema`) and the answer it is sent (`permissionAnsweredSchema`), their bounds (`PERMISSION_TARGET_MAX`, `PERMISSION_DETAIL_MAX`) and their capability (`PERMISSION_REQUESTS_CAPABILITY`) | `apps/runner/src/protocol/policies/` |
| The module, its contract and its controller | `apps/api/src/policies/` (`policies.validators.ts` — the views too, schemas (D177) —, `.types.ts`, `.interface.ts`, `.errors.ts`, `.constants.ts`, `policies-internal.interface.ts` — `PolicyLimitRow`, which carries a domain error, out of the contracts (D177) —, `policies.controller.ts`, `policies.service.ts`, `policies.module.ts`) |
| The rows, their mapper and the reads of a session | `policy.repository.ts`, `prisma/prisma-policy.repository.ts`, `prisma/prisma-policy.types.ts`, `policy.mapper.ts`, `policy-queries.service.ts` |
| The fixed limits and the prompt's note | `utils/policy-limits.utils.ts`, `utils/policy-prompt.utils.ts` |
| The tables | `policy_rules`, `command_secrets` (the migration, [persistence](persistence.md)) |
| A session's grants | `apps/api/src/runs/planning/session-readiness.service.ts`, `run-planner.service.ts`, `utils/session-policy.utils.ts`, `remote-runner/remote-runner.constants.ts` ([runs](runs.md)) |
| The Runner | `apps/runner/src/sessions/command-secrets.service.ts`, `sessions.errors.ts`, `utils/member-policy.utils.ts`, `utils/redaction.utils.ts`, `local-runner.service.ts`; `egress/utils/egress-rules.utils.ts`; `harnesses/claude/utils/claude-settings.utils.ts`, `claude-permissions.utils.ts` ([runner](runner.md)) |
| The Machine confirmations (D160) | [`apps/runner/src/confirmations/`](../apps/runner/src/confirmations/confirmations.module.ts): `ConfirmationsModule` (imports `ControlPlaneModule` for the credentials), `MachineConfirmationsService` (`grantsOf`, `asking`, `confirmed`, `answer`, `confirm`, `forget`, `watching`), `utils/confirmation-lines.utils.ts` (`ConfirmationLinesUtils`: the lines, the grants kept, the pairing's fingerprint, the file's changes, the log's line), the contract (`confirmations.validators.ts`, `.types.ts`, `.interface.ts`, `.constants.ts` — `CONFIRMATION_ID_MAX`, `POLICY_COMMAND`, `POLICY_CONFIRM_COMMAND` —, `.errors.ts`); `tillerly-runner policy confirm`: `policy-commands.module.ts`, `policy-commands.service.ts`, wired in `runner/main.ts`; the socket's writes in `apps/runner/src/control/` ([runner](runner.md#the-control-socket-d157)); the window and its section in the [Runner app](runner-app.md) |
| The code's tools by server, what an agent was refused | `utils/code-grants.utils.ts`, `utils/policy-refusals.utils.ts`, `policy-refusals.service.ts`; the runs' reads, `apps/api/src/runs/refusals/` ([runs](runs.md)); a connector's tools, `apps/api/src/connectors/probes/connector-tools.service.ts`, `utils/tool-listing.utils.ts` ([connectors](connectors.md)) |
| The page | `apps/web/src/features/policies/` (`PoliciesPage.tsx`, `agent-tabs.ts`, `servers.ts`, `refusals.ts`, `picker.ts`, `sections.ts`, `form.ts`, `components/`; `policiesKeys` exported, for an answer's Always), `lib/i18n/en/policies.ts` |
| The Permission requests on the dashboard (D154, [below](#the-dialog-the-sidebars-line-and-the-sessions-page)) | [`apps/web/src/features/permission-requests/`](../apps/web/src/features/permission-requests/index.ts): `api.ts`, `keys.ts`, `queries.ts`, `requests.ts` (what is shown, the words by kind, the answers offered, the toast, a request's state), `put-aside.ts` (what Later put aside, a context), `use-armed.ts`, `components/` (`PermissionRequestsProvider`, `PermissionRequestDialog`, `RequestAsked`, `PermissionRequestsLine`, `RunPermissionRequests`); `lib/i18n/en/permissionRequests.ts`; mounted by the frame (`app/shell/AppShell.tsx`, [app-shell](app-shell.md)) and the session's page (`features/runs/components/RunDetail.tsx`, [runs](runs.md)); the fixture `mocks/fixtures/permission-requests.ts` |
| A rule written for another module, checked or granted in its transaction (D154) | `policy-rules.service.ts` (`PolicyRulesService`: `checked`, `allowed`, `grant`, exported; `PoliciesService.addRule` checks through it), `PolicyRepository.grantRule` |
| The Permission requests on the Runner (D154, [runner](runner.md#the-permission-requests-d154)) | [`apps/runner/src/permissions/`](../apps/runner/src/permissions/permissions.module.ts): `PermissionsModule`, `PermissionRequestsService` (a session's requests, its answers kept, the waits, the proxy's `destination`), `SessionPermissionsService` (`ask_permission`'s flow, a command confirmed on the machine), `utils/outside-commands.utils.ts` (the fixed limits outside the sandbox, shared with the job's check), `utils/permission-asks.utils.ts`, the contract (`permissions.interface.ts`, `.types.ts`, `.constants.ts`, `.errors.ts`); `ask_permission` in `ticket-tools/ticket-tools.server.ts`; the prompt read and answered by the harness (`HarnessAdapter.permissionReadingOf`, `permissionAnswerOf`, `harnesses/harnesses.validators.ts`, the Claude adapter, [harness](harness.md)); the proxy's hold (`egress/egress-proxy.server.ts`, `ASKED_REFUSALS`, `PERMISSION_CONNECT_HOLD_MS`, [prompts-and-permissions](prompts-and-permissions.md)); the outbox's kind `permission` and the event `permission-answered` (`connection/runner-events.service.ts`) |
| The Permission requests (D154, [below](#the-permission-requests-d154)) | [`apps/api/src/permission-requests/`](../apps/api/src/permission-requests/permission-requests.module.ts): `PermissionRequestsModule` (imports `RunsModule`, `PoliciesModule`, `RunnersModule`), the contract (`permission-requests.validators.ts`, `.types.ts`, `.interface.ts`, `.errors.ts`, `.constants.ts`), `permission-requests.controller.ts` (the dashboard's), `runner-permission-requests.controller.ts` (the Runner's), `permission-requests.service.ts`, `permission-requests.listener.ts`, `permission-request-queries.service.ts` (exported, for the notifications), `permission-request.repository.ts`, `permission-request.mapper.ts`, `prisma/prisma-permission-request.repository.ts`, `prisma/prisma-permission-request.types.ts`, `prisma/prisma-permission-request.queries.ts` (the `where` of a request still waiting, the runs a status is listed of), `utils/always-rule.utils.ts`, `utils/permission-answer-rules.utils.ts`; the table `permission_requests` (the migration, [persistence](persistence.md)); the Runners' channel `apps/api/src/runs/remote-runner/runner-channel.service.ts` ([runs](runs.md#what-another-module-asks-of-the-runners-channel-d154)); the notification `apps/api/src/notifications/` (`NotificationsListener`, `NotificationMapper.ofPermissionRequest`, `NotificationTitleUtils.ofPermissionRequest`); the protocol `apps/runner/src/protocol/policies/` (`permissionAskedSchema`, `permissionAnsweredSchema`, `PERMISSION_REQUESTS_CAPABILITY`) and `runs/remote-runner/remote-runner.constants.ts` (`RUN_REPORTS.permissions`, `RUNNER_EVENTS.permissionAnswered`) |

## Gotchas

- **Outside the sandbox nothing of the sandbox holds.** A command a rule excludes runs with the member's
  files and network: the proxy, `denyRead` and the tickets' protected git data do not apply to it. The
  fixed limits are a deterrent on its program's name, not a guarantee; the section's description says
  so, and the member's rule is the guard.
- **A command runs exactly as written**. A
  prefix would let the agent add a flag — `kubectl get pods --kubeconfig=<a file it wrote in the
  sandbox>` — that has the program run what that file names, outside the sandbox. Many programs read a
  configuration of the home the sandbox writes (`~/.kube/config`, `~/.aws/config`): a rule for such a
  program trusts that file too.
- **The control plane sends commands** (D6 amended by D153, then by D160). The fixed limits alone let
  out a command they do not name; the Runner runs outside the sandbox only the
  lines its machine confirmed ([above](#the-machine-confirmations-d160)). What a confirmation does not
  guard: a destination, which the proxy's checks guard; and a line once confirmed — a command whose
  program reads a file the sandbox writes (the gotcha above) stays such a command.
- **A line confirmed from a terminal is seen by the Runner at its next job, by the Runner app later.**
  `tillerly-runner policy confirm` writes `confirmations.json` from its own process: the running Runner
  reads the file again before every job, but tells its control socket's watchers only at its next
  change, so Confirmed on this machine shows the line then. Its writes and the Runner's are serialized
  within each process only: two at the same instant keep the last.
- **Confirmed lines belong to the pairing.** Pair the machine again (Pair again…, a revocation) and
  every line is asked again; the old file is left in place, unread, and rewritten at the next
  confirmation.
- **A destination is matched by the host the command asks for.** A rule for `localhost:5432` does not
  let `127.0.0.1:5432` through, nor the reverse: the proxy compares the name before it resolves it.
- **A command secret is run before every session of its agents**, not once: a sign-in that waits for a
  person is stopped after `COMMAND_SECRET_TIMEOUT_MS`, and the session does not start. A token shorter
  than its session's timeout expires during it.
- **The redaction hides a value as it is printed**: a value encoded (base64, URL-escaped) or split
  across lines is not recognized; one escaped by JSON is. So **redact before you cut or
  encode**: a value cut in two is no longer found, and its first half leaves — a Permission request's
  detail, cut to `PERMISSION_DETAIL_MAX` (2,000 characters), is redacted first, then cut.
- **A Runner without the capability `member_policy`** runs no job carrying a command, a destination or a command secret
  (`RUNNER_LACKS_CAPABILITY`): its member updates it. Its tools still reach it.
- **Always on a Policy full of its kind is refused `POLICY_FULL`**, even when the rule it names exists
  already for another agent: the count is checked before the write, as Settings › Policies does, and
  again in the write's transaction, and neither knows the write would only add an agent. Once or This
  session still answer it.
- **Always is offered by the code's fixed limits only** (`alwaysOffered`): a command the Planner asks
  is never offered — it runs no command —, nor is a command with an operator or a quote, which no rule
  writes. A Policy full of the kind is found when the answer is written, never in the list.
- **A Permission request asked by a Runner whose stream is down is posted through its outbox** and
  arrives once the API follows the run again (its hello): a post for a run the API no longer follows
  is `404 RUNNER_RUN_UNKNOWN` and the Runner drops it; its session's wait ends as any wait does (below, the Runner's side).

## Against the standards

- **Settings › Policies counts a Policy's room before it writes, outside the write** (`POLICY_FULL`):
  `PoliciesService.addRule` (through `PolicyRulesService.checked`) and `addCommandSecret` read the count,
  then insert — a read-then-write, so two lines added at the same instant may pass the capacity by one,
  and the next job is refused past the protocol's `JOB_*_MAX`, as before. The Always door of a Permission request
  counts again in its transaction (`PolicyRulesService.grant`). Closing this door the
  same way runs the count and the insert in one `Transactions.run`, which first needs `addRule`'s and
  `addCommandSecret`'s unique violation read without aborting it (a part behind a savepoint, its
  index named, as `grantRule`).
- **The Machine confirmations write their file from two processes** (D160): the Runner and
  `tillerly-runner policy confirm` each serialize their own writes, not each other's — a line lost in a
  race is asked again at the next job, never let out unasked. A lock of the file, or the command asking
  the running Runner on its socket, would close it.

- **The Runner reads `process.env` for a command secret's environment** (`CommandSecretsService`), as
  `RunEnvironmentUtils` does for the harness's — an allowlist instead is the planned work of
  [security](security.md#against-the-standards).
- **A destination's host is a name or an IPv4 address**: an IPv6 one cannot be named, and `*.domain`
  is compared by its suffix only.

- **Policies by agent (D155):** a refused line's Allow
  is named by its kind ("Allow a host"), not its target, and after a successful Allow its row goes and
  the focus with it; a server's row is named "Show the tools of …" rather than by what it shows; the
  dialogs' `opened` key is redundant with a dialog that unmounts on close; `LINES.tool`, `RULE_BODIES.tool`
  and `RuleFormValues.connectorId/tool` survive from the page before it went by agent, the last only to seed the picker;
  `toggledTools` and `toggledAgents` are one operation twice; `FOR_EVERY_AGENT` restates the API's
  `AGENT_RUNS_NO_COMMAND`; a failed read of the connectors takes the whole page, though only the picker
  needs them; the picker's "fix it on Settings › Connectors" has no link; a connector's write does not
  read the Policy again (`connectors/queries.ts`); Refused recently appears once read, pushing Tools down.
  On the API's side, `PoliciesService.connectorTools` reads the connector twice (`connectors.get`, then
  `ConnectorToolsService`), and `CodeGrantsUtils` writes a connector's `{id, key, name}` as the mapper's
  `toPolicyConnector` does.

## Tests

| Spec | What it proves |
| --- | --- |
| `apps/api/test/policies/policies.spec.ts` | the fixed limits by kind, the Policy's room alone (`factsOfRoom`, what Always's transaction counts), a command written as a line refused by the schema, the prompt's note, the mapper's rows, the capability a job needs |
| `apps/api/test/integration/policies.spec.ts` | on PostgreSQL: two writes of one rule at once keep one, a tool's rule goes with its connector and never names a colleague's, a session reads its agent's only, the hand-written constraints by name |
| `apps/api/test/isolation/policies.isolation.spec.ts` | the seven doors: another organization's or a teammate's rule, command secret or connector is not found, their connectors and refusals are never in the caller's |
| `apps/api/test/policies/code-grants.spec.ts`, `policy-refusals.spec.ts` | the code's servers by agent; a denied tool matched to its connector, dropped when allowed or not the member's |
| `apps/api/test/integration/policy-refusals.spec.ts` | on PostgreSQL: the refusals by agent, member and window, counted, the newest session; a connector's tools read without a write |
| `apps/api/test/runs/run-planner.spec.ts` | the job carries the member's grants, the tool's connector is asked for, the prompt names the variable |
| `apps/api/test/harnesses/claude-settings.spec.ts` | `excludedCommands` and `Bash(<command>)`, exactly, never `:*`; no Unix socket reached from the sandbox (`allowAllUnixSockets: false`, D160) |
| `apps/runner/test/sessions/member-policy.spec.ts` | a command secret in the harness's environment and never in the log, nor in what its session's Permission requests carry (`LocalRunner` gives them its redaction, D154), one that fails never starts the harness, the fixed limits again; a command secret this machine has not confirmed, with no Runner app to ask, never runs nor does its harness, the refusal naming how to confirm it; a confined session's command not confirmed left in the sandbox and said in its log, then let out once confirmed; the Runner stopped while a job waits for its machine ends it interrupted, no harness started (`machineConfirmationsOver` of `local-runner-fixtures.ts`) |
| `apps/runner/test/confirmations/machine-confirmations.spec.ts` | `MachineConfirmationsService` (D160): nothing asked for a Policy with nothing outside the sandbox; with no app, a command left in the sandbox at once and a command secret ending the run; with an app, a job's lines confirmed (kept, the next job asks nothing) or refused (nothing kept, asked again); a command with another argument asked again; a machine paired again confirms nothing; a wait stopped, a wait past the timeout; the Runner app gone while a job waits, answered as with no app; a line or a command secret removed while a job waits, not let out (read again once answered); two jobs confirmed at once both kept; an answer to no job and a line not kept refused; a line removed asked again; `policy confirm` refused on a machine not paired, and kept with `--secret`; `ConfirmationLinesUtils`: the pairing's fingerprint holds neither token nor URL, a line confirmed twice kept once |
| `apps/runner/test/control/control-server.spec.ts` | the socket's writes ([runner](runner.md#tests)): a job waiting told on `GET /watch`, let out by `POST /confirmations` and kept, removed by `DELETE`; a method a path does not take, a path not served, an answer it cannot read refused |
| `apps/runner/test/egress/egress-rules.spec.ts` | the loopback lifted for a destination's host and port, never on the local API's port, never a link-local address |
| `apps/web/src/features/policies/PoliciesPage.test.tsx` | a tab per agent, the tools by server, a refused host allowed, tools picked from a server, the removals, a line refused before it is sent |
| `e2e/tests/policies.spec.ts` | the member allows a host the Resolver was refused, a command and a command secret, git refused with why, the Planner's tab — no command, the Runner's server with `ask_permission` —, all three removed |
| `e2e/tests/runner-app.spec.ts` | a command secret confirmed in the Runner app's window, then removed from Settings of this machine (D160, [runner-app](runner-app.md#tests)) |

## The Permission requests (D154)

A running session asks its member for what their Policy does not allow —
a command outside the sandbox, a tool of an MCP server its agent is not granted, a destination the
Runner's proxy refuses —: its Runner posts a **Permission request**, the member answers it on the
dashboard ([its dialog](#the-dialog-the-sidebars-line-and-the-sessions-page)), and the answer goes back to the Runner. Every agent may ask:
`RUNNER_GRANTS` gives each the Runner's tool `ask_permission` (`RUNNER_TOOLS.ask`; `RunnerAccess`
`none` grants it alone, `every_tool` the worktree's tools beside it), so Policies shows the Runner's
server in every agent's tab.

- **The row** (`permission_requests`, written by `apps/api/src/permission-requests/` alone): its id is
  the Runner's uuid, its organization and member its run's; `kind`, `target`, `detail`, `status`
  (`pending` → `allowed` · `denied` · `closed`), `answer`, `asked_at`, `answered_at`. One pending by
  run, kind and target (`permission_requests_one_pending`); the status and its answer held
  together by `CHECK`s ([persistence](persistence.md)).
- **Asked** — `POST /api/runner/runs/:id/permission-requests` (`RUN_REPORTS.permissions`, body
  `permissionAskedSchema`, `204`), from the Runner's outbox: only for a run its member's Runner
  holds (`RunnerChannelService.assertHeldBy`, `404 RUNNER_RUN_UNKNOWN` otherwise). In one
  transaction the run is read **running** — its organization and member are the request's — **and
  locked `FOR SHARE`** (`$queryRaw`, its row parsed by `runningRunOwnerRowsSchema`), the row inserted and
  `PermissionRequestAsked` appended to the outbox. The lock is what keeps a request from outliving its
  run: the `UPDATE` that ends the run waits for the request's commit, so the close its `RunFinished`
  triggers sees it; a run whose end is written first is read no longer, and one whose end commits while
  the read waits is a serialization failure (`40001`, which Prisma reports for a raw statement as
  `P2010`: `PrismaErrorsUtils.isTransactionConflict` reads it), the transaction run again and the run
  then read ended. A post sent again under its id is stored once (the primary key's collision read as
  known); another pending one for the same target is `409 PERMISSION_REQUEST_PENDING`, those posted at
  once included; a run no longer running `409 PERMISSION_REQUEST_SESSION_ENDED`.
- **Told** — `NotificationsListener` hears `PermissionRequestAsked` and tells the member's Runner app
  `permission_request` while the request is still pending and its run running
  (`PermissionRequestQueriesService.pending`): the run's first ticket as `ticketKey`, the
  target cut to `NOTIFICATION_TITLE_MAX` as its title, the session's page (`/runs/<id>`) as its link.
  Never muted (D161): the API filters the member's mutes before it sends, and the column's
  `CHECK` refuses `permission_request` among them. Fresh and once, as the others
  (`ToldEventsUtils`). A request still pending is counted, always, by the summary a stream of the
  member's app begins with (`waiting`, `PermissionRequestQueriesService.countPending`).
- **Read** — `GET /api/permission-requests?status=` (`pending` for the dialog and the sidebar's line),
  `?runId=` (a session's page, every status), or both — one of them at least, `400` otherwise:
  the member's, oldest first — a teammate's run lists none —, a pending one only while its run runs
  (`LISTED_RUN_OF_STATUS`, `prisma-permission-request.queries.ts`, `ANY_STATUS` for a run's): one whose
  run ended before its close landed is answered by no one —, each with its session — `actorType`, `slot`, `slotName`, `ticketKeys` —
  and `alwaysOffered`: the rule Always would write (`AlwaysRuleUtils`) — a command as a rule writes it
  (`policyCommandSchema`), a destination `host:port` (`DESTINATION_TARGET`, `policyDestinationSchema`),
  a tool read back to one of the member's connectors by the run's harness (`ConnectorNamesUtils.toolOf`,
  the longest server's name winning, as Refused recently reads it) — that no fixed limit refuses
  (`PolicyRulesService.allowed`). Three statements whatever the rows.
- **Answered** — `POST /api/permission-requests/:id/answer` `{ answer }` (`200`, the view): refused by a
  rule table read first (`PermissionAnswerRulesUtils`, below), then **one conditional write** — the
  member's, `pending`, its run `running` (`updateMany` with the run's relation) — whose miss is said by
  the same table read again (`assertAffectedOr`). **Always** (`ANSWER_WRITES_RULE`) also writes the
  rule, for the run's agent. Before the transaction, `PolicyRulesService.checked` refuses it by the
  fixed limits and a first count of `POLICY_FULL`, as Settings › Policies does. **In the answer's
  transaction**, `PolicyRulesService.grant` counts the member's rules of its kind again
  (`PolicyRepository.ruleCount`, through `Transactions`' client) and refuses `POLICY_FULL` there — two
  Always at once past the room are a write skew `Serializable` refuses, and the one run again counts
  the other's rule —, then writes it (`PolicyRepository.grantRule`): inserted unless the member has one
  of that target — a `create` as a part of the transaction, behind a savepoint (`Transactions.run`):
  the collision of the one index its kind may meet (`POLICY_RULE_KEY_OF_KIND`:
  `policy_rules_member_target_key`, a tool's `policy_rules_member_tool_key`) passed over and undone,
  any other refusal thrown; never `createMany`'s `skipDuplicates`, a bare `ON CONFLICT DO NOTHING`
  that would skip any index's collision (`NO_SKIP_DUPLICATES`, a rule of `eslint.config.mjs`) —, then given the agent
  when it lacks it — a rule that exists is never an error, two
  agents' Always at once leave one rule with both. A refusal there undoes the answer: the request stays
  pending. Once committed, the answer is pushed on the
  member's stream as `permission-answered` (`{ runId, requestId, answer }`), **only when its hello said
  `permission_requests`** (`RunnerChannelService.pushWith`).
- **Closed with its run** — `PermissionRequestsListener` hears the outbox's `RunFinished`, which every
  ending appends (a finish, a cancel, a member's cancel, an interruption), and closes what the run left
  pending (`closeOfRun`), delivered again or not.
- **Sent again at the hello** — on each Runner whose hello is handled with the capability
  (`RunnerChannelService.arrivalsWith`), the answers to the requests of the runs it holds that still run
  are pushed again, read in one statement (`answeredOfRuns`); the Runner ignores, by its id, one it
  applied. A failure is logged: the next hello sends them again.

| Refusal of an answer, in order | Code |
| --- | --- |
| no request of the member's organization | `404 PERMISSION_REQUEST_NOT_FOUND` |
| a teammate's | `403 PERMISSION_REQUEST_NOT_YOURS` |
| answered already | `409 PERMISSION_REQUEST_ANSWERED` |
| closed, or its run no longer running | `409 PERMISSION_REQUEST_SESSION_ENDED` |
| Always on a target that names no rule the fixed limits let be written | `409 PERMISSION_ALWAYS_NOT_OFFERED` |
| Always refused by a fixed limit or a Policy full of its kind | the limit's (`POLICY_FULL`, …, [above](#the-codes-fixed-limits)) |

```mermaid
stateDiagram-v2
  [*] --> pending: POST /api/runner/runs/:id/permission-requests
  pending --> allowed: answered once, session or always (always + its rule, one transaction)
  pending --> denied: answered deny
  pending --> closed: RunFinished (PermissionRequestsListener)
  allowed --> [*]
  denied --> [*]
  closed --> [*]
```

```mermaid
sequenceDiagram
  participant R as Runner (outbox)
  participant C as RunnerPermissionRequestsController
  participant S as PermissionRequestsService
  participant DB as permission_requests
  participant N as NotificationsListener
  participant D as Dashboard
  participant P as PolicyRulesService
  participant CH as RunnerChannelService
  R->>C: POST /api/runner/runs/:id/permission-requests
  C->>S: ask(runner, runId, asked)
  S->>CH: assertHeldBy (404 RUNNER_RUN_UNKNOWN)
  S->>DB: run running, FOR SHARE; insert + PermissionRequestAsked (one transaction)
  DB-->>N: PermissionRequestAsked (outbox)
  N->>R: notification permission_request (the Runner app)
  D->>S: GET /api/permission-requests?status=pending
  D->>S: POST /api/permission-requests/:id/answer
  S->>S: PermissionAnswerRulesUtils (404 · 403 · 409)
  S->>P: checked(always's rule): the fixed limits, a first count
  S->>DB: updateMany pending + run running; always: P.grant — counted again, written (one transaction)
  S->>CH: pushWith(permission_requests): permission-answered
  CH->>R: event permission-answered
  Note over CH,R: at the next hello with the capability: the answers sent again
```

**Tests.** [`permission-requests.spec.ts`](../apps/api/test/permission-requests/permission-requests.spec.ts):
`AlwaysRuleUtils` by kind — a command as written, one with an operator none, a destination `host:port`
and what is not one, a tool read back to the connector that leaves the fewest characters, a tool of no
connector or a run of no known harness none —, `PermissionAnswerRulesUtils` in its order, the mapper's
view, event, write, stream event and the locked read's run.
[`integration/permission-requests.spec.ts`](../apps/api/test/integration/permission-requests.spec.ts),
on the service started whole over PostgreSQL, each way a wait ends its own case: asked and listed,
posted again stored once, another pending refused, the Runner app told; answered once, session, deny;
a second answer refused; Always writing a command's rule and a destination's, and giving an existing
tool's rule the run's agent; a tool of no connector not offered and Always refused; a Planner's command
not offered; **two answers at once, exactly one taken**; cancelled → closed by `RunFinished` and the
answer refused; a run ended before its close neither listed nor told, its answer refused and left
pending; **a request written but not committed when its run's end is written: the end waits, and its
`RunFinished` closes it** (the post's transaction held open); **posts racing the run's end written,
`Promise.allSettled`, four rounds: each stored or `409 PERMISSION_REQUEST_SESSION_ENDED`, none left
pending**; a post for a run ended refused; **at once** (`Promise.allSettled`): one post sent eight
times stored once, all `204`; eight posts of one target under different ids, one stored and the
others `409 PERMISSION_REQUEST_PENDING`, never `BUSY_TRY_AGAIN` nor a `500`; a planner's and a
resolver's Always for one tool, one rule with both agents; two Always on a Policy one destination short
of full, one written and the other `400 POLICY_FULL`, its request still pending;
the answer pushed to a Runner with the capability and not to one without; the answers sent again at a
hello; a session's requests read by its run — answered and pending, oldest first, another session's
not; closed once it ended; a teammate's run none; neither a status nor a run `400` —; the
hand-written constraints by name. [`statement-budget.spec.ts`](../apps/api/test/budget/statement-budget.spec.ts):
the pending ones read in as many statements with 1 request as with 31. [`permission-requests.isolation.spec.ts`](../apps/api/test/isolation/permission-requests.isolation.spec.ts)
and the Runner's report case of [`runner.isolation.spec.ts`](../apps/api/test/isolation/runner.isolation.spec.ts)
(D121). [`e2e/tests/permission-requests.spec.ts`](../e2e/tests/permission-requests.spec.ts), in the
browser: a seeded command shown by the dialog on Work, whole, with the warning and what Always writes,
answered Always, its toast, a second answer refused, the same command asked again and answered Always
again with its rule existing, the session's page saying Allowed always on both, its one rule on
Policies, then removed; two requests, the first answered elsewhere and the dialog moving to the
second, put aside by Later and brought back by the sidebar's line, answered Once; the seeded session
ended in `afterEach`, whatever the test came to — no dialog left over the specs after.

### The dialog, the sidebar's line and the session's page

Only a member of a team has them — a member of no team runs no
session (D51): the frame's tables `PERMISSION_DIALOG_OF` and `PERMISSION_LINE_OF`.

- **The dialog** (`PermissionRequestDialog`, an `AlertDialog` the frame mounts on every page, wide
  enough for a command on one line — `data-[size=default]:sm:max-w-xl`, the atom's own variant
  replaced, which a plain `sm:max-w-xl` does not beat): the
  member's requests waiting (`GET ?status=pending`, read every `LIVE_MS`), the oldest first, one at a
  time, "1 of 2" when more wait. It says the session (`sessionLineOf`: its slot, its tickets, when it
  asked), what it asks whole (`RequestAsked`: the command, the tool and its arguments, the destination),
  for a command the warning of [the fixed limits](#the-codes-fixed-limits) and that the machine confirms it after an allow, and what
  Always writes — "the Resolver runs exactly this command": a command's rule is the line as written
  so there is no field to edit it. Always is **absent** when the API does
  not offer it, with why. Its answers stay off `ARMED_AFTER_MS` (800 ms) once a request is shown
  (`useArmed`), and while one is on its way: a click meant for a request answered elsewhere a moment ago
  never answers the one that took its place. A toast says what the answer did — a command allowed:
  "Confirm it on your machine" —; a refusal (`409 PERMISSION_REQUEST_ANSWERED`,
  `PERMISSION_REQUEST_SESSION_ENDED`) is a toast in the API's words — written for the member, the request's id last —, and what waits is read again.
- **Later** (and Escape) puts aside the requests shown: the dialog opens again by itself only
  for a request it has not shown yet. What is put aside is kept in memory by
  `PermissionRequestsProvider`, around the frame — a reload shows them again.
- **The sidebar's line** (`PermissionRequestsLine`, under the Runner's): while requests wait, their
  count and a button that brings the dialog back on all of them; with the sidebar collapsed, its icon
  and its tooltip.
- **The session's page** (`RunPermissionRequests` in the detail pane): the session's requests,
  answered or not (`GET ?runId=`, read again while it runs), each with its kind, when it was asked, its
  target and its state — Waiting for you (with **Answer**, which brings the dialog back), Allowed once,
  for the session, always, Denied, Closed unanswered —, the target on a line of its own (the pane is
  narrow); under its heading always, so that a refusal to read them says what it is about: "Nothing
  asked of you." when it asked nothing, and on a teammate's session, which asks its own member.
- **An answer** (`useAnswerPermissionRequest`) reads again every key of `permissionRequestsKeys` and
  `policiesKeys` — Always adds a rule.

```mermaid
sequenceDiagram
  participant M as Member
  participant F as Frame (any page)
  participant L as Sidebar's line
  participant API as API
  loop every LIVE_MS
    F->>API: GET /api/permission-requests?status=pending
  end
  F->>M: the dialog: the oldest request not put aside (1 of n)
  alt Once · This session · Always · Deny (after ARMED_AFTER_MS)
    M->>F: an answer
    F->>API: POST /api/permission-requests/:id/answer
    alt 200
      API-->>F: the view; the requests and the Policy read again
      F->>M: toast (a command allowed: confirm it on your machine)
    else 409 answered already · session ended
      API-->>F: refusal
      F->>M: toast in the API's words; what waits read again
    end
  else Later or Escape
    M->>F: the requests shown put aside, in memory
    F->>M: the dialog again only for a request not shown yet
    M->>L: Permission requests (n)
    L->>F: nothing put aside: the dialog on all of them
  else answered elsewhere meanwhile
    API-->>F: the next read lacks it: the next request takes its place
  end
```

**The Runner's side** ([runner](runner.md#the-permission-requests-d154)). A session asks through two
doors. The first is `ask_permission` on the Runner's MCP server, which the Claude adapter names as Claude
Code's permission prompt tool (`--permission-prompt-tool mcp__runner__ask_permission`) for a session
granted it, with `allowUnsandboxedCommands` on for a confined sandbox, and the Runner server's `timeout`
and `CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT` set to the session's timeout. The second is the proxy, which
holds a `CONNECT` to a loopback destination on a port no rule closes for up to
`PERMISSION_CONNECT_HOLD_MS` (30 s), then refuses it `403` "asked your member: try again once they
answer". The adapter reads the prompt: a command retried outside the sandbox, or an MCP tool; the
Runner's and the workflow's tools and anything else are refused at once — they are the code's grants. A
command first meets the code's fixed limits (`OutsideCommandsUtils`, shared with the job's check),
then the session's own answers, kept in memory until it ends: this session and always allow the same
kind and target, deny refuses it, once is that call's. Otherwise a request is posted through the outbox —
its id the Runner's, target and detail redacted of the command secrets (as they are and as JSON escapes
them), then cut to the protocol's bounds —, and the same kind and target asked meanwhile waits on it,
one pending as the API keeps them. Once it is answered, a call of other arguments than the one
its member was shown is decided again: this session, always and deny decide it, an answer once does
not — it is asked anew —, so an answer is never given to a call its member was not shown. The answer arrives on `permission-answered` and is applied once, by its id.
A command allowed is confirmed on the machine (`MachineConfirmationsService.grantsOf`): denied
when refused there, with no app or the app quitting, the log saying why; a refusal there is not kept as
the session's deny. A wait ends when answered, when the session stops or ends, when the harness's call
closes (its timeout kills it), at the session's timeout, or at the proxy's hold; the request then stays
pending, and an answer once that arrives with nobody waiting applies to the next ask of the same call. A session not
granted `ask_permission` (by a control plane that grants it none) asks nothing. The Runner app's
notification `permission_request` is never muted (D161). Its tests are the Runner's
([runner](runner.md#tests)): `ask-permission.spec.ts`, `claude-permission-prompt.spec.ts`,
`runner-events.spec.ts`, `egress-service.spec.ts` — the first two build Claude Code's adapter whole,
the copy of a session's guidance and the check of its outside imports among its collaborators.

**Against the standards.** None opened by the API's half that is known: Always's `POLICY_FULL` is
counted in its transaction (the Settings door's count before its write is recorded
[above](#against-the-standards)). The Runner's gaps (the proxy's hold tied to its timer, not to the
client closing) are recorded in
[prompts-and-permissions](prompts-and-permissions.md#against-the-standards).
