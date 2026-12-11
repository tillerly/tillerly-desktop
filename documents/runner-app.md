# Runner app

> **Owns** the Runner app (D157, D158), Tillerly Desktop's shell (D180): the Electron app of the
> Runner's package, `tillerly-runner app`, in the Dock, the macOS menu bar and the Linux tray — its two
> windows: the dashboard's, on the application's scheme `tillerly-app://dashboard/` with `/api`
> forwarded by the main process and the desktop sign-in's token it keeps in `safeStorage`, the bridge
> `window.tillerlyDesktop` and the dashboard's `lib/desktop`, the links of `tillerly://`; this
> machine's API — its service installed, followed and its start shown, the start gate and the failed
> start's screen of the dashboard, the local sign-in with the local secret, the local end-to-end stack —; and This
> machine (Settings of this machine, the pairing it approves by itself, the notifications muted,
> Confirm on this machine and Confirmed on this machine: the Machine confirmations as the member
> answers them, D160) —, its menu, what it runs of the Runner's command to start, stop, restart, pair, update and change the
> Runner's service, the Runner's state it reads on the control socket, its login agent and launchers,
> the system's notifications of what waits for its member —, the commands of the Runner it added for it: `service status --json`, `service env`,
> `app [--url]`, `app uninstall`, and the API's side of its notifications: `GET /api/runner/notifications`,
> the `NotificationsListener` that tells them (`apps/api/src/notifications/`, which writes no table), the member's
> mutes it applies and `GET`/`PUT /api/runner/notification-mutes` (D161), the summary of a stream opened, the protocol's
> `notifications/`.
> **Depends on** [runner](runner.md) (the control socket, the service and its commands, the
> pairing, the Runner's token and its guard), [build-and-tooling](build-and-tooling.md) (the bundle it ships in, Electron's
> download), [security](security.md) (a window hardened, a value never shown), [design-system](design-system.md) (the palette its window copies), [testing](testing.md),
> [domain-events](domain-events.md) (HumanActionOpened, BuildChanged, TicketStatusChanged, told from the outbox),
> [delivery](delivery.md) (the human action announced in its insert's transaction, `viewOf`, a ticket by its key),
> [runs](runs.md) (the dispatch's run end, `RunEventsService.onFinished`), [workspace](workspace.md) (the person's
> notification mutes, a column of `user_settings` written by Settings, D161, D179).
> **Depended on by** [runner](runner.md) (Settings › Runner's command opens it; in the application,
> its button opens This machine), [policies](policies.md) (a Machine confirmation is asked in its
> window), [teams](teams.md) (an invitation's and a password link's pages hand off to `tillerly://` on
> the hosted dashboard).

The service's start, stop and restart and the control socket are the
[runner](runner.md#the-control-socket-d157) node's; this one holds the app, its notifications
(D158, [below](#notifications-d158)) and the window of the Machine confirmations (D160,
[below](#machine-confirmations-d160); the mechanism is
[policies](policies.md#the-machine-confirmations-d160)'s).

## What it is

The Runner is a headless process its service of the user runs (D78). The Runner app is a second
process beside it, of the same package: it runs while the Runner is stopped — so Start works — and
holds no pairing and runs no session. It is Tillerly Desktop (D171), which a person installs and
opens; the Runner is never published on its own (D187). From a checkout, `tillerly-runner app --url
<control plane>` starts it (`npm run app -w @tillerly/runner`, below).

It drives the Runner **only through the Runner's own command** — `tillerly-runner service …`, and the
Runner in a terminal's mode to be paired —, run by the Node that ran `tillerly-runner app` and its
real path (`TILLERLY_RUNNER_NODE` and `TILLERLY_RUNNER_SCRIPT`, which `app` gives Electron). One
place knows launchd and systemd: the Runner's `service/`. Those commands — and npm's — get an
environment **built** from the app's, never inherited whole (`CHILD_VARIABLES`): what `launchctl` and
`systemctl` need, what a service records, `TMPDIR`, `SHELL` and the proxies, then the data directory
and a save's values; a token of the terminal stays there. It reads the Runner's state on its control
socket (`GET /watch`) and its service with `service status --json`.

```mermaid
flowchart LR
    M["Member"] -- "menu · window" --> A["Runner app<br/>(Electron, its main process a Nest context)"]
    A -- "GET /watch on control.sock<br/>POST · DELETE /confirmations (D160)" --> R["Runner"]
    A -- "tillerly-runner service start | stop | restart | install | env<br/>service status --json" --> C["Runner's command"]
    C -- "launchctl / systemctl --user" --> S["Service of the user"]
    S --> R
    A -- "tillerly-runner --url … --no-browser (to pair)" --> P["Runner in a terminal's mode"]
    A -- "electron-updater (Update, D181)" --> G["GitHub Releases"]
    A -- "GET /api/runner/notifications (the Runner's token)" --> API["API (D158)"]
```

## Tillerly Desktop's shell (D180)

The Runner app is Tillerly Desktop's shell: **two windows**, the dashboard's — the main one, the
application in the Dock, its icon bringing it forward, closing it hiding it (the tray, the
notifications and the pairing go on) — and **This machine**, the Runner app's own window, opened from
the tray and from the dashboard.

```mermaid
sequenceDiagram
    autonumber
    actor P as Person
    participant W as Window: the dashboard (tillerly-app://dashboard)
    participant M as Main process (DashboardProtocolService, ControlPlaneForwarder)
    participant K as safeStorage (SignInTokenService)
    participant TM as Window: This machine
    participant R as Runner (control socket)
    participant C as Control plane (release.json, --url)
    P->>M: starts Tillerly Desktop
    M->>K: the token kept, decrypted
    M->>W: loads tillerly-app://dashboard/ (the bundle, or Vite in development)
    W->>M: fetch /api/... (the scheme's handler, no IPC)
    M->>C: Tillerly-Client: desktop/<v>, the bearer; the device name on the 5 sign-in routes
    C-->>M: Tillerly-Sign-In-Token
    M->>K: kept: its ciphertext in sign-in.json (0600), or in memory on basic_text
    M-->>W: the answer, the token and any cookie stripped
    Note over M: a 401 or a sign-out answered forgets the token
    M->>R: never paired and signed in: Pair started by itself, once (AppAutoPairingService)
    R-->>M: a code on the control socket
    M->>C: PUT /api/runners/mine {code}, the bearer (AppApprovalService)
    alt 409 RUNNER_ON_ANOTHER_MACHINE
        M->>P: "Move your sessions here?" (a native dialog, Enter keeps them there)
        alt Move them here
            M->>C: {code, replace: true}
        else Keep them there
            M->>TM: "Your sessions stay on <machine>. This machine has no Runner." + Try again
        end
    end
    W->>M: tillerlyDesktop.openThisMachine() (dashboard-preload.ts)
    M->>TM: shown
    P->>M: tillerly://join#token (macOS's open-url, a later start's argument)
    M->>W: /join#token: a page, never an act
```

- **The scheme**: `tillerly-app` is registered in `main.ts` before Electron is ready, standard,
  secure, with the page's fetch and streamed answers (`DASHBOARD_PRIVILEGES`).
  [`DashboardProtocolService`](../apps/runner/src/runner-app/dashboard/dashboard-protocol.service.ts)
  answers it by a table of routes: another host is nobody's (404); `/api/*` is
  [`ControlPlaneForwarder`](../apps/runner/src/runner-app/dashboard/control-plane-forwarder.service.ts)'s;
  any other path a page of the `DashboardSource` — `BundleDashboardSource`, the dashboard built into the
  bundle (`bundle/dashboard`, `npm run bundle:dashboard`), a file of it or else its `index.html`, a path
  leaving the folder its `index.html` (`DashboardFilesUtils`) —, with its Content Security Policy as a
  header (`ContentPolicyUtils`: its own files and `connect-src 'self'`). A request that fails — the
  control plane out of reach — is `Response.error()`, the network failure the page's fetch reads, logged.
- **The forwarding**: `ForwardedHeadersUtils` forwards of the page's headers `accept`,
  `accept-language` and `content-type` alone — never a cookie, a bearer, an Origin or a `Tillerly-*` of
  the page's — and adds `Tillerly-Client: desktop/<version>`, `Tillerly-Device-Name` (the machine's
  hostname, as the Runner names itself) on the five routes that begin a sign-in (`SIGN_IN_ROUTES`) and
  `Authorization: Bearer` once a token is held; `net.fetch` with no cookie (`credentials: 'omit'`) and
  no redirect followed (`ElectronNetwork`, behind the port `AppNetwork`). Of the answer, it strips
  `Tillerly-Sign-In-Token`, `Set-Cookie` and what `net.fetch` undid (the encoding, the length).
  `SignInEventsUtils` reads what the answer says of the sign-in, the first rule that holds: a token
  issued by one of the five routes that begin a sign-in (kept; one on any other route is stripped and
  never kept), a `401` (forgotten — the dashboard's own `NOT_SIGNED_IN` takes the page to its
  sign-in), a `DELETE /api/sign-in` answered 2xx (forgotten).
- **The token**: [`SignInTokenService`](../apps/runner/src/runner-app/sign-in/sign-in-token.service.ts)
  behind the port `Keychain` (`ElectronKeychain`, safeStorage's asynchronous calls): its ciphertext in
  `<dataDir>/runner/sign-in.json` (`JsonFileService`, `0600`), its key in the Keychain as **Tillerly
  Safe Storage** (`app.setName('Tillerly')`, `APP_NAME`); where Linux has no keyring (`basic_text`,
  `KEEPING_OF`), in memory only, and This machine opens at each start saying "This machine has no
  keyring: Tillerly keeps your sign-in until it quits, and you sign in again at each start."
  (`KeepingNotice`). A ciphertext this keychain does not decrypt is no token: the person signs in.
- **The control plane**: `--url`, else the release's `bundle/app/release.json`
  (`scripts/write-release.mjs` writes it at bundle time from `TILLERLY_RELEASE_URL`, set by the
  maintainer who publishes a release; a build with none writes none), else an `app.json` an earlier version wrote,
  read and never written again (`AppSettingsService`). A later start's `--url` is used from then on,
  unsaved; naming another control plane forgets the sign-in, so that one control plane's token never
  goes to another. The pairing form has no URL field: Pair names none.
- **The bridge**: [`dashboard-preload.ts`](../apps/runner/src/runner-app/dashboard-preload.ts)
  exposes `window.tillerlyDesktop = { openThisMachine() }`, its channel
  `tillerly-desktop:open-this-machine` (`DESKTOP_CHANNELS`) answered to the dashboard's window alone, from
  its main frame (`ElectronDesktop.handle` names the window each channel is for, `WINDOWS`). The
  dashboard reads it in [`lib/desktop`](../apps/web/src/lib/desktop/desktop.ts) alone: `clientOf()`,
  `openThisMachine()`; Settings › Runner shows This machine instead of npm's commands there
  ([runner](runner.md)).
- **The dashboard's window**: sandboxed, context isolation, no Node, no webview, its preload the
  bridge; it navigates within `tillerly-app://dashboard/` only — a navigation or a redirect elsewhere
  is prevented and an `http(s)` one handed to `openExternal`, as a new window asked by the page
  (`window.open`, a link of target `_blank`); its session grants the clipboard's write
  (`clipboard-sanitized-write`, `DASHBOARD_PERMISSIONS`) to it alone and no other permission. 1280 × 800,
  800 × 600 at least (`DASHBOARD_WINDOW_SIZE`). At a person's start it opens (on the page of the link it
  was opened with); at login, nothing but This machine when the machine must be paired; the Dock's
  icon (`activate`) and a later start bring it forward. The tray's **Open Tillerly** and its dashboard's
  pages open it, and so does a notification's click, on its link's path (`DashboardLinksUtils.pathOf`).
- **The pairing approved by itself**: [`AppApprovalService`](../apps/runner/src/runner-app/approval/app-approval.service.ts)
  approves the code this machine's Runner shows on its control socket once the person is signed in —
  `PUT /api/runners/mine { code }` through the forwarder, with the bearer —, each code once, again once
  the person signed in again; its phases a state machine (`APPROVAL_TRANSITIONS`: waiting, approving,
  approved, asking, declined, refused). A `409 RUNNER_ON_ANOTHER_MACHINE` read by `anotherMachineSchema`
  asks in a native dialog (`AppWordsUtils.anotherMachineQuestion`, "Move your sessions here?", "The 2
  sessions running on acme-imac stop. acme-imac was last seen …", **Move them here** / **Keep them
  there**, Enter keeping them): yes sends `replace: true`; no leaves this machine with no Runner. A
  machine **never paired** — not paired and its service never installed — starts its pairing by itself
  once signed in, once per start (`AppAutoPairingService`, `AppViewUtils.neverPaired`); never after a
  revocation (its service is installed: Pair again…) nor after a No (Try again). No browser opens: the
  app has no `approveUrl` and no **Open the link again** (a Runner in a terminal prints its link). This
  machine's pairing says where it is (`SignInView.notice`, `PairingNoticeLine`): "Sign in to
  Tillerly to pair this machine." with **Open Tillerly**, "Pairing this machine…", "Your sessions stay on
  <machine>. This machine has no Runner." or "This machine could not be paired: <the control plane's
  reason>." with **Try again** (`AppPairingService.tryAgain`: the code shown approved again, else a new
  pairing).
- **A link from outside**: `tillerly://join#…` and `tillerly://password#…` alone open their page in
  the dashboard's window, the fragment kept, never a query (`OUTSIDE_PAGES`, `DashboardLinksUtils`): from
  macOS's `open-url` (kept by `main.ts` before Electron is ready), a later start's argument (Linux's
  desktop entry, told through the single-instance lock as `link`), or the start's own. A link of another
  page — `tillerly://settings/runner?code=…` — opens nothing, so that no link can set up a pairing. The
  hosted dashboard hands `https://<public origin>/join#…` and `/password#…` to it ([teams](teams.md)).
  Registering the scheme with the system is the installer's ([below](#the-installer-d181)): macOS takes
  a scheme only from an application's `Info.plist`, which npm's Electron and the launcher written by the
  app cannot carry.
- **Development**: `npm run app:dev -w @tillerly/runner` bundles the app without the dashboard and
  starts it against `npm run dev`'s API with `TILLERLY_DASHBOARD_SERVER=http://localhost:5173`:
  `ViteDashboardSource` asks Vite for every path but `/api`, the policy letting React refresh's inline
  preamble and the HMR's WebSocket through, which the dashboard's Vite names
  (`server.hmr.host`: "[vite] connected" in the window).

## This machine's API

Tillerly Desktop starts **on this machine** (D184, D185) — its own API, the service of
[runner](runner.md#the-applications-api-service-d184) —, signs the person in with no password, pairs
its Runner by itself ([above](#tillerly-desktops-shell-d180)) and shows the API's start in the
dashboard's window.

- **Which control plane** ([`AppSettingsService`](../apps/runner/src/runner-app/app-settings.service.ts),
  a table, the first source that holds): `--url` (development, the fake control plane, the tests); **this
  machine** — the application installed always, and, not installed, when an API's service kept its URL in
  the data folder (`<dataDir>/api/endpoint.json`: the end-to-end tests' local stack) —; the release's
  `release.json` ("your organization", the phase 2's, hidden: an installed application does not read
  it); an `app.json` of an earlier version. On this machine no control plane is known until the API answers
  (`reached`); a later start's `--url` takes over for good (`use`).
- **The API's start**, a state machine ([`LocalApiService`](../apps/runner/src/runner-app/local-api/local-api.service.ts),
  `LOCAL_API_MOVES`; every decision a table of [`LocalApiRulesUtils`](../apps/runner/src/runner-app/local-api/utils/local-api-rules.utils.ts)):
  it reads `tillerly-runner api status --json` — every second while it starts, every 15 s once ready,
  5 s once failed — and asks the API's health on its URL; the URL is used only when it is
  `http://127.0.0.1:<port>` (`localApiUrlSchema`) and no failed start is named (nothing, not even the
  health, is sent then). Installed, a service not installed — or stopped: moved — is installed (`api
  install`), and one that started the API on another version (`endpoint.json`'s `version`) restarted
  (`api restart`), each once per start of the application, as the Runner's service is restarted after
  an update ([below](#update-d181)); not installed, it never installs nor restarts. A start that waits
  for the system's keychain, locked (`waiting` in the status, the service's `start-waiting.json`,
  [runner](runner.md#the-applications-api-service-d184)), is the phase `waiting_keychain`, read every 2 s
  until the service goes on; nothing is asked of the service, which goes on by itself once the keychain
  is unlocked.

```mermaid
stateDiagram-v2
    [*] --> reading
    reading --> installing: installed, the service not running
    reading --> starting
    reading --> ready: the API answers its health on 127.0.0.1
    reading --> failed: start-failure.json named
    installing --> starting: api install asked
    starting --> installing: installed, stopped (moved)
    starting --> starting: api restart (another version), or not answering yet
    starting --> ready
    starting --> failed
    starting --> waiting_keychain: the service waits for the keychain, locked
    waiting_keychain --> starting: the keychain unlocked, the service goes on
    waiting_keychain --> ready
    waiting_keychain --> failed
    ready --> starting: no longer answering
    ready --> failed
    failed --> starting: Try again (api start: the copy put back, migrated again)
```

- **The local sign-in** ([`LocalSignInService`](../apps/runner/src/runner-app/local-api/local-sign-in.service.ts)):
  each time this machine's API is ready and the main process holds no token — at the start,
  after a `401` (a desktop sign-in lives 90 days at most), after a sign-out —, it reads the local secret
  ([`LocalSecretStore`](../apps/runner/src/runner-app/local-api/local-secret.port.ts):
  `KeyringLocalSecret`, `@napi-rs/keyring` on the item `app.tillerly.desktop` / `local-secret` the API
  made, D186; or `FileLocalSecret`, the end-to-end tests' keychain, chosen by
  [`LocalSecretChoiceUtils`](../apps/runner/src/runner-app/local-api/utils/local-secret-choice.utils.ts)
  only when `TILLERLY_TEST_KEYCHAIN` is set and the application is not installed), presents it at
  `POST /api/sign-ins/local` in a JSON body with `Tillerly-Client` and `Tillerly-Device-Name`, keeps the
  token it is answered as every desktop sign-in (`SignInTokenService`, safeStorage), and loads the
  dashboard's window again on `/`. The sign-in is **a state machine** (`SIGN_IN_MOVES`): a refusal
  keeps its first line — the status and the API's code (`signInRefusalSchema`), never the secret nor the
  body's message — and is not asked again by itself (the auth failures' budget is the API's, by address)
  until **Try again**; a token kept by an earlier start is signed in already; a token forgotten waits
  again. The page's own `/api/sign-ins/local` is nobody's: `PAGE_REFUSED_PATHS`, `404`, never forwarded.

```mermaid
stateDiagram-v2
    [*] --> waiting
    waiting --> signed_in: a token kept by an earlier start
    waiting --> signing_in: the API ready, no token
    signing_in --> signed_in: 204 and its token, kept
    signing_in --> refused: refused, or no local secret — its first line kept
    refused --> signing_in: Try again
    signed_in --> waiting: the token forgotten (a 401, a sign-out)
    refused --> waiting
```

- **What the window is told** (`LocalSignInService.shown`, `LocalApiRulesUtils.shownOf`): the start as
  it is, but this machine's API ready told by where the sign-in is (`READY_SHOWN_AS`): starting while
  it waits or signs in — the window never draws the sign-in page on this machine —, ready once signed in,
  **`sign_in_refused`** with the refusal's first line once refused. Try again (`tillerly-desktop:try-again`)
  asks by what the window shows (`LocalSignInService.tryAgain`): the sign-in again once refused, the
  API's service started again once its start failed.

```mermaid
sequenceDiagram
    autonumber
    participant W as Window: the dashboard (StartGate)
    participant M as Main process (LocalApiService, LocalSignInService)
    participant C as tillerly-runner api …
    participant K as Keychain (local-secret)
    participant A as This machine's API (127.0.0.1)
    M->>C: api status --json
    C-->>M: installed, running, url, version, failure
    alt installed, not running
        M->>C: api install (once)
    else failure named
        M-->>W: failed: kind, first line, the copy
        W->>M: tryAgain() → api start, starting
    end
    M->>A: GET /api/health (only on 127.0.0.1)
    A-->>M: 200
    M-->>W: starting (held while signing in)
    M->>K: local-secret
    M->>A: POST /api/sign-ins/local { secret }
    A-->>M: 204, Tillerly-Sign-In-Token
    M->>M: kept in safeStorage
    M-->>W: ready, the window loaded again on /
    M->>A: the Runner paired by itself
```

- **The bridge, three calls more** (`DESKTOP_CHANNELS`, the dashboard's window's alone):
  `onStart(listener)` (the start now, then pushed at each change, `tillerly-desktop:start`), `tryAgain()`
  (a failed start only: `api start`), `showCopy()` (a failed start's copy in the file manager — only a
  folder one segment under `<dataDir>/backups`, `PathContainmentUtils.childOf`: `start-failure.json` is
  the service's, read as untrusted). The start is the protocol's `DesktopStart`
  (`protocol/desktop`: `phase`, `failure` — `startFailureSchema`, the service's own —, `version`).
- **The start gate** ([`features/desktop-start/`](../apps/web/src/features/desktop-start/index.ts), in
  `Providers` outside the update's gate): in place of every page while the start is not ready —
  `StartingScreen` ("Starting Tillerly…"; while the start waits for the keychain, "Waiting for your
  keychain" and how to unlock it, nothing to press — `WAITING_WORDS`, `waitingWordsOf`), `SignInRefusedScreen` ("Tillerly could not sign you in on
  this machine", what failed — the refusal's first line —, **Try again**, **Copy the details**, nothing
  else), `StartFailedScreen` (the title by kind, "Your
  data is safe…" and the copy with **Show the copy** only when one was kept, what failed in a box, **Try
  again**, **Copy the details** — what failed, its line, the copy's path, the version —, and "To go back…"
  with **How**, a disclosure of the two steps); the words `lib/i18n/en/desktopStart.ts`. In a
  browser the gate is always ready; in the application, before the first word, it says starting
  (`FIRST_START`): no page asks the API before its start is known.
- **The tray**: a start that failed says **Tillerly could not start**, and **Open Tillerly** opens the
  window that says why, though no control plane is known (`START_OPENS_TILLERLY`).
- **The end-to-end tests' local stack**: [`apps/runner/e2e/support/local-api-bench.mts`](../apps/runner/e2e/support/local-api-bench.mts)
  runs the API service's real supervisor from the Runner's build on a home of the test's own (a real
  cluster, the API connecting as `tillerly_api`, and the API as the installer carries it — `npm run bundle:api`'s `bundle/api`, copied into the
  test's home outside the repository, its bundle, staged packages, Prisma CLI and migrations —, in
  production on the test keychain), and
  [`e2e/tests/local-edition.spec.ts`](../e2e/tests/local-edition.spec.ts) starts Tillerly Desktop on it
  ([Tests](#tests)).

## The state it shows

Its main process builds one **view** (`AppViewUtils`, a pure function, `AppView` in
[`runner-app.interface.ts`](../apps/runner/src/runner-app/runner-app.interface.ts)) from what it knows —
the Runner on its socket, its service as `status --json` says it, the app's command under way, the
newer version on the registry, the last failure, the control plane it pairs with — and the menu and
the window draw it; the window decides nothing — its lines too, the phase's, where it is paired and its
sessions (`AppView.lines`, written once by `AppWordsUtils`). The service is read one read at a time
(`ServiceReportService.refresh`, coalesced), so an older read never lands after a newer one. Its
**phase**, the first that holds:

| Holds | Phase |
| --- | --- |
| a pairing the app leads whose Runner is online | `starting` (the service is installed next, with nothing between) |
| a command of the app under way | its own: `starting`, `stopping`, `restarting`, `updating`, `saving`, `pairing`, `unpairing` |
| a Runner on the socket | what it tells: `online`, `connecting`, `offline`, `not_paired`, `revoked` |
| a service with no pairing | `not_paired` |
| a service not installed, or stopped until start (D157) | `stopped` |
| else (enabled, its Runner not on the socket yet; the service not read yet) | `connecting` |

By phase (tables of [`runner-app.constants.ts`](../apps/runner/src/runner-app/runner-app.constants.ts)): the
window's screen (`SCREEN_OF`: the pairing for `not_paired`, `revoked`, `pairing`; over any of them
`confirm` while a job of its Runner waits for its machine's confirmation, D160), the tray's mark
(`ICON_OF`: the helm, D140, filled online, hollow connecting, struck stopped, an exclamation for a
problem), and what is offered (`OFFERED`: Stop and Restart while it runs or tries, Start once stopped
— which installs the service when a paired Runner has none —, nothing while a command runs); beside
them Tillerly Desktop's update — **Download**, **Try again** or **Restart to update**, by its phase
(`UPDATE_OFFERED`, [below](#update-d181)) — when no command runs (`UPDATABLE`).

## The menu

`TrayMenuUtils.itemsOf(view)`: the state's line, where it is paired with its version, its sessions by
the keys of their tickets; the offered actions; Pair this machine… when it must be paired; a line when
the last command failed; Open Tillerly, Open in the dashboard › Runner, Harness, Policies (what the
dashboard holds stays there) — in the dashboard's window (D180) —, Settings of this machine…, Show
the logs (the service's); Quit (the Runner keeps running).
`ElectronDesktop` makes it Electron's menu; a click is an `AppAction`.

## What is asked first

Stop, Restart, Update and Save of the variables are asked first **while sessions run** — they fail,
as Ctrl+C fails them: "2 sessions (ACME-143, ACME-150) will fail. Queued ones wait." —, Pair again…
always (`ConfirmationUtils`, `ConfirmationsService`), in the system's dialog, from the menu and the
window alike. Enter cancels: the dialog's default is the answer that stops nothing.

## The window

Electron's one `BrowserWindow`, hardened: context isolation, a sandbox, no Node, a
preload ([`preload.ts`](../apps/runner/src/runner-app/preload.ts)) exposing `window.runnerApp` — the
view, and eight calls, `mute` (D158), then `answerConfirmation` and `forgetConfirmation` (D160) the
last —, no navigation, no other window, a Content Security Policy of its own files
only — the channels in [`ipc.constants.ts`](../apps/runner/src/runner-app/ipc.constants.ts), which
imports nothing. Each call's payload is read with its schema in the main process (`AppIpcService`,
[`runner-app.validators.ts`](../apps/runner/src/runner-app/runner-app.validators.ts)), and only its
window's calls are answered. React 19 in [`apps/runner/window/`](../apps/runner/window/src/main.tsx),
built by Vite into `bundle/window`; its primitives a copy of shadcn's, written by its CLI into
`window/src/ui/atoms/` (its own `components.json`) and never edited; its words the app's one i18next
bundle ([`i18n/en/app.ts`](../apps/runner/src/runner-app/i18n/en/app.ts)), which the menu reads too;
its palette a copy of the dashboard's (D148), the system's theme.

- **The pairing** (D180): the machine's name, then **Pair** — the control plane is the release's
  or `--url`'s, never typed: the app starts the Runner in a terminal's mode (`--url …
  --no-browser`), its child; the socket says the code, which the window shows, and the application
  approves it by itself once the person is signed in ([above](#tillerly-desktops-shell-d180)) —
  a Runner in a terminal has its code approved on Settings › Runner in a browser; once approved the Runner
  is online, the app stops it as Ctrl+C would and installs the service (the service starts
  only a Runner paired). Refused or unreachable, the Runner ends first: what it said, and the command
  to try. Cancel stops it.
- **Settings of this machine**: the state bar and its actions — the fallback with no tray —; This
  machine (its name, the control plane, the day it was paired, the Runner's version, the data folder,
  **Pair again…**: the service stopped and the credentials removed, as a revocation removes them — through
  `RunnerCredentialsUtils`, which owns that file, the one of the Runner's files the app writes; a
  service that does not stop keeps its pairing, with what it said, and a Runner with no service is
  asked nothing); Environment of the
  sessions; Confirmed on this machine ([below](#machine-confirmations-d160)); Notifications
  ([below](#notifications-d158)); Logs.
- **Environment of the sessions**: the variables the member chose for their sessions (install's
  `--env`), **by name** — a value never leaves the main process for the window. Added, changed
  (its value typed again, in a password's field) or removed, then **Save**: `tillerly-runner service
  env --set NAME --unset NAME`, the values given to that command in its environment only, never in
  its arguments (any user may list a process's); it writes the service again and restarts the Runner
  — a service stopped until start is written only, and stays stopped.
  The window may not change the variables the service records itself (PATH, LANG, NODE_EXTRA_CA_CERTS,
  the data folder) nor those that change how Node, npm, Electron or the loader run that command
  (`NODE_OPTIONS`, `LD_*`, `DYLD_*`…, `UNSETTABLE_VARIABLES`): `settableNameSchema` refuses them in the
  main process — a renderer is untrusted —, and the window says so as the name is typed.
  What was typed stays on screen until the save ends, and stays when it was not confirmed or the
  Runner refused it (`ConfirmationsService.when` answers whether it was done, not whether it ran).
- **Notifications**, between Confirmed on this machine and Logs
  ([`NotificationsSection`](../apps/runner/window/src/settings/NotificationsSection.tsx),
  `NOTIFICATION_KINDS` and `isShown` of [`notifications.ts`](../apps/runner/window/src/settings/notifications.ts)):
  a checkbox per kind — Needs you (human actions), Build failed, Pull request opened, Session failed —,
  applied at once: nothing saved, nothing restarted (they sit outside the form whose Save restarts the
  Runner). Session failed is unchecked until the member checks it.

## Machine confirmations (D160)

The window a Machine confirmation is asked in: the Runner asks, before a job's harness
starts, for the lines of its member's Policy its machine has not confirmed, while this app watches its
control socket ([policies](policies.md#the-machine-confirmations-d160)); the app answers on the same
socket, and never writes what the machine confirmed itself.

- **It opens by itself, in front.** The control socket's state carries `asking`, the jobs waiting
  ([runner](runner.md#the-control-socket-d157)); `AppConfirmationsService`
  ([`app-confirmations.service.ts`](../apps/runner/src/runner-app/app-confirmations.service.ts)) opens
  the window (`Desktop.openWindow`, which shows it and takes the focus) each time the first job waiting
  changes — once per job, and again for the next. The view's `asking` is that first job and its screen
  `confirm`, over the pairing or Settings of this machine (`AppViewUtils`), until the Runner no longer
  lists it — answered, stopped, or past its timeout —, when the window shows its screen again.
- **Confirm on this machine** ([`window/src/confirmations/ConfirmScreen.tsx`](../apps/runner/window/src/confirmations/ConfirmScreen.tsx),
  `LineText.tsx`, `lines.ts`): the keys of the job's tickets, "ACME-143 · waiting to start" ("Waiting
  to start" with none); "Your Policy lets these out of the sandbox. This machine has not confirmed them
  yet."; each line whole, a **Command** or **Secret** badge — a secret as "$GCP_TOKEN ← <command>" —;
  the warning, "Outside the sandbox a command reaches every file and every host of your machine.";
  **Refuse** and **Confirm**, every line of the job at once — off for 800 ms once a job is shown and
  once one is clicked ([`use-armed.ts`](../apps/runner/window/src/confirmations/use-armed.ts),
  `ARMED_AFTER_MS`), so that a double click meant for one job never answers the one queued behind it
  (a compromised control plane could queue one there).
- **Confirmed on this machine** ([`window/src/settings/ConfirmedSection.tsx`](../apps/runner/window/src/settings/ConfirmedSection.tsx)),
  a section of Settings of this machine between Environment and Notifications: "What this machine lets
  out of the sandbox.", each line with its badge and **Remove** (named "Remove <command>"), removed at
  once — asked again at the next session that needs it —; none: "No command confirmed: each is asked at
  the first session that needs it." The lines are the state's `confirmed` (`AppView.confirmed`).
- **The answer and a removal** go through the main process: the window's `answerConfirmation({ id,
  confirmed })` and `forgetConfirmation(id)`, on the channels `runner-app:confirmation` and
  `runner-app:forget-confirmation` ([`ipc.constants.ts`](../apps/runner/src/runner-app/ipc.constants.ts)),
  read by the Runner's `confirmationAnswerSchema` and `confirmedLineSchema`'s id in `AppIpcService`;
  `AppConfirmationsService.answer` and `forget` write them on the socket — `RunnerSocket.answer` and
  `forget`, one request each on `HttpRunnerSocket`, true when the Runner answered `204` (`WRITE_TAKEN`)
  — and a write not taken (the session ended meanwhile, the line removed already, the Runner stopped) is
  refused `RUNNER_WRITE_REFUSED` ([`runner-app.errors.ts`](../apps/runner/src/runner-app/runner-app.errors.ts)),
  logged. The answer's channel says whether the Runner took it (`answerConfirmation` answers a boolean,
  as `saveEnvironment` does): not taken, the job still waiting, the window offers its answers again,
  "The Runner did not take your answer. Try again." beside them (`useArmed`'s `answered` and
  `notTaken`); a removal's failure is logged only.
- **Its words**: `window.confirm.*` and `window.confirmed.*` of the app's bundle
  ([`i18n/en/app.ts`](../apps/runner/src/runner-app/i18n/en/app.ts)); the term is CONTEXT.md's
  **Machine confirmation**.
- **What it names, and what it does not add**: the window names the job by **the keys of its tickets,
  not its agent** — a job carries no actor, and adding one would change the protocol and the API —;
  and there is **no system notification beside the window**: it opens by itself and takes the focus,
  so it is never hidden.

```mermaid
sequenceDiagram
    participant R as Runner (control.sock)
    participant S as HttpRunnerSocket
    participant C as AppConfirmationsService
    participant D as Desktop (Electron)
    participant W as Window (ConfirmScreen)
    participant M as Member
    R-->>S: event: status (asking: a job)
    S->>C: the first job waiting changed
    C->>D: openWindow("Confirm on this machine"), in front
    D->>W: the view: screen confirm, asking
    M->>W: Confirm (or Refuse)
    W->>C: answerConfirmation {id, confirmed} (runner-app:confirmation)
    C->>S: answer
    S->>R: POST /confirmations
    R-->>S: 204 (else RUNNER_WRITE_REFUSED, logged)
    C-->>W: taken, or not: not taken, the answers offered again
    R-->>S: event: status (asking: [], confirmed: the lines)
    S->>W: Settings of this machine, Confirmed on this machine
    M->>W: Remove
    W->>C: forgetConfirmation(id)
    C->>S: forget
    S->>R: DELETE /confirmations/:id
```

## Notifications (D158)

What waits for the member, told by their machine — with the Runner stopped too, since the app stays
on. The API decides what and to whom (D137), leaves out the kinds the member muted — the mutes are the
API's (D161) —, and sends a **Notification** of the protocol; the app writes its words (D100) and
shows it as the system's notification, whose click opens its page in the dashboard's window (D180).
Live only: one sent while no stream is open is lost — but a stream that opens begins with the count of
what waits, `waiting` (D161), and Work is where it is found.

```mermaid
sequenceDiagram
    autonumber
    participant W as A write of Delivery, the build sync, the dispatch
    participant O as Outbox (domain_events)
    participant L as NotificationsListener
    participant S as NotificationStreamsService
    participant A as Runner app (HttpNotificationsStream)
    participant D as Desktop (Electron's Notification)
    participant N as NotificationsService
    A->>N: GET /api/runner/notifications (the Runner's token)
    N->>N: the member's mutes, open human actions, pending Permission requests
    alt something waits
      N-->>A: event: notification, waiting {count} — to this stream alone
    end
    A->>A: opened: GET /api/runner/notification-mutes, the window's Notifications
    W->>O: HumanActionOpened · BuildChanged · TicketStatusChanged · PermissionRequestAsked (in their facts' transactions)
    O->>L: after the commit, or the replay's next pass (every minute)
    W->>L: the dispatch's run end (RunEventsService.onFinished, not the outbox)
    L->>L: told? recent and not told yet (ToldEventsUtils); its owner; kind, key, title, link
    L->>N: tell(owner, notification)
    alt its kind among the person's mutes (user_settings.muted_notifications), or a membership no longer theirs
      N->>N: nothing sent
    else
      N->>S: push(userId, notification + its tenant {id, name})
      S-->>A: event: notification, to each open stream of the person
      A->>A: read by notificationSchema (an unknown kind dropped)
      A->>D: notify: the words of its kind (AppWordsUtils.notificationOf)
      D->>D: click → the link's path in the dashboard's window (D180)
    end
```

**The protocol** ([`apps/runner/src/protocol/notifications/`](../apps/runner/src/protocol/notifications/notifications.validators.ts)):
`notificationKindSchema` — `human_action`, `build_failed`, `pull_request_opened`, `session_failed`,
`permission_request` (D154, D161) and `waiting` (D161), a closed set a kind is added to and never renamed —; `notificationSchema`, `{ kind, ticketKey | null,
title | null, link, count | null }`, the title at most `NOTIFICATION_TITLE_MAX` (200), the link an http or https URL — the API writes it in its tenant's pages, `/t/<tenantId>/…` (`NotificationMapper.toldIn`: a work notification carries its page's path until it is told in a tenant), so that a personal tenant's ticket opens there —,
the count `waiting`'s alone (at least 1; absent from an API before D161, read as null);
`mutableNotificationKindSchema`, every kind but `permission_request` and `waiting`, and
`notificationMutesSchema`, `{ muted }` — those kinds, each once (a kind twice kept once); its event
`notification` (`NOTIFICATION_EVENT`) and the routes `RUNNER_ROUTES.notifications` and
`RUNNER_ROUTES.notificationMutes`. By addition (D137): no version of the channel raised — an app of
0.5.0 drops `waiting`, a kind it does not know, and ignores `count`.

**The stream**, `GET /api/runner/notifications` ([`NotificationsController`](../apps/api/src/notifications/notifications.controller.ts),
under `RUNNER_PATH`, `@SignedInByToken()`, `RunnerTokenGuard`, `@Sse`): opened by the app with the
Runner's token, and **never refused as a second connection** — the jobs' stream is, `409
RUNNER_ALREADY_CONNECTED` —: `NotificationStreamsService` keeps several streams per member, by member
id (the app beside the Runner's own stream, another start of the app while the first one's closes). A
comment `: keepalive` every 25 s (`NOTIFICATION_KEEPALIVE_MS`). Its first event, when something
waits, is the summary (`NotificationsService.open`, below), told to it alone. A member's Runner revoked or paired
again (`RunnersService.revocations`) closes their streams: the app opens it again with its new token.
Without a token, `401`, as every route of the Runner. A GET that writes nothing.

**What is told, to whom** ([`NotificationsListener`](../apps/api/src/notifications/notifications.listener.ts),
the tables of [`notifications.constants.ts`](../apps/api/src/notifications/notifications.constants.ts),
the shapes of `NotificationMapper`):

| Fact | Kind | To | Title | Link |
| --- | --- | --- | --- | --- |
| `HumanActionOpened` (the outbox), the item still open when read (`HumanActionsService.viewOf`) — a resolver's session that stopped or failed among them (D159) | `human_action` | the item's member | the stop's first question, else the first line of its message, cut to 200 with `CUT_MARKER` (`NotificationTitleUtils`); null when it says nothing | `<dashboardUrl>/work/<id>` |
| `BuildChanged` to `failed` (`BUILD_STATES_TOLD`) | `build_failed` | the ticket's owner, the ticket found by the event's subject key and project (`TicketQueriesService.findByKey`) | null | `<dashboardUrl>/work` |
| `TicketStatusChanged` to `pr_open` (`TICKET_STATUSES_TOLD`) | `pull_request_opened` | the ticket's owner, found the same way | null | `<dashboardUrl>/work` |
| The dispatch's run end, failed (`RunEventsService.onFinished`: it names the member, the outbox's `RunFinished` does not), of a triage, a planner or a publisher (`FAILED_SESSIONS_TOLD`) | `session_failed` | the session's owner | null | `<dashboardUrl>/runs/<runId>` |
| `PermissionRequestAsked` (the outbox), the request still pending and its run running (D154) | `permission_request` | the run's member | what it asks, cut as above | `<dashboardUrl>/runs/<runId>` |
| A stream of the member's that opens, when something waits (D161): their open human actions — unless they muted `human_action` — and their Permission requests pending on a running run (`NotificationMutesUtils.waitingOf`) | `waiting`, with its `count` | that stream alone, never the member's other machines' | null | `<dashboardUrl>/work` |

A resolver's failed session is not told as `session_failed`: it is a human action of its member
(D159), told as one. An item done or gone, or a ticket not found, before the listener reads
it tells nothing. **Every one goes through `NotificationsService.tell`**, which reads the member's
mutes (`SettingsService.mutesOf`) and sends nothing of a kind among them; a Permission request is
never among them (the column's `CHECK`), nor the summary. A summary that cannot be read is logged and
left out, the stream kept.

**Live only** ([`ToldEventsUtils`](../apps/api/src/notifications/utils/told-events.utils.ts)): an
event of the outbox older than `NOTIFICATION_FRESH_MS` (10 minutes) is not told, and one delivered
again — another listener of its name failed, the API started again — is told once per process: the
ids of the last 1,000 told (`NOTIFIED_EVENTS_KEPT`) are remembered. The module writes no table.

**The app** ([`notifications/`](../apps/runner/src/runner-app/notifications/notifications-stream.port.ts),
[`app-notifications.service.ts`](../apps/runner/src/runner-app/app-notifications.service.ts)):
`HttpNotificationsStream`, behind the port `NotificationsStream`, opens the stream with the token of
`<dataDir>/runner/credentials.json` (`RunnerCredentialsUtils`), read again at each opening — a machine
paired again listens with its new one —, parses it with the Runner's `SseParserUtils` and each event
with `notificationSchema` (a kind it does not know dropped), says each opening (`opened`), and opens it again `NOTIFICATIONS_RETRY_MS`
(10 s) after a close, a refusal (not paired yet, revoked) or an error — or at once when its Runner says
it is online on the control socket (`RunnerSocket.status`), so that a machine just paired listens before
anything is told to it: without it, a notification of the first seconds after a pairing would be lost
—, logging a failure once until it changes. `AppNotificationsService` shows each notification the control plane sends — it filters nothing, the API sent none muted (D161):
`Desktop.notify(AppWordsUtils.notificationOf(n))` — the title `notification.<kind>.titled` with the
ticket's key ("ACME-143 needs you") or `untitled` without one, the body the API's title, else the
kind's `body` ("Open it on Work.") —; a click opens the link's path in the dashboard's window
(`DashboardLinksUtils.pathOf`, D180), never the browser. `ElectronDesktop.notify` uses Electron's `Notification`, nothing where
`Notification.isSupported()` is false. **A Permission request** (`permission_request`, D154): "<key>: a session asks for permission", or "A session asks for permission" with no ticket, its body what it asks when the control plane's title names it, else "Open Tillerly to answer it."; its click opens the dashboard, whose dialog answers it. **The summary** (`waiting`, D161): "3 things wait for you" — i18next's plurals, "1 thing waits for you" —, "Open Work to see them.", its click opening Work.

**Every tenant of the person, each named** (D175): a Runner is a person's,
so its app's stream (`NotificationStreamsService`, by person) hears the notifications of every tenant
of theirs — never a deactivated membership's —, each carrying `tenant: { id, name }`
(the protocol's `notificationSchema`, `null` from an older API; `NotificationMapper.toldIn`), and
the stream opens with one `waiting` per tenant where something waits. The app names the tenant in the
notification's title ("ACME-143 needs you · Acme", `notification.inTenant`), and its sessions line
names the tenants of the sessions it runs ("2 sessions: ACME-143 · Acme, Personal", `sessionsIn`, from
the control socket's `RunnerSessionStatus.tenant`, [runner](runner.md#a-persons-runner-d175-d179)).

**The mutes** (D161, D179), kept by the API for the person — the same on each of
their machines and in every tenant —: `user_settings.muted_notifications` (`text[]`, `{session_failed}` by default, a `CHECK`
on the kinds a member mutes, [persistence](persistence.md)), written by Settings alone
(`SettingsService.mutesOf` and `saveMutes`, `MemberSettingRepository`, [workspace](workspace.md)), a
member with no row reading the default (`DEFAULT_MUTED_NOTIFICATIONS`). **`GET` and `PUT
/api/runner/notification-mutes`** ([`NotificationMutesController`](../apps/api/src/notifications/notification-mutes.controller.ts),
under `RUNNER_PATH`, the Runner's token as the stream's): read, and replaced whole by the body
`notificationMutesSchema` reads — a kind no member mutes is `400 REQUEST_REJECTED`, before the
column's `CHECK`. The app reads them through the port `NotificationMutesStore`
(`HttpNotificationMutes`, the Runner's token read again at each call), in `AppMutesService`: at its
start and at each opening of the stream — a machine just paired, the control plane back —, and writes
the whole list a box makes (`NotificationMutesUtils.changed`) from the window's call `mute(change)` on
the channel `runner-app:notifications`, read by `notificationMuteSchema` (a mutable kind) in the main
process; a box changed before a read is refused (`NOTIFICATION_MUTES_NOT_READ`). The view carries them
as `AppView.mutes`, `{ muted | null, problem | null }`: not read, `muted` is null and `problem` says why
— `not_paired` (no credentials), `unreachable` (the control plane did not answer) —; a change not taken
keeps the mutes as they were, with `not_saved`. **The window's Notifications**:
Permission requests first, checked and locked, "A session waits for your answer"; the four kinds a
member mutes, off until the mutes are read; the problem's line above them. `app.json` keeps the control
plane only: the mutes an app of 0.5.0 kept there are not read, and dropped at its next write — a
member who had muted a kind on a machine finds the API's default until they mute it again.

## The Runner's commands it added

| Command | What it does |
| --- | --- |
| `tillerly-runner service status --json` | one line of JSON, `serviceReportSchema` ([`service.validators.ts`](../apps/runner/src/service/service.validators.ts)): installed, enabled, running, the logs, the data folder, the variables the member chose by name, paired, its control plane, the day it was paired (the credentials' file's) — never a value nor the token |
| `tillerly-runner service env [--set NAME]… [--unset NAME]…` | the service written again with its recorded variables changed — each `--set` given this terminal's value, the others as recorded — and restarted, or written only when the service is stopped until start (`ServiceManager.write`) (`ServiceEnvironmentUtils`); refused for the variables the service records itself (PATH, LANG, NODE_EXTRA_CA_CERTS, TILLERLY_DATA_DIR: `SERVICE_VARIABLE_RESERVED`), a `--set` with no value, a value with a line break, and with no service |
| `tillerly-runner app [--url <control plane>]` | Tillerly Desktop (D180): Electron started on its own with the app's main process (`bundle/app/main.js`), the Runner's Node and path given, its output appended to `<dataDir>/runner/app.log`; run again, the running app's window comes forward (one per data folder — one per user, who has one: Electron's own folder, its `userData` and so its lock, is `<dataDir>/runner/electron`, `APP_ELECTRON_DIR`, set by `main.ts` before the lock) and takes the `--url` given — told through Electron's single-instance lock, read with `secondInstanceSchema`, with a `tillerly://` link the start was given — as its control plane from then on, unsaved; it says started once Electron was, and fails with why when it was not. Refused outside the bundle (`RUNNER_APP_NOT_BUNDLED`) |
| `tillerly-runner app uninstall` | its login agent and launchers removed; the Runner and its service kept |

## Update (D181)

Tillerly Desktop updates itself. Its feed — the GitHub Releases of `tillerly/tillerly` written into
`app-update.yml`, or `--update-feed <url>`, taken only by an application not installed (development's
and the tests') — is asked at the start and once a day
([`AppUpdatesService`](../apps/runner/src/runner-app/app-updates.service.ts), behind the port
`AppUpdater` and its adapter `ElectronAppUpdater` over electron-updater; a feed that does not answer is
logged by its error's first line only — electron-updater's message goes on with the whole response, its
headers and cookies). Nothing downloads until the
person asks — Download, in the dashboard's banner or This machine's state bar — and nothing
installs until Restart to update: never at a quit by itself (`autoInstallOnAppQuit` off). Its state is a
state machine (`UPDATE_TRANSITIONS`, `UpdateStateUtils`), told to This machine in the view and to the
dashboard's window on `tillerly-desktop:update`:

```mermaid
stateDiagram-v2
    [*] --> none
    none --> available: the feed has a newer version
    available --> downloading: Download (asked)
    downloading --> downloading: progress
    downloading --> ready: downloaded (its signature on macOS, its sha512 on Linux)
    downloading --> failed: the download failed
    failed --> downloading: Try again
    failed --> available: a newer version
    ready --> [*]: Restart to update, asked first while sessions run
```

Restart to update is asked first while sessions run — "2 sessions are running.
Updating stops them." [Update anyway] [Wait] (`AppActionsService`: the question lives with the actions,
since the view reads the update's state) —; then the application quits and installs. At its next start,
installed, a service whose Runner tells another version on the control socket than the application's is
restarted once on the new binary (`AppServiceFollowService`, `ServiceFollowUtils.restartsOf`).

| What | Where |
| --- | --- |
| This machine | its state bar's line (`lines.update`: "Tillerly 0.9.1 is available." / "Downloading Tillerly 0.9.1… 58%" / "Tillerly 0.9.1 is ready." / "The download did not finish.") and its actions `download_update`, `retry_update`, `restart_to_update` (`UPDATE_OFFERED`), the menu too |
| the dashboard | the bridge's `onUpdate`, `downloadUpdate`, `restartToUpdate` (`dashboard-preload.ts`), its state the protocol's `desktopUpdateSchema` (`protocol/desktop/`), which the dashboard reads too |

## The update on the dashboard (D173)

[`features/desktop-update/`](../apps/web/src/features/desktop-update/index.ts) shows Tillerly Desktop's
update in the dashboard, read through the bridge (`lib/desktop`: `followUpdate`, `downloadUpdate`,
`restartToUpdate`, nothing in a browser):

- **The screen of the 426**: `UpdateGate`, wrapped around the whole dashboard by
  `app/Providers.tsx` — every page, the frame's and those outside it —, reads the errors TanStack
  Query already holds, reads' and writes' (`useUpdateRequired`, no store of its own), and once one is an
  `UpdateRequiredError` (`lib/http`: a `426 UPDATE_REQUIRED` naming the version and the minimum) shows
  `UpdateRequiredScreen` in the dashboard's place: one column, the two versions, **Update now** —
  download —, the share downloaded, **Try again** after a failure, and once downloaded the application
  restarted by itself (`READY_RESTARTS`), asking first while sessions run.
- **The banner**: `UpdateBanner`, in the frame above the alerts' banner (`AppShell`): available,
  downloading, ready or failed (`BANNER`, `bannerOf`), with Download, Try again, Restart to update and
  Later — which hides that version until the next start, a newer one showing it again.

The words are `desktopUpdate`'s. The 426 is proven through Electron against the fake control plane,
and the banner against a feed the test serves, by the application's own specs
(`apps/runner/e2e/tillerly-desktop.spec.ts`); the banner's every state in a browser with the
bridge played by the test (`desktop-update.spec.ts`).

## At login, and after Quit

At each of its starts the app writes them, again when they are there (`AppLoginService`, `LoginItems`,
one per platform): they record the Node and the path that run it now, and a Node changed since (nvm)
would leave them starting nothing.

| | macOS (`LaunchdLoginItems`) | Linux (`XdgLoginItems`) |
| --- | --- | --- |
| at login | `~/Library/LaunchAgents/tillerly.runner-app.plist`: `tillerly-runner app --login`, `RunAtLoad`, no `KeepAlive`, the Aqua session only — written, not loaded: the app runs already | `~/.config/autostart/tillerly-runner-app.desktop` |
| after Quit | `~/Applications/Tillerly Runner.app`: an `Info.plist`, a script running `tillerly-runner app`, the helm's `icon.icns` — Spotlight and Launchpad find it | `~/.local/share/applications/tillerly-runner.desktop`, the helm's `icon.png` |

Each runs the Node and the path that ran `tillerly-runner app`, with the variables a service records
(PATH, LANG, NODE_EXTRA_CA_CERTS, the data folder): started at login by launchd, the app would
otherwise have launchd's PATH. Started with `--login`, the app opens This machine only when the machine
must be paired; started by its member, the dashboard's window at once. In the Dock (D180), beside its
icon in the menu bar.

## The installer (D181)

Tillerly Desktop is built by electron-builder from this package (`npm run package`):
`scripts/package-config.mjs` writes the configuration, `scripts/package.mjs` builds one installer
for the system and the architecture it runs on, or the one `--arch` names, into `release/`. A build of
this machine's architecture alone is given the Electron npm installed, once it was downloaded
(`electronDistOf`): Electron downloads its binary at its first use, not at install, so after a bare
`npm ci` — a release's runner — electron-builder downloads it.

| | macOS | Linux |
| --- | --- | --- |
| the installer | a DMG per architecture, `Tillerly-<version>-<arch>.dmg`, and a zip of each, which an update installs from; both architectures in one build (`--arch arm64,x64`), one `latest-mac.yml` naming them | the AppImage alone, `latest-linux.yml` |
| its identity | `app.tillerly.desktop`, named *Tillerly* | its binary `tillerly`, its desktop entry |
| `tillerly://` | `CFBundleURLTypes` in `Info.plist` | `MimeType=x-scheme-handler/tillerly` in its desktop entry |
| signed | with `CSC_LINK` or `CSC_NAME`, notarized with `APPLE_API_KEY`, `APPLE_API_KEY_ID` and `APPLE_API_ISSUER`; never with an identity the keychain merely holds (`identity: null` otherwise) | — |

The application is the bundle (`bundle/`, `main` `bundle/app/main.js`) and this package's
`dependencies`, in `Resources/app.asar` — `@napi-rs/keyring` among them (D186), its native
module unpacked beside the archive (`ASAR_UNPACKED`), with which the main process reads the local
secret; the Runner is `app.asar/bundle/main.js`, which Electron's own
binary runs as Node (`ELECTRON_RUN_AS_NODE=1`: `--version` through it answers the package's version).
The feed the application updates from, `tillerly/tillerly` on GitHub, is written into
`Resources/app-update.yml`. The build is told `publish: never`: nothing leaves the machine. Its
version is this package's.

**The local edition's runtime** (D184): the installer also carries the API, PostgreSQL 18.6 and
Prisma's schema engine, which the API's service runs
([runner](runner.md#the-applications-api-service-d184)). `npm run package` is `npm run bundle`, then
`npm run bundle:api`, then [`package.mjs`](../apps/runner/scripts/package.mjs), which stages by
architecture before electron-builder runs ([`api-staging.mjs`](../apps/runner/scripts/api-staging.mjs)):

| What | Where in the application | How |
| --- | --- | --- |
| the API's bundle | `app.asar/bundle/api/dist/app/main.js` | `bundle:api`: the API compiled by `tsc` into `bundle/api-tsc` (never `apps/api/dist`, which `npm run dev`'s API watches), then esbuild with `--packages=external` and the Runner's protocol bundled in (`--alias:@tillerly/runner/protocol=./dist/protocol`: inside the archive `@tillerly/runner` is the application's own package, whose `exports` name a `dist/` it does not hold) — two folders under `bundle/api`, as the API's code is under `apps/api`, so that it finds its prompts |
| its prompts | `app.asar/bundle/api/prompts`, `src/providers/<vendor>/prompts` | `stage-api.mjs` |
| its dependencies and the Prisma CLI | `app.asar/bundle/api/node_modules` (197 packages, 66 MB) | copied from the installed tree at the paths Node resolves them by: the API's dependencies (`@prisma/client` cut to PostgreSQL's runtime) and the CLI staged to what `migrate deploy` loads (`PRISMA_CLI_ROOTS`, its parts, `@prisma/dev` without its embedded database, the build without the query compilers and Studio); types, maps and markdown removed, licences kept; a native module (`*.node`, `@napi-rs/keyring`) unpacked |
| the schema, migrations and Prisma's configuration | `app.asar.unpacked/bundle/api/prisma` | unpacked: the schema engine reads them from the disk; the configuration is [`api-prisma.config.mjs`](../apps/runner/scripts/api-prisma.config.mjs) |
| PostgreSQL 18.6 | `Resources/postgres` | `stage/<os>-<arch>/postgres`, by electron-builder's `extraResources`, from `@embedded-postgres/<platform>` (optional dependencies of this package, kept out of the archive): macOS's binaries are universal and each dylib is there three times — thinned with `lipo` to the architecture, the dylibs the programs and modules load (`otool -L`, transitively) kept once, their other names symlinks; Linux's shared libraries but ecpg's and pgtypes'; PL/pgSQL, the snowball dictionaries, the encoding conversions; `share/` without the other extensions. **321 MB → 66 MB unpacked on macOS arm64 (123 MB → 25 MB compressed); Linux x64 60 MB → 57 MB** |
| Prisma's schema engine | `Resources/prisma/schema-engine` (24 MB) | `stage/<os>-<arch>/prisma`: the one npm installed for this machine's architecture, else downloaded by Prisma's own fetcher (a macOS build of both architectures) |

Every binary there is signed with the application when the signing identity is set (electron-builder signs
every Mach-O of the bundle). On macOS arm64, unsigned, the DMG is **179 MB, of which the local
edition's runtime is about 53 MB compressed** (PostgreSQL 25, the API and its modules 17, the schema
engine 10); the application 480 MB unpacked. From the built application, with a data folder of its
own (`TILLERLY_DATA_DIR`), `ELECTRON_RUN_AS_NODE=1 Tillerly.app/Contents/MacOS/Tillerly
Resources/app.asar/bundle/main.js api --service` makes the cluster, applies the repository's
migrations with the bundled CLI and engine, and starts the API's bundle.

Installed, the application drives **its own Runner** ([`AppRuntimeUtils`](../apps/runner/src/runner-app/utils/app-runtime.utils.ts),
`main.ts`): its binary and `Resources/app.asar/bundle/main.js`, whatever its environment names, every
Runner's command it runs given `ELECTRON_RUN_AS_NODE=1` (`NodeRunnerCli`, which npm's Node ignores) and
`APPIMAGE` when there is one; started by `tillerly-runner app`, the Node and the path the command gives.
So the service `service install` writes runs the application's binary as Node on macOS, and on Linux
the AppImage itself with `--runner-service` ([runner](runner.md#the-service-of-the-user-d78)):
given that flag, `main.ts` is no application — no window, no lock, no Nest —, only the parent of its
own binary run as Node on the asar's Runner with `--service`, passing it `SIGTERM`, `SIGINT` and
`SIGHUP` and exiting with its code. At its start, installed, a service there and not running is
written again (`AppServiceFollowService`, `ServiceFollowUtils`: `service env`, no variable changed), so
that an application moved runs from where it is now; a running one keeps its sessions.

| At login and after Quit, installed | macOS (`ElectronLoginItems`) | Linux (`AppImageLoginItems`) |
| --- | --- | --- |
| at login | Electron's own login item (`app.setLoginItemSettings`): the application opens; `wasOpenedAtLogin` stands for `--login` | `~/.config/autostart/tillerly.desktop`: the AppImage with `--login` |
| after Quit | the application where it was installed: nothing written | `~/.local/share/applications/tillerly.desktop`: the AppImage with `%u`, `MimeType=x-scheme-handler/tillerly`, made the links' handler (`app.setAsDefaultProtocolClient`); its icon copied to `~/.local/share/icons/hicolor/512x512/apps/tillerly.png` |

`LoginItemsRegistry.of(platform, packaged)` picks them; `app uninstall` knows only launchd's and XDG's,
the login items of an application not installed.

## Where it lives

| Path | What |
| --- | --- |
| [`apps/runner/src/runner-app/`](../apps/runner/src/runner-app/runner-app.module.ts) | `RunnerAppModule`, the main process: `main.ts` (Electron's entry: the scheme registered, the app's name, one instance, the links before ready, the Nest context, its close on quit), `preload.ts` (This machine's), `dashboard-preload.ts` (the bridge, D180), `AppAutoPairingService` (the pairing started by itself, D180); `RunnerAppService` (its start: the IPC, the tray drawn from each view, the window, the login items), `AppViewService`, `ServiceReportService`, `RunnerCommandsService` (a command's phase and failure), `ConfirmationsService`, `AppActionsService`, `AppPairingService`, `AppEnvironmentService`, `AppUpdatesService` (Tillerly Desktop's update, D181), `AppServiceFollowService` (the service written again after a move, restarted after an update), `AppSettingsService` (the control plane, `app.json`), `AppMutesService` (the member's mutes, the API's, D161), `AppLoginService`, `AppIpcService`, `AppNotificationsService` (D158), `AppConfirmationsService` (D160: the window opened for a job waiting, its answer and a removal on the socket); its contract (`runner-app.validators.ts`, `.types.ts`, `.interface.ts`, `.constants.ts`, `.errors.ts`) |
| `apps/runner/src/runner-app/dashboard/` | the dashboard's scheme (D180): `DashboardProtocolService`, `ControlPlaneForwarder`, the ports `AppNetwork` (`ElectronNetwork`) and `DashboardSource` (`BundleDashboardSource`, `ViteDashboardSource`), its contract (`dashboard.constants.ts`: the scheme, the headers, the five sign-in routes, the policy; `.interface.ts`, `.types.ts`, `.validators.ts`: the release's file) and `utils/` (`ForwardedHeadersUtils`, `SignInEventsUtils`, `DashboardFilesUtils`, `ContentPolicyUtils`) |
| `apps/runner/src/runner-app/sign-in/` | the desktop sign-in's token: `SignInTokenService`, the port `Keychain` and `ElectronKeychain`, its contract |
| [`apps/runner/src/runner-app/local-api/`](../apps/runner/src/runner-app/local-api/local-api.service.ts) | this machine's API: `LocalApiService` (its start, a state machine), `LocalSignInService` (the local sign-in, the start shown), the port `LocalSecretStore` (`KeyringLocalSecret`, `FileLocalSecret`), `utils/` (`LocalApiRulesUtils`, `LocalSecretChoiceUtils`), its contract (`local-api.constants.ts`: the commands, the readings' waits, `LOCAL_API_MOVES`, `SIGN_IN_MOVES`, `READY_SHOWN_AS`, the keychain's item; `.validators.ts`: the loopback URL, the test keychain's file; `.interface.ts`, `.types.ts`, `.errors.ts`) |
| [`apps/web/src/features/desktop-start/`](../apps/web/src/features/desktop-start/index.ts), `lib/i18n/en/desktopStart.ts` | the start gate: `StartGate`, `StartingScreen`, `StartFailedScreen`, `SignInRefusedScreen`, the parts both screens share (`WhatFailed`, `StartActions`), the tables of `start.ts` (`START_SCREEN`, `FAILED_TITLE`, `FIRST_START`, `detailsOf`, `signInDetailsOf`), `use-start.ts` |
| `apps/runner/e2e/support/local-api-bench.mts`, `e2e/tests/support/local-stack.ts`, `e2e/tests/local-edition.spec.ts` | the local stack: the bench (the API service's supervisor from the Runner's build, a home of the test's own, the staged API given as a folder), its start — the staged API copied into the home —, its roles' clients and a failed machine's files; the spec |
| `apps/runner/src/runner-app/approval/` | the pairing approved by the application: `AppApprovalService`, `ApprovalRulesUtils`, its contract (the route, the 409's schema, the phases' state machine) |
| `apps/runner/src/runner-app/utils/dashboard-links.utils.ts` | a link's page in the dashboard's window: `tillerly://join` and `password`, a notification's path |
| [`apps/web/src/lib/desktop/`](../apps/web/src/lib/desktop/desktop.ts) | the dashboard's side of the bridge: `clientOf`, `openThisMachine`, `outsideLinkOf`, `handsOff` (the hosted build, `VITE_TILLERLY_HOSTED`), `followUpdate`, `downloadUpdate`, `restartToUpdate` |
| [`apps/web/src/features/desktop-update/`](../apps/web/src/features/desktop-update/index.ts), `lib/i18n/en/desktopUpdate.ts` | the update on the dashboard: `UpdateGate`, `UpdateRequiredScreen`, `UpdateBanner`, the rules of `update.ts`, the hooks of `use-update.ts` |
| `e2e/tests/desktop-update.spec.ts` | the banner with the bridge played by the test |
| [`apps/runner/e2e/`](../apps/runner/e2e/tillerly-desktop.spec.ts) | the application's own end-to-end specs, copied with the Runner: `playwright.config.ts` and `global-setup.ts` (the bundle built), `e2e.constants.ts`, `support/` — `app.ts` (the launch, the windows, the sign-in), `fake-control-plane.ts` (the fake started as a process, given a minimum), `update-feed.ts` (a feed of one newer version), `fake-runner.mts` (the fake Runner both suites start) —; `tillerly-desktop.spec.ts` on the fake: the sign-in and the pairing by itself, the banner and Later, the 426's screen. `npm run e2e:desktop`; results in `e2e/.results/`, ignored |
| `apps/runner/scripts/write-release.mjs` | the release's control plane written into the bundle |
| `apps/runner/scripts/package.mjs`, `package-config.mjs` (and its `.d.mts`), `apps/runner/test/packaging/` | the installer (D181): electron-builder's configuration and its build; `release/` is ignored by git, Prettier and ESLint |
| `apps/runner/scripts/api-staging.mjs` (and its `.d.mts`), `stage-api.mjs`, `api-prisma.config.mjs`, `apps/runner/test/packaging/api-staging.spec.ts` | the local edition's runtime in the installer (D184): the API's bundle staged with its prompts, schema, migrations, Prisma's configuration and node_modules; PostgreSQL's binaries pruned and the schema engine staged by architecture into `stage/` (ignored by git, Prettier and ESLint), which electron-builder copies into Resources |
| `apps/runner/src/runner-app/utils/app-runtime.utils.ts`, `app-service-follow.service.ts`, `utils/service-follow.utils.ts`, `login/electron-login-items.adapter.ts`, `login/appimage-login-items.adapter.ts` | Tillerly Desktop installed: its Runner, the service written again after a move, its login items |
| `apps/runner/src/runner-app/{desktop,runner-cli,control-socket,updater,login,notifications}/` | the ports and their one adapter each: `Desktop` (`ElectronDesktop`, its `notify`, D158), `RunnerCli` (`NodeRunnerCli`), `RunnerSocket` (`HttpRunnerSocket`; `answer` and `forget`, its two writes, D160), `AppUpdater` (`ElectronAppUpdater`, electron-updater, D181), `LoginItems` (`LaunchdLoginItems`, `XdgLoginItems`, and installed `ElectronLoginItems`, `AppImageLoginItems`), `NotificationsStream` (`HttpNotificationsStream`, the API's stream of notifications), `NotificationMutesStore` (`HttpNotificationMutes`, the member's mutes on the API, D161) |
| `apps/runner/src/runner-app/utils/` | `AppViewUtils`, `TrayMenuUtils`, `ConfirmationUtils`, `AppWordsUtils`, `NotificationMutesUtils` (a box's change, why a read failed), `UpdateStateUtils` (an update's next state), `AppRuntimeUtils`, `ServiceFollowUtils`, `SseUtils`, `LoginFilesUtils`, `AppBundleUtils`, `RunnerCommandUtils` (a command said as a member types it) |
| `apps/runner/src/runner-app/i18n/` | the app's bundle, English first, typed for i18next in the main process and the window |
| `apps/runner/src/runner-app/commands/` | `tillerly-runner app` and `app uninstall` (`AppCommandsModule`, `AppCommandsService`, `AppLauncher` / `ElectronAppLauncher`) |
| [`apps/runner/window/`](../apps/runner/window/src/main.tsx) | This machine's window: `app/` (the view from the main process, the screen by phase; `confirm`, D160), `pairing/` (`PairingNoticeLine.tsx` and its table in `pairing.ts`, D180), `settings/KeepingNotice.tsx` (D180), `confirmations/` (`ConfirmScreen.tsx`, `LineText.tsx`, `lines.ts`, D160), `settings/` (`NotificationsSection.tsx` and `notifications.ts`, D158; `ConfirmedSection.tsx`, D160), `ui/atoms/` (shadcn's copy; `checkbox.tsx`, see the gotchas), `ui/global.css`, `lib/`; its `vite.config.mts`, `tsconfig.json`, `components.json`, `index.html` |
| [`apps/runner/src/protocol/notifications/`](../apps/runner/src/protocol/notifications/notifications.validators.ts) | the protocol's notification (D158): `notificationKindSchema`, `notificationSchema`, `mutableNotificationKindSchema` and `notificationMutesSchema` (D161), their types, `NOTIFICATION_EVENT`, `NOTIFICATION_TITLE_MAX`; the routes are `RUNNER_ROUTES.notifications` and `notificationMutes` of `runs/remote-runner/` ([runner](runner.md#the-protocol)) |
| [`apps/api/src/notifications/`](../apps/api/src/notifications/notifications.module.ts) | the API's side (D158), `NotificationsModule` (imports `PermissionRequestsModule`, `RunnersModule`, `RunsModule`, `WorkModule`, and reads the global `SettingsService`; writes no table): `NotificationsController` (the stream), `NotificationMutesController` (`GET` and `PUT /api/runner/notification-mutes`, D161), `NotificationsListener` (what is told, to whom), `NotificationsService` (the mutes applied, the summary of a stream opened, D161), `NotificationStreamsService` (the open streams by member, their keepalive, closed on a revocation), `NotificationMapper` (the protocol's notification of each fact, the summary's), `notifications.constants.ts` (the pages, the keepalive, the freshness, `BUILD_STATES_TOLD`, `TICKET_STATUSES_TOLD`, `FAILED_SESSIONS_TOLD`), `notifications.interface.ts`, `utils/notification-title.utils.ts`, `utils/told-events.utils.ts`, `utils/notification-mutes.utils.ts` (a kind shown, the summary's count) |
| `apps/runner/assets/`, [`apps/runner/scripts/draw-icons.mjs`](../apps/runner/scripts/draw-icons.mjs) | the tray's icons by state (template images for macOS, light ones for Linux) and the launchers' icon, drawn by the script from the brand's mark as the site draws it (`tillerly-mark-black.svg`: eight spokes, the hub's two eyes) |
| `apps/runner/src/service/utils/service-environment.utils.ts`, `service-report.utils.ts` | `service env` and `status --json`, in the Runner's [`service/`](runner.md#the-service-of-the-user-d78) |
| `apps/runner/test/runner-app/` | the shell (D180): the scheme and the forwarding (`dashboard-protocol.spec.ts`), the token (`sign-in-token.spec.ts`), the approval (`app-approval.spec.ts`), the links (`dashboard-links.spec.ts`), the windows, the bridge and the pairing started by itself (`app-flows.spec.ts`), the pairing's line (`app-view.spec.ts`); the view, the menu, the questions, the login files, the SSE reader, the `app` command and its launcher (Electron's folder a folder of the test's: no binary, then a script in its place), and the flows — stop, start, save, pair, update — over the ports kept in memory; the notifications shown, the summary's words, the mutes read, changed, refused and not read, `app.json` of 0.5.0 (`app-notifications.spec.ts`) and the stream over a local HTTP server (`http-notifications-stream.spec.ts`); the Machine confirmations' window and writes (`app-confirmations.spec.ts`, and `http-runner-socket.spec.ts` over a real socket) |
| `apps/api/test/notifications/`, `apps/api/test/integration/notifications.spec.ts` | the freshness, the dedupe, the titles and the mutes' rule (`notification-rules.spec.ts`); the notifications on the service started whole — a kind muted not sent, `session_failed` muted by default, the summary of a stream opened, the mutes read and written with the Runner's token |
| `e2e/tests/tillerly-desktop.spec.ts` | Tillerly Desktop through Electron (D180): the dashboard on its scheme, links, the bridge; the sign-in, the pairing by itself and the `409`, run against the API ([below](#tests)); the 426 is proven in `apps/runner/e2e/` |
| `e2e/tests/runner-app.spec.ts`, `e2e/tests/support/runner-app.ts`, `apps/runner/e2e/support/fake-runner.mts` | the app in Electron, driven by Playwright, against a fake Runner that pairs with the stack's API: the pairing and the service, a kind muted and a human action shown, a command secret confirmed in Confirm on this machine then removed from Settings (D160; the fake answers `POST` and `DELETE /confirmations` from `fake-runner-confirmations.json`), the app's command typed again with another control plane, and Update with the app started again ([testing](testing.md)) |
| `e2e/tests/notifications.spec.ts`, `e2e/tests/support/notifications.ts` | the stream as the app opens it, from a `FakeRunner` paired on Settings › Runner: a human action written as the API writes it (`seedOpenedAction`), told at the outbox's next pass, its link opening the item on Work; one open before the stream opens, summed up as `waiting`, its link opening Work, and nothing summed up once the member muted `human_action` on the API (`FakeRunner.mute`, `developerMuted`, `resetDeveloperMutes`) |

## Gotchas

- **The staged API is started outside the repository, or it proves nothing**: inside the
  checkout, Node resolves `@tillerly/runner/protocol/*` through `apps/runner/package.json`'s exports and
  the root `node_modules`, which the installed application has neither of — so a bundle whose
  `bundle:api` alias is removed still starts there, and fails only from the DMG. The local stack
  copies `bundle/api` into the test's home under the system's temporary folder (`startLocalStack`); with
  the alias removed, `local-edition.spec.ts` fails on `Cannot find module`.
- **PostgreSQL's socket is one per user on macOS** (`getconf DARWIN_USER_TEMP_DIR`/`tillerly`): an end-to-end
  stack started with the real command would meet an installed Tillerly's. The bench says its host is
  Linux, as the API service's own tests do, so that the socket is in its home's `run/`.
- **`@napi-rs/keyring` is loaded with the main process's bundle** (`--packages=external`, a require at the
  top of the bundle): a machine with no keychain module for its platform does not start the application;
  N-API keeps it the same module under Electron and Node.
- **The local secret goes to this machine's API alone, checked at the sending** (`LocalApiRulesUtils.secretRefusalOf`):
  between a read of the start and Try again of a refused sign-in, a later start's `--url` may name
  another control plane, so the source and the loopback are checked again where the secret is sent,
  `NOT_THIS_MACHINE`.
- **A path the page may not ask is refused in the API's spelling** (`ForwardedHeadersUtils.routePathOf`):
  Express matches routes blind to case and ignores a trailing slash, so `/api/sign-ins/local/` or
  `/Api/Sign-Ins/LOCAL` would otherwise reach the local sign-in.
- **This machine's API is read one read at a time** (`CoalesceUtils.coalesced`): Try again asks a read
  of its own while the timer's may be running, and two reads not coalesced could each install the
  service. A new loop of the main process coalesces from its first line.
- **The window is held at starting while the person is signed in** (`shownOf`): otherwise the
  dashboard asks `/api/me` the moment the API answers, is refused `401` and draws the sign-in page for
  the instant the local sign-in takes. A refused sign-in is a screen of its own, since this API refuses
  the sign-in page's.

- **What the view reads cannot ask the view**: `AppViewService` reads
  `AppUpdatesService.state`, and `ConfirmationsService` reads the view — so the update service asking a
  question itself would make a cycle Nest refuses at the start, which only the flows' test, wiring it
  by hand, shows. The question before Restart to update is `AppActionsService`'s, which holds the
  confirmations; a new state the view reads stays a service of state alone.
- **The bridge's keys are asserted**: `tillerly-desktop.spec.ts` reads `Object.keys(window.tillerlyDesktop)`
  — a call added to `dashboard-preload.ts` is added there too.
- **macOS updates from a zip, never from the DMG**: electron-updater's MacUpdater installs the zip
  beside a release, so `npm run package` makes one per architecture and both architectures in one build
  (one `latest-mac.yml`); a DMG alone would install but never update.
- **The AppImage's services were tried in a container, not on a Linux desktop.** An arm64 AppImage
  built in `node:24` and run in Ubuntu 24.04 with systemd, a session bus, gnome-keyring and a virtual
  display: the first start installs both services of `systemd --user`, the API's starts whole —
  `initdb`, the migrations (Prisma's schema engine on OpenSSL 3), its socket in `$XDG_RUNTIME_DIR` —,
  its four secrets in the Secret Service, the Runner connected. What a container cannot show waits for a
  Linux machine: the x64 AppImage the release ships, a desktop session's keyring and its dialog, the
  sandbox's denial of the session bus to a confined session ([security](security.md#against-the-standards)).
  The arm64 AppImage's runtime asks for `libz.so`, which only zlib's development package installs: it
  does not start on a stock Ubuntu — the release builds no arm64 AppImage. A service's Electron process
  tries a display and a GPU at its start and gives up, two lines of errors in the journal.
- **Electron's login item passes no argument on macOS**: started at login, the application reads
  `app.getLoginItemSettings().wasOpenedAtLogin` instead of `--login` (`main.ts`), which macOS 13 and
  later may no longer report — the dashboard's window then opens at login.
- **Running the built application on a contributor's machine touches that machine's own Runner**:
  installed or not, it reads `~/.tillerly` and installs the service there. A trial of a build runs it
  with `TILLERLY_DATA_DIR` of its own, or not at all; `--version` through `ELECTRON_RUN_AS_NODE=1` is
  harmless.
- **`net.fetch` from the main process sends `Sec-Fetch-Site: none`** and no `Origin`: the API's local
  access policy takes `none` with `Tillerly-Client` ([security](security.md)), or every write of the
  application would be refused.
- **Vite's HMR names the page's host by default**, `dashboard` under the application's scheme: its
  WebSocket is refused by the policy and never falls back. The dashboard's Vite names its own
  (`server.hmr.host: 'localhost'`, `clientPort`), which a browser on 5173 opens the same.
- **The end-to-end specs give Electron `--use-mock-keychain`** (and the fake Runner's update starts the
  app again with it): without it, the application under test would make **Tillerly Safe Storage** in
  the machine's real Keychain, and a binary of another worktree reading it would raise a dialog.
- **safeStorage's synchronous calls are deprecated in Electron 45** ("isEncryptionAvailable is
  deprecated", printed in the app's log): `ElectronKeychain` uses `isAsyncEncryptionAvailable`,
  `encryptStringAsync` and `decryptStringAsync`, and `SignInTokenService` reads where the token is kept in
  its `onModuleInit`, which Nest awaits before the application starts.
- **A later start's `--url` reaches the app a moment after the command returns**: the command ends once
  Electron spawned, the running app hears it once that Electron told it. The spec waits for that Electron
  to have quit (`appsGiven`) before it pairs.

- **One command at a time.** `RunnerCommandsService.during` refuses a command while another runs
  (`RUNNER_APP_BUSY`, logged): the menu and the window offer none then, but a second click lands
  before the view that hides the button, and Pair again… and Save stay on screen. Without it, two
  commands would run at once and the first to end would clear the other's phase.
- **Electron's lock of one instance is in its `userData`, which `HOME` does not move on macOS** (`~/Library/Application Support`, read from the account, not from the environment): an app started on another home and data folder — the end-to-end tests' — would find the member's own running app, hand it its `--url` (the test stack's address, as a control plane to pair with) and quit. `main.ts` sets `userData` to `<dataDir>/runner/electron` before asking for the lock: one app per data folder. An app of 0.4.1 or before keeps its lock in the old folder, so it and a later one started beside it do not see each other once.
- **A Runner killed ends nothing on its socket.** Its answer to `GET /watch` is closed, never ended:
  `HttpRunnerSocket` listens to `close`, or the app would keep the last state — Online, its sessions —
  for ever and never open the socket again
  ([`http-runner-socket.spec.ts`](../apps/runner/test/runner-app/http-runner-socket.spec.ts), over a
  real socket).
- **`status --json` is read from the standard output alone** (`RunnerCli.printed`): mixed with the
  other, a warning of Node's (`NODE_EXTRA_CA_CERTS` not read, a deprecation) would be the last line,
  the report never read, and the app would stay Connecting with no word of why.
- **The Runner being paired is the app's child, started on its own**: `AppPairingService` stops it
  when the app shuts down, or Quit during a pairing would leave it running — and paired, once approved,
  outside the service.

- **The preload requires nothing but `electron`.** It runs in a sandbox, and its bundle takes what it
  imports whole: a constants file reaching `node:path` (through the service's constants) leaves the
  window blank — "Unable to load preload script" —, which no test in jsdom sees. Its channels live in
  `ipc.constants.ts`, which imports nothing;
  [`preload.spec.ts`](../apps/runner/test/runner-app/preload.spec.ts) holds both to it.
- **The login agent outlives its job**: loaded as a login loads it (`launchctl bootstrap gui/<uid>`
  of the agent the app wrote, the app quit first), launchd runs `tillerly-runner app --login` once,
  which ends with 0 (`runs = 1`, `last exit code = 0`), and the app it started stays, with no window,
  after the agent's command ended — and after the agent is booted out: Electron is started detached,
  in a session of its own, so launchd does not take it with the job. `app uninstall` then removes the
  agent and the launcher; the service keeps running. Untried: the menu bar's icon at login, and a
  login after a restart.
- **On macOS, Stop and Restart act on the service of the user**: Stop disables it and boots it out,
  Restart enables it and starts it again (a new pid); the login agent and the launcher are written at
  the app's start and removed by `app uninstall`, the service left running and enabled. A Runner
  started by hand on the same `~/.tillerly` is the one the app shows on the socket ("Cannot reach … ·
  trying again", then Online once the service stops and leaves it the connection), as the gotcha
  below says.
- **`ELECTRON_RUN_AS_NODE` makes Electron a Node.** An editor's terminal or extension (VS Code's)
  may set it: Electron then runs the main process as plain Node, and `require('electron').app` is
  undefined. `tillerly-runner app` never passes it (`APP_DROPPED_VARIABLES`); start Electron by hand
  with `env -u ELECTRON_RUN_AS_NODE`.
- **Electron downloads its binary the first time it is asked for, not at install.** Electron 45 has
  no postinstall: `npm install` downloads nothing, and the first `tillerly-runner app` of a checkout
  prints "Downloading Electron binary..." and waits (about 100 MB). Tillerly Desktop installed carries
  its own.
- **The app runs from the bundle only.** Its main process finds its window (`../window`), its preload
  and its icons (`../assets`) beside itself in `bundle/`: `npm run app -w @tillerly/runner` bundles
  and starts it; `npm run runner -- app` (the compiled sources) is refused.
- **A command of the service is `service` and its verb.** `RunnerCommandsService.service` puts
  `service` in front of what it is given: the tables give the verb only (`START_ARGS`). The e2e's
  fake Runner refuses a verb the Runner does not have, so a `service service` fails there.
- **The view keeps no flash.** A command's phase is cleared only after the service is read again,
  and a pairing turns `starting` as soon as its Runner is online: without both, the window would show
  "Stopped" between the pairing and the install.
- **The repository's Runner and the service's share `~/.tillerly`.** Started together, they take
  turns on the control socket (and `RUNNER_ALREADY_CONNECTED`, [runner](runner.md)): the app shows
  whichever listens last, and the service refused says "Cannot reach …", though the API answers.
  `npm run dev` starts no Runner: the repository's is started by hand, the service stopped.
- **A notification's link names the API's `dashboardUrl`**, `127.0.0.1` in development (as the
  pairing's link), while the member may sign in on `localhost`: a sign-in is per host, so the link
  then opens the dashboard signed out. The e2e opens the link's path on the browser's own host.
- **A fact written outside a transaction of the writer is told up to a minute late.** The outbox
  dispatches after the commit of `PrismaDomainEventWriter.transaction`; an event put in the table
  otherwise — the e2e's `seedOpenedAction` — waits for the replay's next pass (`DOMAIN_EVENTS_REPLAY_MS`,
  one minute, [domain-events](domain-events.md)), and a pass retries every event still pending: with
  other specs' events failing in it, one pass may outlast the minute, so `notifications.spec.ts` waits
  two.
- **An event of the outbox comes again when another listener of its name fails** (one
  `handled_at` per event, [domain-events](domain-events.md#gotchas)): the Builder listens to
  `BuildChanged` and `TicketStatusChanged` too. `ToldEventsUtils` tells an event once per process, and
  not once it is older than 10 minutes — after a restart, which forgets what it told.
- **Electron's `Notification` nothing holds is collected**, and its click is lost with it:
  `ElectronDesktop` holds each one in a set until it is clicked or closed.
- **The confirmation's window names tickets, not an agent** (D160): it says "PAY-412 · waiting to
  start", the protocol's job carrying no actor type to name it by; a job with no ticket would say
  "Waiting to start" alone. Naming the agent is a field added to the job — the protocol and the API —,
  left until a member needs it.
- **A line confirmed from a terminal shows in Confirmed on this machine late.** `tillerly-runner policy
  confirm` writes the Runner's file from its own process; the Runner tells its socket at its next
  change only ([policies](policies.md#gotchas)).
- **The window has one `status`, the state bar's.** The e2e reads the state by
  `getByRole('status')`, so a second `role="status"` breaks `runner-app.spec.ts`: the Notifications'
  line saying why the mutes cannot be read is `aria-live="polite"`, announced as it changes without
  being a status of its own.
- **A Linux with no notification daemon shows nothing**: `Notification.isSupported()` is false there,
  and `notify` returns.
- **`window/src/ui/atoms/checkbox.tsx` was not written by the CLI in the window's folder.** shadcn's
  CLI does not run there non-interactively: the folder has no `package.json`, and it asks to set up
  a project. It is the CLI's output for the dashboard (`packages/ui/src/atoms/checkbox.tsx`, the
  `radix-nova` style) copied, without `'use client'` (its `components.json` says `rsc: false`). Against
  the window's rule — its primitives written by its CLI — until the CLI runs in that folder (below).

## Against the standards

- **This machine's API, what is left**: `LocalApiService` keeps the steps asked at this
  start in memory (`taken`: install and restart once each), rebuilt at the next; its health check's
  `.catch` reads an API not answering as not ready (logged at debug). **Try again on an application
  moved** runs `api start` on the service's old program; the next start of the application installs it
  again. The bench imports the Runner's build (`createRequire`, its types from the sources): Node
  strips no decorators. **The API answering on the kept port is not proven to be this machine's**: another
  local user listening there while the API is down would be sent the local secret (it takes a second
  local user and a race) — the API proving it holds the secret first is a change of the local
  sign-in's route, a decision to ask.

- **The installer's staging is a script, not a module**: `api-staging.mjs` decides by platform with `if`s and tables in plain JavaScript, as `package-config.mjs` does; its Prisma CLI's parts are what `migrate deploy` loads on Prisma 7.10 — a Prisma upgrade may load more, which `api-staging.spec.ts` (the staged CLI run on a real PostgreSQL) shows before a release does. Linux's schema engine is the build machine's OpenSSL's target.
- **The shell's edges branch** (D180): `ElectronDesktop.openDashboard` (a window open or not),
  `handle`'s refusal, `ElectronKeychain.backend` — adapters at the edge, where the rule allows it —;
  `AppNotificationsService.shown` writes a notification's shape in a service, a mapper's job → a
  method of `AppWordsUtils` or a mapper of its own when the view of a notification grows.
- **`AppViewUtils.viewOf` is 33 of complexity** (D180's sign-in view added to it): every `??` of a
  fact not read yet → its parts — the machine, the update, the host, the sign-in — each a method of
  the util, `viewOf` writing their results.
- **`ApprovalAnswer.text` is read twice** (the 409's schema, the refusal's): each a `JsonUtils.parseText`
  of its own schema, cheap and once per approval.

- The window's tests are the e2e's (`runner-app.spec.ts`) and the main process's units: no test of
  its components in jsdom, as `apps/web` has (its rules are modules tested through the flow).
- `AppViewService` builds the view in its constructor from seven subjects (the mutes the seventh,
  `AppMutesService`'s, D161): a subscription a constructor starts, ended at shutdown.
- **A job answered elsewhere closes without saying so** (D160): a job the Runner no longer lists (the
  session ended meanwhile) closes with no line; an answer not taken while the job still waits is said
  and offered again → a line of the window's state for a job gone.
- **A primitive copied, not generated** (the gotcha above): `checkbox.tsx` of the window is the
  dashboard's CLI output copied → generated by shadcn's CLI in `apps/runner/window/` once it runs
  there (a `package.json` for the window, or the CLI's flags that skip its set-up).

## Tests

- **This machine's API**: [`local-api.spec.ts`](../apps/runner/test/runner-app/local-api.spec.ts) —
  every row of what a read leads to (nothing read, a failed start before an answering API, install once,
  restart once on another or no version, never when not installed, a URL off the loopback never used),
  the moves out of a failed start, the start shown while signing in; the control plane's sources (`--url`,
  installed: this machine and the release's kept aside, not installed: this machine only with an
  `endpoint.json`, a later `--url` never taken back); the start through the fakes — ready at once on
  `--url`, installing then ready on the URL with `Tillerly-Client`, restarted after an update, a failed
  start that sends nothing, Show the copy under the backups and refused outside them, Try again starting
  the service; Try again and Show the copy refused when nothing failed —; the local sign-in, a state machine
  — the secret in the body only, the token kept, the window loaded again and told ready only then;
  a refusal told `sign_in_refused` with its status and code, never the secret, not asked again by itself,
  Try again signing in; a token kept by an earlier start signed in already, a token forgotten signing in
  again; no local secret refused naming the keychain; Try again of a failed start the service's; the
  moves the machine has not refused —; the local secret's two stores.
  [`dashboard-protocol.spec.ts`](../apps/runner/test/runner-app/dashboard-protocol.spec.ts): the page's
  local sign-in `404`, never forwarded. [`tray-menu.spec.ts`](../apps/runner/test/runner-app/tray-menu.spec.ts):
  Tillerly could not start, Open Tillerly enabled. [`app-flows.spec.ts`](../apps/runner/test/runner-app/app-flows.spec.ts):
  the three channels the dashboard's window's. [`package-config.spec.ts`](../apps/runner/test/packaging/package-config.spec.ts):
  the keychain's module unpacked for the main process.
  [`StartGate.test.tsx`](../apps/web/src/features/desktop-start/components/StartGate.test.tsx): ready at
  once in a browser; starting before the first word in the application; the failed start's screen for a
  migration (the data safe, the copy, Show the copy, Try again, How) and for PostgreSQL and the API (no
  copy, no going back); Copy the details' four lines; a refused sign-in's screen — its title, the
  refusal's line, Try again and Copy the details and no other button, its three lines copied.
  [`e2e/tests/local-edition.spec.ts`](../e2e/tests/local-edition.spec.ts), on the local stack: the API
  connected as `tillerly_api`, the tables `tillerly`'s, as `tillerly_api` a row read and `DROP`, `ALTER`
  and `COPY … TO PROGRAM` refused `42501`; `LOCAL_SECRET_REFUSED`, `ONLINE_INSTANCE_REQUIRED` (a
  sign-in with a password, a registration), the person — `<user>@localhost`, `local` alone, their own
  tenant — refused an invitation `ONLINE_ENTITLEMENT_REQUIRED`; Tillerly Desktop started on it signed in
  by itself on their Work — no sign-in page, no cookie, its token's file 0600 —, paired by itself
  (`service install`), its menu with none of the phase 2's entries, Settings › Runner naming This machine
  and offering no other, the page's local sign-in `404`; a local secret not this machine's said by its screen with
  `401 LOCAL_SECRET_REFUSED`, never the sign-in page, and Try again, the right secret back, signing the
  person in on their Work; and the person refused a change of password. And the failed start's screen on a machine of
  the test's (a `start-failure.json` written): its words, Show the copy given the copy, How, Try again
  running `api start` and saying Tillerly starts.

- **The local edition's runtime staged**: [`packaging/api-staging.spec.ts`](../apps/runner/test/packaging/api-staging.spec.ts) — `stageModules` keeps what runs and none of the build machine's engine, of other databases' runtimes, of types or of Prisma's embedded database; PostgreSQL pruned by `stagePostgres` (smaller than the package) and the schema engine staged run the API's service whole with the staged CLI: the cluster made, migrated, the API ready.
[`e2e/tests/tillerly-desktop.spec.ts`](../e2e/tests/tillerly-desktop.spec.ts) (D180), the
application through Electron on the end-to-end stack, its keychain Electron's mock, filmed at the
dashboard's window's size (1280 × 800): its window is the dashboard on `tillerly-app://dashboard`,
signed in as nobody — the sign-in, a secure context, the bridge, no cookie —; `window.open` of a vendor's
page and a navigation elsewhere go to the browser, the window staying; `tillerly://join#…` opens `/join`
with its token, `tillerly://settings/runner?code=…` nothing; the bridge opens This machine, which says
"Sign in to Tillerly to pair this machine". Against the API (the `Tillerly-Client` exemption,
`Tillerly-Sign-In-Token`, the bearer, `PUT /api/runners/mine` and its `409`): the
member's Runner on another machine, the dialog naming it, **Keep them there** then **Try again** and
**Move them here**; the sign-in in the window — no cookie, `sign-in.json` `0600` —, the machine paired
by itself, Settings › Runner naming This machine and its "Pair another machine" saying to sign in to
Tillerly Desktop on the other machine, the sign-out forgetting the token.
`runner-app.spec.ts` opens This machine through the bridge (`thisMachineOf`), and pairs as a Runner in
a terminal is, its code typed on Settings › Runner in the browser.

`apps/runner/test/runner-app/` (Vitest, `npm test -w @tillerly/runner`) and
[`e2e/tests/runner-app.spec.ts`](../e2e/tests/runner-app.spec.ts) (`npm run e2e`): the member pairs
the machine from the app — the browser it opens is the test's page, signed in, approving the code on
Settings › Runner —, the app installs the service, stops it while a session runs (asked first, naming
it), starts it again, and saves a variable added, its value given to the Runner's command only and
never on screen; then its Notifications, read from the API, show Build failed on, Session failed off
and Permission requests checked and locked ("A session waits for your answer"); it mutes Build failed
from the window — the API holds `['session_failed', 'build_failed']` for the member
(`developerMuted`), `app.json` no mute, no command run — and, once the member says from Work's menu
that the pull request of a ticket of theirs opened (**PR open**: the API's write announces
`TicketStatusChanged`, dispatched at once), shows "ACME-457: pull request opened" / "Review it from
Work.", through Electron's `Notification` stubbed by `stubDesktop` (`notifiedButSummaryBy`: the summary
of what waits, told when its stream opens from what the other specs left open, left out); the menu bar's real tray is drawn, the dialogs and the browser are replaced in the
main process. Filmed at the window's size (680 × 780). And the Machine confirmations (D160): on a
machine seeded paired, a job of the fake Runner asks (`askConfirmation`) for a command secret this
machine has not confirmed — the window opens on **Confirm on this machine**, "ACME-143 · waiting to
start", "$GCP_TOKEN ← gcloud auth print-access-token" and the warning —; Confirm, and the fake Runner
holds no job waiting and the line kept (`confirmationsOf`), listed under **Confirmed on this machine**;
Remove, and it lists none ("No command confirmed: …").

The Machine confirmations (D160):
- [`app-confirmations.spec.ts`](../apps/runner/test/runner-app/app-confirmations.spec.ts): the window
  opened by itself once per job asking, and again for the next; the answer written on the socket, and
  refused when the session ended meanwhile; a line removed asked of the Runner; the view showing a job
  waiting over Settings of this machine with the lines confirmed, and its screen as before with none —
  nothing listed with no Runner on the socket.
- [`http-runner-socket.spec.ts`](../apps/runner/test/runner-app/http-runner-socket.spec.ts), over a real
  socket: an answer and a line removed each one request, true when taken, false when refused; nothing
  taken with no Runner listening.

The notifications (D158, D161):
- [`app-notifications.spec.ts`](../apps/runner/test/runner-app/app-notifications.spec.ts): a human
  action shown as "<key> needs you" with its words, its click its page; a build failed with no title
  shows its kind's body; a failed session sent shows — the app filters nothing; the summary in one or
  many ("3 things wait for you", "1 thing waits for you"); a Permission request shown with what it
  asks, else "Open Tillerly to answer it." (D154). `AppMutesService`: the mutes read at the start and
  at each opening of the stream; not paired, `not_paired`; the control plane out of reach,
  `unreachable`; a box changed writes the whole list; refused, the mutes kept with `not_saved`; a box
  changed before a read refused; a mute of a Permission request or of the summary refused by the
  window's message. An `app.json` of 0.5.0 with its mutes: the control plane kept, the mutes dropped
  at the next write.
- [`notification-mutes.spec.ts`](../apps/runner/test/protocol/notification-mutes.spec.ts), the
  protocol: a Permission request, the summary or an unknown kind among the mutes refused, a kind twice
  kept once, a notification with no count read as null, a count of 0 refused.
- [`http-notifications-stream.spec.ts`](../apps/runner/test/runner-app/http-notifications-stream.spec.ts),
  over a local HTTP server: the stream opened with the Runner's token (Bearer), each notification
  heard, a kind it does not know dropped, the keepalive ignored.
- [`notification-rules.spec.ts`](../apps/api/test/notifications/notification-rules.spec.ts):
  `ToldEventsUtils` (a recent event told once, an old one not), `NotificationTitleUtils` (the first
  line, a stop's first question, cut to the bound with the marker, none for an empty first line) and
  `NotificationMutesUtils` (a kind muted not shown, a Permission request and the summary always; the
  summary counting the human actions only while not muted, the requests always).
- [`notifications.spec.ts`](../apps/api/test/integration/notifications.spec.ts), on the service started
  whole (`startIsolationApp`), the member's and the teammate's apps listening: a human action told
  once with its words and link, and to nobody else; the same item added again tells nothing; a stopped
  session's first question as the title; a build failed told, a passed one not; the teammate's pull
  request opened told to the teammate only; a planner's failed session told once turned on — muted by
  default —, a resolver's not; a build failed muted on the API not sent; a stream opened again
  beginning with `waiting` and the count of open human actions; with `human_action` muted, the count of
  the Permission requests alone, and nothing with nothing waiting; the mutes read (default
  `session_failed`) and written whole, a kind twice kept once; no token `401`; the Runner revoked
  closes the stream. The isolation audit tries the three doors too, the mutes each party's own
  ([tenancy](tenancy.md#the-doors)).
- [`e2e/tests/notifications.spec.ts`](../e2e/tests/notifications.spec.ts): the member pairs a
  `FakeRunner` on Settings › Runner, it listens (`FakeRunner.listen()`, `heard`), a human action is
  written with its `HumanActionOpened` as the API writes them, the outbox's next pass tells it —
  exactly `{ human_action, ACME-458, its first line, http://127.0.0.1:4192/work/<id>, count null }` —,
  and its path opens the item on Work (the summary its stream may begin with left out). Then (D161): a
  human action open before the stream opens, and the stream begins with `waiting` — a count, Work as
  the link, which opens Work and the item on it —; `human_action` muted through
  `PUT /api/runner/notification-mutes` (`FakeRunner.mute`), a stream opened again says nothing.
