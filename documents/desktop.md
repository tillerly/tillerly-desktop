# Tillerly Desktop

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/desktop.md](generated/desktop.md) (D190).

The Runner and its control socket are the [runner](runner.md#the-control-socket-d157) node's; this
one holds the application, the services of the user it writes ([below](#the-services-it-writes-d78-d157)),
its notifications (D158, [below](#notifications-d158)) and the window of the Machine confirmations
(D160, [below](#machine-confirmations-d160); the mechanism is
[policies](policies.md#the-machine-confirmations-d160)'s).

## What it is

Tillerly Desktop (D171) is what a person installs and opens: a package of its own, `apps/desktop`
(`@tillerly/desktop`, D200), beside the Runner's (`apps/runner`, the Runner process alone and its
protocol). The Runner is a headless process its service of the user runs (D78); the application is a
second process beside it: it runs while the Runner is stopped — so it can start it again — and holds no
pairing and runs no session. The Runner is never published on its own (D187): the application carries its
bundle. From a checkout, `npm run app -w @tillerly/desktop` bundles it and starts it
(`npm run app:dev -w @tillerly/desktop` against `npm run dev`, [below](#tillerly-desktops-shell-d180)).

| Folder of `apps/desktop`                           | What it holds                                                                                                                                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`                                         | the main process — Electron's entry (`main.ts`), its Nest context (`RunnerAppModule`), its services, ports and adapters, the preloads                                                                                                            |
| `src/service/`                                     | the services of the user it writes — the Runner's and the API's, launchd and systemd ([below](#the-services-it-writes-d78-d157)) — and the API's supervisor, the API's service's program ([below](#the-applications-api-service-d184))           |
| `src/bridge/`                                      | the bridge to the dashboard's page (`@tillerly/desktop/bridge/*`, zod only): the one part of the package the dashboard imports                                                                                                                   |
| `src/common/`, `src/config/`, `src/control-plane/` | its own copies of the Runner's generic code, trimmed to what it calls, tested beside it (`test/common/`, `test/config/`, `test/control-plane/`)                                                                                                  |
| `window/` | the window of a Machine confirmation (React, Vite), its aliases `@desktop/*` |
| `scripts/`                                         | its bundles (`bundle-desktop.mjs`, `copy-bundle.mjs`), the release's control plane (`write-release.mjs`), the installer (`package.mjs`, `package-config.mjs`), the keychain module of each architecture (`native-bindings.mjs`, `fetch-bindings.mjs`), the API staged (`stage-api.mjs`, `api-staging.mjs`), the icons (`draw-icons.mjs`) |
| `e2e/support/`                                     | the end-to-end tests' local stack (`local-api-bench.mts`)                                                                                                                                                                                        |
| `assets/`, `test/`                                 | its icons; its specs (Vitest)                                                                                                                                                                                                                    |

It drives the Runner's **pairing through the Runner's own command**, the Runner in a terminal's mode
— the application's binary run as Node on `<bundles>/runner/main.js --url … --no-browser`
(`RunnerCli`, `NodeRunnerCli`) —, and **writes the services of the user itself** (D200): the port
`ServiceCommands` ([`service-commands.port.ts`](../apps/desktop/src/app/service-commands/service-commands.port.ts)),
its adapter `InProcessServiceCommands` calling `ServiceCommandsService` (install, start, stop,
restart, env, and `report()`) and `ApiCommandsService` (install, start, restart, `report()`) in the
main process, no command in between. One place knows launchd and systemd: its `service/`. A service is
written, and the Runner it pairs started, with an environment **built** from the application's, never
inherited whole (`CHILD_VARIABLES`): what `launchctl` and `systemctl` need, what a service records,
`TMPDIR`, `SHELL` and the proxies, then the data directory, `ELECTRON_RUN_AS_NODE=1` and a save's
values; a token of the shell that started it stays there. It reads the Runner's state on its control
socket (`GET /watch`) and its service with `ServiceCommands.runnerReport()`, and the machine's settings
by the Runner's command `config … --json` (`RunnerCli.config`, [below](#settings--this-machine-d206)).

```mermaid
flowchart LR
    M["Member"] -- "menu · Settings › This machine" --> A["Tillerly Desktop<br/>(Electron, its main process a Nest context)"]
    A -- "GET /watch on control.sock<br/>POST · DELETE /confirmations (D160)" --> R["Runner"]
    A -- "ServiceCommands: install · start · stop · restart · env · report()<br/>in the main process (D200)" --> SVC["src/service/<br/>(ServiceCommandsService, ApiCommandsService)"]
    SVC -- "launchctl / systemctl --user" --> S["Services of the user"]
    S -- "binary as Node: runner/main.js --service" --> R
    S -- "binary as Node: desktop/api-service.js" --> API["This machine's API<br/>(its supervisor, PostgreSQL)"]
    A -- "binary as Node: runner/main.js --url … --no-browser (to pair)" --> P["Runner in a terminal's mode"]
    A -- "binary as Node: runner/main.js config … --json (D206)" --> F["The machine's settings<br/>(the Runner's file, D176)"]
    A -- "electron-updater (Update, D181)" --> G["GitHub Releases"]
    A -- "GET /api/runner/notifications (the Runner's token)" --> API
```

**The end-to-end tests' Runner** (D200): `TILLERLY_TEST_RUNNER_NODE` and
`TILLERLY_TEST_RUNNER_SCRIPT`, read by [`TestRunnerUtils`](../apps/desktop/src/app/utils/test-runner.utils.ts)
and honoured only by an application not installed (`app.isPackaged`), as `TILLERLY_TEST_KEYCHAIN`
is, name the fake Runner (`e2e/vendors/fake-runner.mts`): the pairing then runs it, and the services'
commands are its own — `CommandServiceCommands`, its `service …` and `api …`, their reports a line of
JSON —, so that a spec touches neither launchd nor systemd. The in-process adapter is proven by its
unit tests (`in-process-service-commands.spec.ts`).

## Tillerly Desktop's shell (D180)

The shell has **one window**, the dashboard's — the application in the Dock, its icon bringing it
forward, closing it hiding it (the tray, the notifications and the pairing go on) —, and everything of the
machine is a page of it, **Settings › This machine** ([below](#settings--this-machine-d206)). A Machine
confirmation alone has a window of its own, open while a job waits ([below](#machine-confirmations-d160)).

```mermaid
sequenceDiagram
    autonumber
    actor P as Person
    participant W as Window: the dashboard (tillerly-app://dashboard)
    participant M as Main process (DashboardProtocolService, ControlPlaneForwarder)
    participant K as safeStorage (SignInTokenService)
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
    Note over M: a 401 or a sign-out answered forgets the token held when it was sent, another control plane's included
    M->>R: not paired and signed in: the pairing started by itself, once (AppAutoPairingService)
    R-->>M: a code on the control socket
    M->>C: PUT /api/runners/mine {code}, the bearer (AppApprovalService)
    alt 409 RUNNER_ON_ANOTHER_MACHINE
        M->>P: "Move your sessions here?" (a native dialog, Enter keeps them there)
        alt Move them here
            M->>C: {code, replace: true}
        else Keep them there
            M-->>W: Settings › This machine: "Your sessions stay on <machine>." + Try again
        end
    end
    M-->>W: tillerlyDesktop.onMachine: the machine, now and at each change (dashboard-preload.ts)
    P->>M: tillerly://join#token (macOS's open-url, a later start's argument)
    M->>W: /join#token: a page, never an act
```

- **The scheme**: `tillerly-app` is registered in `main.ts` before Electron is ready, standard,
  secure, with the page's fetch and streamed answers (`DASHBOARD_PRIVILEGES`).
  [`DashboardProtocolService`](../apps/desktop/src/app/dashboard/dashboard-protocol.service.ts)
  answers it by a table of routes: another host is nobody's (404); `/api/*` is
  [`ControlPlaneForwarder`](../apps/desktop/src/app/dashboard/control-plane-forwarder.service.ts)'s;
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
- **The token**: [`SignInTokenService`](../apps/desktop/src/app/sign-in/sign-in-token.service.ts)
  behind the port `Keychain` (`ElectronKeychain`, safeStorage's asynchronous calls): its ciphertext in
  `<dataDir>/runner/sign-in.json` (`JsonFileService`, `0600`), its key in the Keychain as **Tillerly
  Safe Storage** (`app.setName('Tillerly')`, `APP_NAME`); where Linux has no keyring (`basic_text`,
  `KEEPING_OF`), in memory only, and the dashboard opens at each start on Settings › This machine, which
  says "This machine has no keyring: Tillerly keeps your sign-in until it quits, and you sign in again at
  each start." (`MachineNotices`). A ciphertext this keychain does not decrypt is no token: the person signs in.
  With the end-to-end tests' keychain named (`TILLERLY_TEST_KEYCHAIN`, an application not installed,
  `LocalSecretChoiceUtils`), the port is [`TestKeychain`](../apps/desktop/src/app/sign-in/test-keychain.adapter.ts):
  a machine with a keyring whatever the machine, its ciphertext still safeStorage's.
  It is held and kept **with the control plane that issued it** (`HeldSignIn`, the file's
  `controlPlane`), and the forwarder is given it for that one only (`tokenFor`): whatever is asked of
  another between a later start's `--url` and the token forgotten goes with no bearer. A file of an
  earlier version names none and is not read: on this machine the application signs the person in
  again by itself.
- **The API's words, imported** (D200): the headers, the client, its version and the device's name
  are the API's sign-ins contracts (`DESKTOP_HEADERS`, `desktopClientSchema`, `deviceNameSchema` of
  `@tillerly/contracts/sign-ins/*`), the `426` the API's `desktop-versions` contract; the routes it
  forwards, signs out, signs in locally, asks the health of and approves on are built from the
  routes the API's controllers are declared with (`REGISTRATION_ROUTES`, `PASSWORD_RESET_ROUTES`,
  `PASSWORD_LINK_ROUTES`, `INVITATION_ROUTES`, `SIGN_IN_PATH`, `LOCAL_SIGN_IN_PATH`, `HEALTH_PATH`,
  `RUNNERS_PATH`/`MY_RUNNER`), and it reads the API's own answers' schemas (`errorAnswerSchema`,
  `runnerOnAnotherMachineAnswerSchema`, the body `LocalSignInBody`) — never a copy. tsc compiles
  their closure beside the desktop's files ([build-and-tooling](build-and-tooling.md#tillerly-desktops-package-d200)).
- **The control plane**: `--url`, else this machine's API for an application installed
  ([below](#this-machines-api)), else the release's `bundle/desktop/release.json`
  (`scripts/write-release.mjs` writes it at bundle time from `TILLERLY_RELEASE_URL`, a variable of the
  release's repository, empty today; a build with none writes none) — which an application installed
  therefore never reads —, else an `app.json` an earlier version wrote, read and never written again
  (`AppSettingsService`). A later start's `--url` is used from then on,
  unsaved; naming another control plane forgets the sign-in, so that one control plane's token never
  goes to another. Pair names none: it is never typed.
- **The bridge**: [`dashboard-preload.ts`](../apps/desktop/src/app/dashboard-preload.ts)
  exposes `window.tillerlyDesktop`: the machine (`onMachine`, `actOnMachine`, `changeMachine`,
  `muteNotification`, `forgetConfirmation`, [below](#settings--this-machine-d206)), the update and this
  machine's API's start, each on its channel (`DESKTOP_CHANNELS`) answered to the dashboard's window alone,
  from its main frame (`ElectronDesktop.handle` names the window each channel is for, `WINDOWS`). The
  dashboard reads it in [`lib/desktop`](../apps/web/src/lib/desktop/desktop.ts) alone: `clientOf()` says
  whether it runs in the application.
- **The dashboard's window**: sandboxed, context isolation, no Node, no webview, its preload the
  bridge; it navigates within `tillerly-app://dashboard/` only — a navigation or a redirect elsewhere
  is prevented and an `http(s)` one handed to `openExternal`, as a new window asked by the page
  (`window.open`, a link of target `_blank`); its session grants the clipboard's write
  (`clipboard-sanitized-write`, `DASHBOARD_PERMISSIONS`) to it alone and no other permission. 1280 × 800,
  800 × 600 at least (`DASHBOARD_WINDOW_SIZE`). At a person's start it opens (on the page of the link it
  was opened with); at login, only when the machine must be paired, on Settings › This machine; the Dock's
  icon (`activate`) and a later start bring it forward. The tray's **Open Tillerly** opens it, and so does a notification's click, on its link's path (`DashboardLinksUtils.pathOf`). Open Tillerly and the Dock's icon take a window showing a page a link from outside opened — join, password, which offer no way into the dashboard — to its root (`DashboardLinksUtils.openedFrom` over `Desktop.shownPath`); any other page stays as it is. The join and password pages themselves, in the application, have **Back to Tillerly** to the root ([`BackToTillerly`](../apps/web/src/lib/desktop/BackToTillerly.tsx), [teams](teams.md)): the window has no address bar.
- **The pairing approved by itself**: [`AppApprovalService`](../apps/desktop/src/app/approval/app-approval.service.ts)
  approves the code this machine's Runner shows on its control socket once the person is signed in —
  `PUT /api/runners/mine { code }` through the forwarder, with the bearer —, each code once, again once
  the person signed in again; its phases a state machine (`APPROVAL_TRANSITIONS`: waiting, approving,
  approved, asking, declined, refused). A `409 RUNNER_ON_ANOTHER_MACHINE` read by `anotherMachineSchema`
  asks in a native dialog (`AppWordsUtils.anotherMachineQuestion`, "Move your sessions here?", "The 2
  sessions running on acme-imac stop. acme-imac was last seen …", **Move them here** / **Keep them
  there**, Enter keeping them): yes sends `replace: true`; no leaves this machine with no Runner. A
  machine **never paired** — not paired, and no pairing forgotten in its data folder
  (`<dataDir>/runner/forgotten.json`, kept when a revocation or Pair again… removes the credentials) —
  starts its pairing by itself
  once signed in, once per start (`AppAutoPairingService`, `AppView.pairsItself`); never after a
  revocation (Pair again…) nor after a No (Try again) — but with this machine's own API it pairs whatever
  was forgotten, and asks nothing ([below](#the-machine-gets-itself-ready-d205)). No browser opens: the
  app has no `approveUrl` and no **Open the link again** (a Runner in a terminal prints its link). This
  machine's pairing says where it is (`SignInView.notice`, `MachineNotices` on the page): "Sign in to
  Tillerly to pair this machine.", "Pairing this machine…", "Your sessions stay on <machine>." or "This
  machine could not be paired: <the control plane's reason>." with **Try again** beside the state
  (`AppPairingService.tryAgain`: the code shown approved again, else a new pairing).
- **A link from outside**: `tillerly://join#…` and `tillerly://password#…` alone open their page in
  the dashboard's window, the fragment kept, never a query (`OUTSIDE_PAGES`, `DashboardLinksUtils`): from
  macOS's `open-url` (kept by `main.ts` before Electron is ready), a later start's argument (Linux's
  desktop entry, told through the single-instance lock as `link`), or the start's own. A link of another
  page — `tillerly://settings/runner?code=…` — opens nothing, so that no link can set up a pairing. The
  hosted dashboard hands `https://<public origin>/join#…` and `/password#…` to it ([teams](teams.md)):
  `handsOff` of the dashboard's `lib/desktop`, in its hosted build only (`VITE_TILLERLY_HOSTED`).
  Registering the scheme with the system is the installer's ([below](#the-installer-d181)): macOS takes
  a scheme only from an application's `Info.plist`, which npm's Electron and the launcher written by the
  app cannot carry.
- **Development**: `npm run app:dev -w @tillerly/desktop` bundles the application without the dashboard and
  starts it against `npm run dev`'s API with `TILLERLY_DASHBOARD_SERVER=http://localhost:5173`:
  `ViteDashboardSource` asks Vite for every path but `/api`, the policy letting React refresh's inline
  preamble and the HMR's WebSocket through, which the dashboard's Vite names
  (`server.hmr.host`: "[vite] connected" in the window).

## This machine's API

Tillerly Desktop starts **on this machine** (D184, D185) — its own API, the service it writes
([below](#the-applications-api-service-d184)) —, signs the person in with no password, pairs
its Runner by itself ([above](#tillerly-desktops-shell-d180)) and shows the API's start in the
dashboard's window.

- **Which control plane** ([`AppSettingsService`](../apps/desktop/src/app/app-settings.service.ts),
  a table, the first source that holds): `--url` (development, the tests); **this
  machine** — the application installed always, and, not installed, when an API's service kept its URL in
  the data folder (`<dataDir>/api/endpoint.json`: the end-to-end tests' local stack) —; the release's
  `release.json` ("your organization", the phase 2's, hidden: an installed application does not read
  it); an `app.json` of an earlier version. On this machine no control plane is known until the API answers
  (`reached`); a later start's `--url` takes over for good (`use`).
- **The API's start**, a state machine ([`LocalApiService`](../apps/desktop/src/app/local-api/local-api.service.ts),
  `LOCAL_API_MOVES`; every decision a table of [`LocalApiRulesUtils`](../apps/desktop/src/app/local-api/utils/local-api-rules.utils.ts)):
  it reads the API's service (`ServiceCommands.apiReport()`) — every second while it starts, every 15 s once ready,
  5 s once failed — and asks the API's health on its URL; the URL is used only when it is
  `http://127.0.0.1:<port>` (`localApiUrlSchema`) and no failed start is named (nothing, not even the
  health, is sent then). Installed, a service not installed — or stopped: moved — is installed (the
  step `install`), and one that started the API on another version (`endpoint.json`'s `version`)
  restarted (`restart`), each once per start of the application, as the Runner's service is restarted after
  an update ([below](#update-d181)); not installed, it never installs nor restarts. A step the system refuses (launchd's
  `Bootstrap failed`), with an API that does not answer, is a failed start of the kind `api` saying the
  first line of what it said (`LocalApiRulesUtils.refusedOf`): Try again asks that step once more, where
  after a failed start of the service it starts the service. The refusal is over once the API is ready. A failure still named while the service **runs** is the one of the start before: the service removes it once its migration passed or it is ready, so the start is said starting, with nothing failed, until the service ends — failed then, with the new failure — or is ready; nothing is sent to the API meanwhile, and while Try again's command is on its way no read says the failure it was asked of. A start that waits
  for the system's keychain, locked (`waiting` in the status, the service's `start-waiting.json`,
  [below](#the-applications-api-service-d184)), is the phase `waiting_keychain`, read every 2 s
  until the service goes on; nothing is asked of the service, which goes on by itself once the keychain
  is unlocked.

```mermaid
stateDiagram-v2
    [*] --> reading
    reading --> installing: installed, the service not running
    reading --> starting
    reading --> ready: the API answers its health on 127.0.0.1
    reading --> failed: start-failure.json named, the service ended
    installing --> starting: install asked
    starting --> installing: installed, stopped (moved)
    starting --> starting: restart (another version), or not answering yet
    starting --> ready
    starting --> failed: start-failure.json named, the service ended, or an install or a restart refused
    starting --> waiting_keychain: the service waits for the keychain, locked
    waiting_keychain --> starting: the keychain unlocked, the service goes on
    waiting_keychain --> ready
    waiting_keychain --> failed
    ready --> starting: no longer answering
    ready --> failed
    failed --> starting: Try again (start: the copy put back, migrated again; or the step refused, asked again)
```

- **The local sign-in** ([`LocalSignInService`](../apps/desktop/src/app/local-api/local-sign-in.service.ts)):
  each time this machine's API is ready and the main process holds no token — at the start,
  after a `401` (a desktop sign-in lives 90 days at most), after a sign-out —, it reads the local secret
  ([`LocalSecretStore`](../apps/desktop/src/app/local-api/local-secret.port.ts):
  `KeyringLocalSecret`, `@napi-rs/keyring` on the item `app.tillerly.desktop` / `local-secret` the API
  made, D186; or `FileLocalSecret`, the end-to-end tests' keychain, chosen by
  [`LocalSecretChoiceUtils`](../apps/desktop/src/app/local-api/utils/local-secret-choice.utils.ts)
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
    participant C as ServiceCommands (ApiCommandsService, in the main process)
    participant K as Keychain (local-secret)
    participant A as This machine's API (127.0.0.1)
    M->>C: apiReport()
    C-->>M: installed, running, url, version, failure
    alt installed, not running
        M->>C: api(install), once
    else failure named, not running
        M-->>W: failed: kind, first line, the copy
        W->>M: tryAgain() → api(start), starting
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
  (a failed start only: the API's service started), `showCopy()` (a failed start's copy in the file manager — only a
  folder one segment under `<dataDir>/backups`, `PathContainmentUtils.childOf`: `start-failure.json` is
  the service's, read as untrusted). The start is the bridge's `DesktopStart`
  ([`src/bridge/`](../apps/desktop/src/bridge/bridge.validators.ts), `@tillerly/desktop/bridge/*`: `phase`,
  `failure` — `startFailureSchema`, the service's own —, `version`), which the dashboard imports.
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
- **The end-to-end tests' local stack**: [`apps/desktop/e2e/support/local-api-bench.mts`](../apps/desktop/e2e/support/local-api-bench.mts)
  runs the API service's real supervisor from the desktop's build (`dist/desktop/src`) on a home of the test's own (a real
  cluster, the API connecting as `tillerly_api`, and the API as the installer carries it — `npm run bundle:api`'s `bundle/api`, copied into the
  test's home outside the repository, its bundle, staged packages, Prisma CLI and migrations —, in
  production on the test keychain), and
  [`e2e/tests/local-edition.spec.ts`](../e2e/tests/local-edition.spec.ts) starts Tillerly Desktop on it
  ([Tests](#tests)).

## The state it shows

Its main process builds one **view** (`AppViewUtils`, a pure function, `AppView` in
[`runner-app.interface.ts`](../apps/desktop/src/app/runner-app.interface.ts)) from what it knows —
the Runner on its socket, its service as its report says it (`ServiceCommands.runnerReport()`), the app's command under way, the
newer version on the registry, the last failure, the control plane it pairs with — and the menu draws it,
its lines written once by `AppWordsUtils` (`AppView.lines`). The dashboard's page is told facts instead,
which it puts into its own words (`DesktopMachine`, [below](#settings--this-machine-d206)). The service is
read one read at a time (`ServiceReportService.refresh`, coalesced), so an older read never lands after a
newer one. Its
**phase**, the first that holds:

| Holds                                                                      | Phase                                                                                       |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| a pairing the app leads whose Runner is online                             | `starting` (the service is installed next, with nothing between)                            |
| a command of the app under way                                             | its own: `starting`, `stopping`, `restarting`, `updating`, `saving`, `pairing`, `unpairing` |
| a Runner on the socket                                                     | what it tells: `online`, `connecting`, `offline`, `not_paired`, `revoked`                   |
| a service with no pairing                                                  | `not_paired`                                                                                |
| a service not installed, or stopped until start (D157)                     | `stopped`                                                                                   |
| else (enabled, its Runner not on the socket yet; the service not read yet) | `connecting`                                                                                |

By phase (tables of [`runner-app.constants.ts`](../apps/desktop/src/app/runner-app.constants.ts)): the
phases of a machine to pair first (`WAITS_FOR_PAIRING`: `not_paired`, `revoked`, `pairing`), the tray's mark
(`ICON_OF`: the helm, D140, filled online, hollow connecting, struck stopped, an exclamation for a
problem), and what is offered (`OFFERED`: Stop and Restart while it runs or tries, Start once stopped
— which installs the service when a paired Runner has none —, nothing while a command runs); beside
them Tillerly Desktop's update — **Download**, **Try again** or **Restart to update**, by its phase
(`UPDATE_OFFERED`, [below](#update-d181)) — when no command runs (`UPDATABLE`).

## The machine gets itself ready (D205)

With this machine's own API (`AppSettingsService.thisMachine()`, [above](#this-machines-api)) the Runner is
a part of Tillerly, not a thing to run: nobody pairs, starts, stops, restarts or revokes it, and one that
stays silent is a failure, never a choice. With another control plane — `--url`, a release's — none of
this holds: the person runs the Runner, as above.

**The readiness**, a state machine ([`AppReadinessService`](../apps/desktop/src/app/readiness/app-readiness.service.ts),
`READINESS_MOVES`): the Runner not online for `REPAIR_AFTER_MS` (a minute: longer than launchd, systemd or a
pairing take) is repaired, once per failure; not online for as long again, the failure is said until it
answers or **Try again**.

```mermaid
stateDiagram-v2
    [*] --> getting_ready
    getting_ready --> ready: the Runner online on its socket
    getting_ready --> repairing: silent for a minute
    repairing --> ready: online
    repairing --> failed: silent for another minute
    ready --> getting_ready: no longer online
    failed --> ready: online
    failed --> repairing: Try again
```

What is **not counted** (`ReadinessRulesUtils.standingOf`, the first row that holds), since it is not the
Runner's failure or a repair would do harm: the API not ready (the start gate says it), nobody signed in, a
Runner that runs sessions — which a repair would end —, a command that stops it a moment (`BUSY_HOLDS`:
saving the variables). The minute starts again once it ends. A pairing or a start under way **is** counted:
one that never ends is a failure too.

**The repair** ([`AppRepairService`](../apps/desktop/src/app/readiness/app-repair.service.ts),
`ReadinessRulesUtils.repairOf`), after its service and pairing are read again:

| Holds | What it does |
| --- | --- |
| not paired | pairs it (`AppPairingService.tryAgain`) |
| paired with an API that is not this machine's — its folder removed, another port | its pairing forgotten, then made anew (`anew`) |
| its service not installed | `install` |
| else | `env` with no variable changed, then `start`: `install` would leave the person's variables out, and `start` also wakes a service an earlier version stopped |

**What it shows**: the phases of a Runner to run are said as one, *Getting ready…* (`PHASE_HERE`) — while
it is repaired, *Tillerly is getting this machine ready again…*, the phase `repairing` (`PHASE_REPAIRING`,
on the tray's first line and the page's head alike) —, and a
failure as *Tillerly can't run sessions* with why (`AppViewUtils.whys`: the pairing refused, a command that
failed, a Runner that ends as it starts, one that does not answer), **Try again** and **Show the logs**. The
menu and the page offer no Start, Stop nor Restart (`RUNNER_ACTIONS`), no Pair, code nor Pair again…, and
say nothing of a pairing. Its approval replaces whatever pairing this machine had at once
(`AppApprovalService`, `replace: true`): no other machine reaches this API, so there is nothing to ask.
Paired again, what the machine had confirmed is asked again ([below](#machine-confirmations-d160)): Confirmed
commands and Confirm on this machine say so (`MachineView.asksAgain`).

## The menu

`TrayMenuUtils.itemsOf(view, start)`: the state's line — why, once the machine failed —, where it is paired
with its version, its sessions by the keys of their tickets; **Confirm on this machine (n)** while jobs wait
for the machine's confirmation, which opens their window again (D220, [below](#machine-confirmations-d160));
the person's sessions paused, resumed or
stopped (D204, below); the offered actions — none of the Runner's with this machine's own API (D205) —;
Pair this machine… when it must be paired, which opens its page; a line when the last command failed, and
one when the logs did not open (*The logs did not open: <what the system said>*); Open
Tillerly; Quit (the agents keep working). Everything else of the machine is its page's (D206).
`ElectronDesktop` makes it Electron's menu; a click is an `AppAction`.

**Pause, Resume and Stop now…** (D204, [runs](runs.md#pause-resume-and-stop-now-d204)): the pause is the
API's, so [`AppPauseService`](../apps/desktop/src/app/pause/app-pause.service.ts) reads it
(`GET /api/runners/mine`) and writes it (`PUT /api/me/pause`) through the forwarder, with the desktop
sign-in: once the person is signed in, each time the Runner comes or goes, and as soon
as an answer to the pause passes — the tray's own or the dashboard's window's, `ControlPlaneForwarder.answered`,
which tells a route and a status, never a body nor a token. Never on a timer: each request counts as the
sign-in used, and one a minute would keep a sign-in nobody uses from ending after its 30 days. Nobody signed in, it is not known and nothing
is offered; a read not answered keeps what was known. Paused and online, the first line says *Paused · 2
sessions finishing* and the mark is the stopped one; the Runner out of reach, the line says that, Resume
still offered. Stop now is asked first while sessions run. A choice the API did not take is a failure, as
a command's.

## What is asked first

Stop, Restart and Update are asked first **while sessions run** — they fail, as Ctrl+C fails them: "2
sessions (ACME-143, ACME-150) will fail. Queued ones wait." —, Pair again… always, and a change of the
machine by what it opens (`CHANGE_ASKED`, [below](#settings--this-machine-d206)) (`ConfirmationUtils`,
`ConfirmationsService`), in the system's dialog, from the menu and the page alike. Enter cancels: the
dialog's default is the answer that stops nothing.

## Settings › This machine (D206)

The machine's page in the dashboard's window ([runner](runner.md#the-page)): its state and what may be
asked of it, the variables of its sessions, what it confirmed, its notifications, its sandbox and its logs;
Settings › Harness asks the CLI's path the same way ([harness](harness.md)). In a browser the page has
none of it, and says where it is. **The API takes no part**: a control plane never learns nor sets what a
machine's agents may reach on it.

```mermaid
sequenceDiagram
    autonumber
    actor P as Person
    participant W as The page (features/machine)
    participant M as Main process (AppIpcService)
    participant C as AppMachineChangesService
    participant Q as Electron's dialog
    participant R as The Runner's config command
    participant S as ServiceCommands (the Runner's service)
    M-->>W: onMachine: DesktopMachine, now and at each change
    P->>W: a folder, a path, a variable
    W->>M: changeMachine(change)
    M->>M: machineChangeSchema: the page is untrusted
    M->>C: change
    alt another change under way — its question included — or another command of the machine running
        C-->>W: false, refused before anything is asked: "Another change of this machine is under way…"
    end
    opt the folder of a refused link (allow_link_folder)
        C->>C: where the link leads now, on this machine (LinkFolderUtils): nowhere, nothing is asked
    end
    C->>C: its plan: the path made whole, the steps (MachineChangeUtils)
    alt CHANGE_ASKED: it opens the sandbox wider, names the CLI or gives a variable
        C->>Q: what changes, whole; a variable by its name alone
        Q-->>C: confirmed, or not: nothing done, answered false
    end
    C->>R: config … --json, the one writer of the settings (D176)
    R-->>C: the settings after it, one line of JSON
    opt a variable
        C->>S: env: the service written again, the Runner restarted
    end
    C-->>W: whether it was done
    M-->>W: onMachine: what changed
```

- **What the page is told**: `desktopMachineSchema` of the bridge
  ([`bridge.validators.ts`](../apps/desktop/src/bridge/bridge.validators.ts)), facts and no sentence —
  the phase, why it failed, its name, the application's version, the sessions it runs, the actions it may
  ask now — what the phase offers, what the pairing offers with another's control plane
  (`DesktopMachineUtils.pairings`, by `here`), and the page's own, a table by action
  (`DesktopMachineUtils.ownActions`: the logs once they are a file, a Machine confirmation's window while a
  job waits) —, its settings; the variables **by name**, a value never leaving the main process; nothing of a
  pairing with this machine's own API (`here`) —, built by `DesktopMachineUtils` from the view and the
  settings, told again only when it says something new (`AppMachineService`).
- **One change at a time, from its question to its last step** (D217): `AppMachineChangesService` marks a
  change under way before it asks anything (`underWay`), and refuses another — a second press of Add, or
  a change while another command of the machine runs (`RunnerCommandsService.busy`) — before its dialog,
  answered false with words of its own (`changeUnderWay`), never asked then refused as "Nothing was
  changed." while the first one saves.
- **The settings are asked, never read from their file** (`AppMachineSettingsService`): `config show
  --json` at the start, then each change's own answer. A command that answers none keeps what was known;
  until the first, the page shows no sandbox.
- **What is confirmed** (`CHANGE_ASKED`), in a dialog of the main process, which the page cannot press:
  always for a folder the sessions may write, one no longer kept from them, one their links may lead to,
  the CLI's path set or unset, and a variable added or given another value; a variable removed only while
  sessions run, since what runs them starts again. What closes something — a folder no longer writable, one
  kept from them — is asked of nobody. The dialog names the folder whole, `~` and `..` resolved first
  (`MachineChangeUtils.wholePathOf`), and a path with a character it would not show is refused
  (`UNSEEN_CHARACTERS`).
- **Add a variable gives the focus back to what opened it** (D230): its dialog is opened by its state, from **Add variable** or a row's **Change**, and has no trigger of its own; the button pressed is kept (`MachineVariables`' `opener`), and the dialog's close focuses it (`focusBackTo`).
- **A folder the page does not take says why, under its field** (D227): `~`, `~/` and `/` "Add a folder
  inside your home, never your home itself." (`notWholeHomePathSchema` of the bridge), a path neither
  absolute nor under the home "Write the whole path…" (`machinePathSchema`), each its own rule of
  `folderRefusalOf` (`features/machine/folders.ts`), never an Add greyed alone. The home written another way
  (`~/.`, `~/x/..`) is a path: its dialog names the home whole, and the Runner refuses it in its own words
  (`CACHE_FOLDER_HOLDS_HOME`, [runner](runner.md)), which the page shows as the change's failure.
- **A refused link is allowed by its folder, read here** (`LinkFolderUtils`,
  [`link-folder.utils.ts`](../apps/desktop/src/app/machine/utils/link-folder.utils.ts)): a session's page
  has the link alone ([runs](runs.md#the-folders-a-session-was-refused-d206)). An agent may have pointed it
  elsewhere since, so it is followed when its person asks, the dialog names the folder it leads to then, and
  that folder is the one written — never the link. Gone, leading to no folder, or to one whose name the
  dialog would not show whole, nothing is asked and the page says why.
- **A variable is two writes** (`MachineChangeUtils.planOf`): its name in the machine's settings, or a
  session would not be given it, then its value in the Runner's service (`env`,
  [below](#the-services-it-writes-d78-d157)), which restarts the Runner — a service stopped until start is
  written only. Removed, the other way round. The first step refused ends them, what it said shown as a
  command's failure.
- **A name the page may not set**: the ones the service records itself (PATH, LANG, NODE_EXTRA_CA_CERTS,
  the data folder) and those that change how Node, npm, Electron, the loader, a shell, Python, Perl, Ruby
  or the JVM start what the Runner runs (`NODE_OPTIONS`, `LD_*`, `DYLD_*`, `BASH_ENV`, `ZDOTDIR`,
  `PYTHONSTARTUP`, `JAVA_TOOL_OPTIONS`…, `UNSETTABLE_VARIABLES`, D225) — a proxy and the certificates a
  company's network needs stay the person's to set —: `settableNameSchema`, the bridge's, refuses
  them in the main process, and the page says so as the name is typed, by why — each reason its own schema
  of the bridge (`unrecordedNameSchema`, `startNeutralNameSchema`) and its own row of `NAME_RULES`
  (`features/machine/variables.ts`): "Tillerly sets this one itself" for the first, "It changes how each
  command of your sessions starts" for the second.
- **The pairing**, with another's control plane (D180): **Pair this machine** starts the Runner in a
  terminal's mode (`--url … --no-browser`), its child; the socket says the code, which the page shows, and
  the application approves it by itself once the person is signed in
  ([above](#tillerly-desktops-shell-d180)); once approved the Runner is online, the app stops it as Ctrl+C
  would and installs the service (the service starts only a Runner paired). Refused or unreachable, the
  Runner ends first: what it said, and the command to try it in a terminal (`tillerly-runner --url …`).
  Cancel the pairing stops it. A command of the services that fails shows what it said only. **Pair
  again…** stops the service and removes the credentials, as a revocation removes them — through
  `RunnerCredentialsUtils`, which owns that file; a service that does not stop keeps its pairing, with what
  it said, and a Runner with no service is asked nothing.
- **The notifications**: a checkbox per kind, applied at once ([below](#notifications-d158)); the row says
  "What your machines tell you. The same on each of them." in an organization, "What this machine tells
  you." in the person's own tenant (`NOTIFICATIONS_HINT`, by `useTenantKind`).
- **The logs** (`AppLogsService`, `MachineLogsUtils`): **Show the logs**, from the tray or the page, has the
  system open the service's log file (`Desktop.openPath`, Electron's `shell.openPath`), whose answer is
  read: a text not empty is what the system said when it did not open it, kept (`logsNotOpened`) and said
  by the tray's line and under the page's button until they open. Where the logs are no file — systemd's
  journal, `journalctl --user -u <unit>`, a path not absolute — nothing is opened: the bridge tells the page
  the command (`logs.command`), shown in place of the button, `show_logs` is not offered to it, and the
  tray's Show the logs opens the page.
- **A job waiting for the machine's confirmation**: the bridge tells how many (`confirmationsWaiting`) and
  offers `open_confirmation`; the page says *A session waits for you to confirm what it runs on this
  machine.* with **Confirm on this machine**, which opens the window again ([below](#machine-confirmations-d160)).

## Machine confirmations (D160)

A Machine confirmation is asked in a window of its own, the application's, never in the dashboard's: the
Runner asks, before a job's harness starts, for the lines of its member's Policy its machine has not
confirmed, while this app watches its control socket
([policies](policies.md#the-machine-confirmations-d160)); the app answers on the same socket, and never
writes what the machine confirmed itself.

- **It opens by itself, in front.** The control socket's state carries `asking`, the jobs waiting
  ([runner](runner.md#the-control-socket-d157)); `AppConfirmationsService`
  ([`app-confirmations.service.ts`](../apps/desktop/src/app/app-confirmations.service.ts)) opens
  the window (`Desktop.openConfirmation`, which shows it and takes the focus) each time the first job
  waiting changes — once per job, and again for the next — and closes it once the Runner lists none:
  answered, stopped, or past its timeout. It shows `ConfirmationView`, that first job and whether what was
  confirmed is asked again (D205), and nothing else.
- **Closed by its person, it opens again only when asked** (D220). The window's own close button leaves
  the job waiting, within its harness's timeout; the Runner telling the same first job again opens nothing.
  While jobs wait, the tray says **Confirm on this machine (n)** and Settings › This machine a notice with
  the same button (the bridge's `confirmationsWaiting` and `open_confirmation`); either asks
  `AppConfirmationsService.reopen`, which opens the window again, in front, on the first job — nothing
  when none waits, and nothing when the window is open and in front already
  (`ElectronDesktop.openConfirmation`): a page asking again and again takes the focus no more.
- **The window**: an Electron `BrowserWindow` hardened — context isolation, a sandbox, no Node, no
  navigation, no other window, a Content Security Policy of its own files only —, its preload
  ([`preload.ts`](../apps/desktop/src/app/preload.ts)) exposing `window.runnerApp`: the job, followed, and
  its answer. React 19 in [`apps/desktop/window/`](../apps/desktop/window/src/main.tsx), built by Vite into
  `bundle/window`; it wears the interface's package as the dashboard does (D178, D200,
  [design-system](design-system.md#the-interfaces-package-d178)) — its primitives, `cn` and its theme,
  `@tillerly/ui/global.css`, read from the package's sources by the alias `@tillerly/ui` of its
  `vite.config.mts` and `tsconfig.json` —, its `.dark` set by the package's `Themed` (`next-themes`) from
  the system's theme (`prefers-color-scheme`); its words the app's one i18next bundle
  ([`i18n/en/app.ts`](../apps/desktop/src/app/i18n/en/app.ts)), which the menu and the dialogs read too.
- **Confirm on this machine** ([`window/src/confirmations/ConfirmScreen.tsx`](../apps/desktop/window/src/confirmations/ConfirmScreen.tsx),
  `LineText.tsx`, `lines.ts`): the keys of the job's tickets, "ACME-143 · waiting to start" ("Waiting
  to start" with none); why it asks, by the job's `reason` (`CONFIRMATION_INTRO`): its Policy's lines, "Your
  Policy lets these out of the sandbox. This machine has not confirmed them yet." — also of a job a Runner of
  an earlier version tells with no reason —, or a command its member allowed in a Permission request during
  the session (D154), "You allowed this in a Permission request of the session. This machine has not
  confirmed it yet."; each line whole, a **Command** or **Secret** badge — a secret as "$GCP_TOKEN ← <command>" —;
  the warning, "Outside the sandbox a command reaches every file and every host of your machine.";
  **Refuse** and **Confirm**, every line of the job at once — off for 800 ms once a job is shown, each
  time the window comes in front again (brought forward by the main process, which tells it so on
  `APP_CHANNELS.shown`, focused, or shown after it was hidden) and once one is clicked
  ([`use-armed.ts`](../apps/desktop/window/src/confirmations/use-armed.ts), `ARMED_AFTER_MS`), so that a
  double click meant for one job never answers the one queued behind it (a compromised control plane
  could queue one there), and one meant for the dashboard never answers a window brought forward under
  it (a page may ask `open_confirmation` at the moment it chooses). The dashboard's `actOnMachine` is
  done only while the machine offers the action (`AppIpcService.actOffered`): one it does not offer is
  answered nothing.
- **Confirmed commands**, a row of Settings › This machine
  ([`MachineConfirmed.tsx`](../apps/web/src/features/machine/components/MachineConfirmed.tsx)): "What this
  machine lets out of the sandbox.", each line whole with the day it was confirmed and **Remove** (named
  "Remove <command>"), removed at once — asked again at the next session that needs it —; none: "No command
  confirmed: each is asked at the first session that needs it." The lines are the state's `confirmed`.
- **The answer and a removal** go through the main process: the window's `answerConfirmation({ id,
  confirmed })` on `runner-app:confirmation`, the page's `forgetConfirmation(id)` on
  `tillerly-desktop:forget-confirmation` ([`ipc.constants.ts`](../apps/desktop/src/app/ipc.constants.ts)),
  read by the Runner's `confirmationAnswerSchema` and `confirmedLineSchema`'s id in `AppIpcService`;
  `AppConfirmationsService.answer` and `forget` write them on the socket — `RunnerSocket.answer` and
  `forget`, one request each on `HttpRunnerSocket`, true when the Runner answered `204` (`WRITE_TAKEN`)
  — and a write not taken (the session ended meanwhile, the line removed already, the Runner stopped) is
  refused `RUNNER_WRITE_REFUSED` ([`runner-app.errors.ts`](../apps/desktop/src/app/runner-app.errors.ts)),
  logged. The answer's channel says whether the Runner took it: not taken, the job still waiting, the
  window offers its answers again, "Your answer was not taken. Try again." beside them
  (`useArmed`'s `answered` and `notTaken`); a removal's failure is logged only.
- **Its words**: `window.confirm.*` of the app's bundle
  ([`i18n/en/app.ts`](../apps/desktop/src/app/i18n/en/app.ts)), `machine:confirmed.*` of the dashboard's;
  the term is CONTEXT.md's **Machine confirmation**.
- **What it names, and what it does not add**: the window names the job by **the keys of its tickets,
  not its agent** — a job carries no actor, and adding one would change the protocol and the API —;
  and there is **no system notification beside the window**: it opens by itself and takes the focus,
  and once closed the tray and the page offer it again (D220).

```mermaid
sequenceDiagram
    participant R as Runner (control.sock)
    participant S as HttpRunnerSocket
    participant C as AppConfirmationsService
    participant D as Desktop (Electron)
    participant W as Window (ConfirmScreen)
    participant P as The dashboard's page
    participant M as Member
    R-->>S: event: status (asking: a job)
    S->>C: the first job waiting changed
    C->>D: openConfirmation("Confirm on this machine"), in front
    D->>W: the job asking
    M->>W: Confirm (or Refuse)
    W->>C: answerConfirmation {id, confirmed} (runner-app:confirmation)
    C->>S: answer
    S->>R: POST /confirmations
    R-->>S: 204 (else RUNNER_WRITE_REFUSED, logged)
    C-->>W: taken, or not: not taken, the answers offered again
    R-->>S: event: status (asking: [], confirmed: the lines)
    C->>D: closeConfirmation
    opt the person closed the window, the job still asking (D220)
        S-->>P: Settings › This machine: a session waits, Confirm on this machine
        M->>P: Confirm on this machine (or the tray's item)
        P->>C: actOnMachine(open_confirmation) → reopen
        C->>D: openConfirmation, in front, on the first job
    end
    S-->>P: Settings › This machine, Confirmed commands
    M->>P: Remove
    P->>C: forgetConfirmation(id) (tillerly-desktop:forget-confirmation)
    C->>S: forget
    S->>R: DELETE /confirmations/:id
```

## Notifications (D158)

What waits for the member, told by their machine — with the Runner stopped too, since the application
stays on. The API decides what and to whom (D137), leaves out the kinds the member muted — the mutes are
the API's (D161) —, and sends a **Notification** of its contract; the application writes its words (D100) and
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
    participant A as Tillerly Desktop (HttpNotificationsStream)
    participant D as Desktop (Electron's Notification)
    participant N as NotificationsService
    A->>N: GET /api/runner/notifications (the Runner's token)
    N->>N: the member's mutes, open human actions, pending Permission requests
    alt something waits
      N-->>A: event: notification, waiting {count} — to this stream alone
    end
    A->>A: opened: GET /api/runner/notification-mutes, the page's Notifications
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

**The contract** (the API's [`notifications.validators.ts`](../apps/api/src/notifications/notifications.validators.ts),
`notifications.constants.ts` and `notifications.types.ts`, which the application imports as
`@tillerly/contracts/notifications/*`, D200):
`notificationKindSchema` — `human_action`, `build_failed`, `pull_request_opened`, `session_failed`,
`permission_request` (D154, D161) and `waiting` (D161), a closed set a kind is added to and never renamed —; `notificationSchema`, `{ kind, ticketKey | null,
title | null, link, count | null }`, the title at most `NOTIFICATION_TITLE_MAX` (200), the link an http or https URL — the API writes it in its tenant's pages, `/t/<tenantId>/…` (`NotificationMapper.toldIn`: a work notification carries its page's path until it is told in a tenant), so that a personal tenant's ticket opens there —,
the count `waiting`'s alone (at least 1; absent from an API before D161, read as null);
`mutableNotificationKindSchema`, every kind but `permission_request` and `waiting`, and
`notificationMutesSchema`, `{ muted }` — those kinds, each once (a kind twice kept once); its event
`notification` (`NOTIFICATION_EVENT`); the routes are the Runner's protocol's,
`RUNNER_ROUTES.notifications` and `RUNNER_ROUTES.notificationMutes`, and `GET`/`PUT
/api/runner/notification-mutes` are among the answers held across versions (`answers.constants.ts`,
[testing](testing.md)). By addition (D137): no version of the channel raised — an application of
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

| Fact                                                                                                                                                                                                                        | Kind                        | To                                                                                                             | Title                                                                                                                                             | Link                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `HumanActionOpened` (the outbox), the item still open when read (`HumanActionsService.viewOf`) — a resolver's session that stopped or failed among them (D159)                                                              | `human_action`              | the item's member                                                                                              | the stop's first question, else the first line of its message, cut to 200 with `CUT_MARKER` (`NotificationTitleUtils`); null when it says nothing | `<dashboardUrl>/work/<id>`    |
| `BuildChanged` to `failed` (`BUILD_STATES_TOLD`)                                                                                                                                                                            | `build_failed`              | the ticket's owner, the ticket found by the event's subject key and project (`TicketQueriesService.findByKey`) | null                                                                                                                                              | `<dashboardUrl>/work`         |
| `TicketStatusChanged` to `pr_open` (`TICKET_STATUSES_TOLD`)                                                                                                                                                                 | `pull_request_opened`       | the ticket's owner, found the same way                                                                         | null                                                                                                                                              | `<dashboardUrl>/work`         |
| The dispatch's run end, failed (`RunEventsService.onFinished`: it names the member, the outbox's `RunFinished` does not), of a triage, a planner or a publisher (`FAILED_SESSIONS_TOLD`)                                    | `session_failed`            | the session's owner                                                                                            | null                                                                                                                                              | `<dashboardUrl>/runs/<runId>` |
| `PermissionRequestAsked` (the outbox), the request still pending and its run running (D154)                                                                                                                                 | `permission_request`        | the run's member                                                                                               | what it asks, cut as above                                                                                                                        | `<dashboardUrl>/runs/<runId>` |
| A stream of the member's that opens, when something waits (D161): their open human actions — unless they muted `human_action` — and their Permission requests pending on a running run (`NotificationMutesUtils.waitingOf`) | `waiting`, with its `count` | that stream alone, never the member's other machines'                                                          | null                                                                                                                                              | `<dashboardUrl>/work`         |

A resolver's failed session is not told as `session_failed`: it is a human action of its member
(D159), told as one. A `permission_request`'s `ticketKey` is the ticket its session is on
(`SessionTicketUtils`, the ticket a failed session's item names too, [policies](policies.md#the-permission-requests-d154)),
never the first of the run's sorted tickets. An item done or gone, or a ticket not found, before the listener reads
it tells nothing. **Every one goes through `NotificationsService.tell`**, which reads the member's
mutes (`SettingsService.mutesOf`) and sends nothing of a kind among them; a Permission request is
never among them (the column's `CHECK`), nor the summary. A summary that cannot be read is logged and
left out, the stream kept.

**Live only** ([`ToldEventsUtils`](../apps/api/src/notifications/utils/told-events.utils.ts)): an
event of the outbox older than `NOTIFICATION_FRESH_MS` (10 minutes) is not told, and one delivered
again — another listener of its name failed, the API started again — is told once per process: the
ids of the last 1,000 told (`NOTIFIED_EVENTS_KEPT`) are remembered. The module writes no table:
`NotificationsModule` imports `PermissionRequestsModule`, `RunnersModule`, `RunsModule` and
`WorkModule`, and reads the global `SettingsService`.

**The app** ([`notifications/`](../apps/desktop/src/app/notifications/notifications-stream.port.ts),
[`app-notifications.service.ts`](../apps/desktop/src/app/app-notifications.service.ts)):
`HttpNotificationsStream`, behind the port `NotificationsStream`, opens the stream with the token of
`<dataDir>/runner/credentials.json` (`RunnerCredentialsUtils`), read again at each opening — a machine
paired again listens with its new one —, parses it with its own copy of the Runner's `SseParserUtils` (`src/control-plane/`) and each event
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
(the contract's `notificationSchema`, `null` from an older API; `NotificationMapper.toldIn`), and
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
the whole list a box makes (`NotificationMutesUtils.changed`) from the page's call
`muteNotification(change)` on the channel `tillerly-desktop:mute-notification`, read by `notificationMuteSchema` (a mutable kind) in the main
process; a box changed before a read is refused (`NOTIFICATION_MUTES_NOT_READ`). Its requests run one at a
time, each failing after 30 s with no answer (`MUTES_TIMEOUT_MS`), in the order asked: the list is replaced whole, so two boxes changed at once would each be written
over the list before either. The view carries them
as `AppView.mutes`, `{ muted | null, problem | null }`: not read, `muted` is null and `problem` says why
— `not_paired` (no credentials), `unreachable` (the control plane did not answer) —; a change not taken
keeps the mutes as they were, with `not_saved`. **Notifications on Settings › This machine**
([`MachineNotifications`](../apps/web/src/features/machine/components/MachineNotifications.tsx),
`NOTIFICATION_KINDS` and `isShown` of [`notifications.ts`](../apps/web/src/features/machine/notifications.ts)):
Permission requests first, checked and locked, "A session waits for your answer"; the four kinds a
member mutes, each with what it tells beside it (`notifications.covers`: Session failed is "A session of
the planner, the triage or the publisher ended in error. Off until you turn it on.", a resolver's being a
human action), off until the mutes are read; the problem's line above them. `app.json` keeps the control
plane only: the mutes an app of 0.5.0 kept there are not read, and dropped at its next write — a
member who had muted a kind on a machine finds the API's default until they mute it again.

## The services it writes (D78, D157)

A member's sessions wait while their Runner is off, and a terminal left open is no way to keep it on:
Tillerly Desktop makes it **a service of the user**, started at login with no terminal — a launchd
agent on macOS, a unit of `systemd --user` on Linux; Windows has none —, once the machine is paired,
and writes it again when the application has moved or a variable changed. It writes and drives the
services **in its main process** (D200): [`ServiceCommandsService`](../apps/desktop/src/service/service-commands.service.ts)
(`ServiceModule`) answers `install`, `start`, `stop`, `restart` and `env` (`ServiceCommand`), each
the lines it says, and `report()`, the service read whole; the application calls it through the
port `ServiceCommands` (`InProcessServiceCommands`), and keeps the last lines a command said, or its
refusal's message, for the window. No command of the Runner's is between them, and none is left in a
terminal: there is no `status`, no `uninstall`, no `--env` at install.

- **What it starts**: the application's own binary run as Node (`ELECTRON_RUN_AS_NODE=1`, recorded
  beside the other variables and never changed by `env`) on the Runner's bundle,
  `[binary, <bundles>/runner/main.js, --service]` — installed or started from the repository alike
  (`RunnerHost.bundleDir`, `SERVICE_SCRIPTS`); from an AppImage (`APPIMAGE` set), the AppImage itself
  with `--runner-service --ozone-platform=headless`, whose main process runs the Runner as Node as its
  child — a path inside the AppImage moves at each of its starts
  ([`ServiceProgramUtils`](../apps/desktop/src/service/utils/service-program.utils.ts), read by install's
  and env's unit alike). A new version comes with Tillerly Desktop updated, which writes the service
  again when the application has moved ([below](#the-installer-d181)).
- **Only for a Runner paired**: with no credentials in its data directory install is refused
  `SERVICE_RUNNER_NOT_PAIRED` ("This machine is not paired: pair it first, then its service is
  installed"); what the Runner does under its service with none is [runner](runner.md#the-service-of-the-user-d78)'s.
- **Its environment**: what the application gives it — a few of its own variables (`CHILD_VARIABLES`),
  its data directory, `ELECTRON_RUN_AS_NODE=1` and the values a save sets —, of which the service
  records `PATH`, `NODE_EXTRA_CA_CERTS` and `LANG` when set (`SERVICE_ENVIRONMENT`), the data directory
  always (`TILLERLY_DATA_DIR`), Electron's variable and the variables the member chose; a value holding a
  line break or another control character but the tab, which its file cannot hold whole, is refused
  `SERVICE_VARIABLE_UNWRITABLE`, named by the variable, never its value; never the whole environment,
  whose secrets the file would hold in clear. The file is the user's only (`0600`, written beside and
  renamed, [`ServiceFileUtils`](../apps/desktop/src/service/utils/service-file.utils.ts)).
  [`ServiceInstallUtils`](../apps/desktop/src/service/utils/service-install.utils.ts) holds the refusals
  as a rule table and builds the unit. `launchctl`, `systemctl` and `plutil` are given only
  `SERVICE_MANAGER_ENVIRONMENT` of those variables (`PATH`, `HOME`, `USER`, `LOGNAME`, `LANG`, and the
  user's bus `systemctl --user` reaches its manager through, `XDG_RUNTIME_DIR` and
  `DBUS_SESSION_BUS_ADDRESS`). The machine and the process are `RUNNER_HOST` (the desktop's
  `config/runner-config.ts`); a command is given the host with the variables it sets (`hostWith`).
- **One per user**, behind the `ServiceManager` port ([`service-manager.port.ts`](../apps/desktop/src/service/service-manager.port.ts)),
  by platform (`ServiceManagers`, a `Registry`; another is refused `SERVICE_PLATFORM_UNSUPPORTED`), each
  a family of the module with its own constants ([`launchd.constants.ts`](../apps/desktop/src/service/launchd/launchd.constants.ts)
  and `launchd.validators.ts`, [`systemd.constants.ts`](../apps/desktop/src/service/systemd/systemd.constants.ts)).
  Its file says "Written by Tillerly Desktop, which writes it again: a change by hand is lost.":

|                          | macOS: [`LaunchdServiceManager`](../apps/desktop/src/service/launchd/launchd-service-manager.adapter.ts)                                                                                                                                                 | Linux: [`SystemdServiceManager`](../apps/desktop/src/service/systemd/systemd-service-manager.adapter.ts)                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| its file                 | `~/Library/LaunchAgents/<label>.plist` ([`LaunchdPlistUtils`](../apps/desktop/src/service/utils/launchd-plist.utils.ts), XML escaped)                                                                                                                    | `~/.config/systemd/user/<unit>` ([`SystemdUnitUtils`](../apps/desktop/src/service/utils/systemd-unit.utils.ts): each word quoted, `\`, `"` and a newline escaped, `%` doubled, and `$` doubled in `ExecStart` only — `Environment=` expands no variable) |
| restarted                | `KeepAlive` `SuccessfulExit` false: an end with an error or a signal, not 0                                                                                                                                                                              | `Restart=on-failure`, after 5 s                                                                                                                                                                                                                          |
| install                  | the file, `launchctl bootout gui/<uid>/<label>`, `enable` (a service stopped until start is installed enabled), `bootstrap gui/<uid> <file>` (asked again while launchd still stops the one before, 10 × 500 ms), then waits until it runs (20 × 250 ms) | the unit, `systemctl --user daemon-reload`, `enable`, `restart`                                                                                                                                                                                          |
| uninstall (the port's)   | `bootout`, the file removed                                                                                                                                                                                                                              | `disable --now`, the unit removed, `daemon-reload`                                                                                                                                                                                                       |
| the former name's (D124) | `ai-triage-workflow.runner` (`LAUNCHD_FORMER_LABEL`): booted out and its file removed                                                                                                                                                                    | `ai-triage-runner.service` (`SYSTEMD_FORMER_UNIT`): disabled, removed, `daemon-reload`                                                                                                                                                                   |
| running                  | `launchctl print`: `state = running`                                                                                                                                                                                                                     | `systemctl --user is-active`: `active`                                                                                                                                                                                                                   |
| its variables, read back | `plutil -convert json`                                                                                                                                                                                                                                   | the unit's `Environment=` lines                                                                                                                                                                                                                          |
| logs                     | `~/Library/Logs/…` (Console.app), not rotated                                                                                                                                                                                                            | the journal: `journalctl --user -u <unit>`                                                                                                                                                                                                               |
| with nobody logged in    | —                                                                                                                                                                                                                                                        | only with lingering on, which install leaves as it is                                                                                                                                                                                                    |
| stop (D157)              | `launchctl disable`, then `bootout`: launchd keeps it disabled over a restart of the machine; `bootout` returns while the Runner still stops its sessions (`state = SIGTERMed`), so stop waits until launchd let it go (40 × 250 ms)                     | `systemctl --user disable --now`                                                                                                                                                                                                                         |
| start (D157)             | `enable`, then `kickstart` when loaded — it may have ended, not paired —, else `bootstrap`; waits until it runs                                                                                                                                          | `enable --now`                                                                                                                                                                                                                                           |
| restart (D157)           | `enable`, then `kickstart -k` when loaded (its process stopped first), else `bootstrap`                                                                                                                                                                  | `enable`, `restart`                                                                                                                                                                                                                                      |
| enabled                  | `launchctl print-disabled gui/<uid>`: `"<label>" => disabled` (`=> true` before macOS 13) is not                                                                                                                                                         | `systemctl --user is-enabled`: `enabled`                                                                                                                                                                                                                 |

- **Its edition's labels**: the services the modules name (`ServiceIdentity`, the token
  `SERVICE_IDENTITY`, provided to the managers by [`ServiceManagersModule.of`](../apps/desktop/src/service/service-managers.module.ts)):
  `ServiceModule` the Runner's of its edition (`RUNNER_SERVICES[config.edition]`), `ApiCommandsModule`
  the application's API's (`API_SERVICE`, [below](#the-applications-api-service-d184)). The
  application runs in **the application's edition** when its code is inside an application's archive
  (`editionOf`: a folder named `app.asar` on its path, [configuration-and-bootstrap](configuration-and-bootstrap.md)),
  else in development's. Development and an installation run at once:

|                      | development's Runner                                                            | the application's Runner                                            | the application's API                                                      |
| -------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| launchd              | `tillerly.runner`, `~/Library/Logs/tillerly-runner.log`                         | `app.tillerly.desktop.runner`, `~/Library/Logs/Tillerly/runner.log` | `app.tillerly.desktop.api`, `~/Library/Logs/Tillerly/api.log`              |
| systemd              | `tillerly-runner.service`                                                       | `tillerly-desktop-runner.service`                                   | `tillerly-desktop-api.service` (`Description=Tillerly API`)                |
| its data             | `~/.tillerly`                                                                   | the application's folder                                            | the application's folder's `api/`                                          |
| a former name (D124) | retired                                                                         | none                                                                | none                                                                       |
| its program          | `<binary> <bundles>/runner/main.js --service` (an AppImage: `--runner-service`) | the same                                                            | `<binary> <bundles>/desktop/api-service.js` (an AppImage: `--api-service`) |

- **Stopped until start** (D157): `stop` stops it and keeps it stopped, at login too, its file and its
  pairing kept — the service disabled, not uninstalled —, and its sessions stop as Ctrl+C stops them;
  `start` enables it and starts it; `restart` enables it and starts it again. Each is refused
  `SERVICE_NOT_INSTALLED` with no service ("Not installed: Tillerly Desktop installs it once this
  machine is paired", `ServiceControlUtils`, a rule table), and the report says a service stopped so
  (`ServiceState.enabled`). `env` on a service stopped writes its file only (`ServiceManager.write`: on
  Linux `daemon-reload` too) and starts nothing: the variables are those it starts with at the next
  `start`.
- **`env`** (D157): the service written again with its recorded variables changed — each set given the
  value the page's change gave, the others as recorded — and restarted
  ([`ServiceEnvironmentUtils`](../apps/desktop/src/service/utils/service-environment.utils.ts): refused
  `SERVICE_VARIABLE_RESERVED` for those it records itself — PATH, LANG, NODE_EXTRA_CA_CERTS,
  TILLERLY_DATA_DIR —, `SERVICE_VARIABLE_NOT_SET` for a name set with no value,
  `SERVICE_VARIABLE_UNWRITABLE`, `SERVICE_NOT_INSTALLED`).
- **`report()`** ([`ServiceReportUtils`](../apps/desktop/src/service/utils/service-report.utils.ts),
  `serviceReportSchema` of [`service.validators.ts`](../apps/desktop/src/service/service.validators.ts)):
  installed, enabled, running, the logs, the data folder, the variables the member chose by name,
  paired, its control plane, the day it was paired (the credentials' file's) — never a value nor the
  token; the pairing is the data directory's its service records. What `install` and the others say
  ("Installed and started.", "Stopped: it stays stopped, at login too, until it is started.",
  `SERVICE_SAID`) is logged, and shown when one fails.
- **A service of the former name** (D124): the Runner's former name is `ai-triage-runner`, its service
  `ai-triage-workflow.runner` on launchd and `ai-triage-runner.service` on systemd. Its Runner would hold
  the same pairing as the new one's, so `install` removes it before writing its own
  (`ServiceManager.retireFormer`), and the report adds a line when one is left (`ServiceState.former`).
  Nothing else of the former name is read: no `ATW_*`, no `~/.ai-triage-workflow`.

```mermaid
sequenceDiagram
    autonumber
    participant M as Member (This machine, the menu)
    participant A as Main process (RunnerCommandsService)
    participant C as ServiceCommands → ServiceCommandsService (in process)
    participant S as launchd / systemd --user
    participant R as Runner, --service (binary as Node on runner/main.js)
    participant API as API
    A->>C: runner({ command: install }) once the pairing's Runner is online
    C->>C: paired? the values writable? (ServiceInstallUtils)
    C->>S: its file, 0600: the binary, runner/main.js, --service, the variables
    C->>S: bootstrap / enable + restart
    S->>R: started, and at every login
    R->>API: connects with its credentials
    M->>A: Stop · Start · Restart · Save (asked first while sessions run)
    A->>C: runner({ command, set, unset })
    C->>S: disable + bootout · enable + kickstart · the file again
    C-->>A: what it said, or its refusal's message (no command to try)
    A->>C: runnerReport()
    C-->>A: installed, enabled, running, paired, the variables by name
    Note over S,R: ends with an error or killed: started again
    API-->>R: RUNNER_REVOKED
    R-->>S: exit 0: left stopped until This machine › Pair again…
```

## The application's API service (D184)

On a person's machine the API is **a second service of the user beside the Runner's** (D184), run by
Tillerly Desktop's own binary as Node (`ELECTRON_RUN_AS_NODE=1`) on the API's supervisor,
`<bundles>/desktop/api-service.js` ([`src/service/api/main.ts`](../apps/desktop/src/service/api/main.ts),
bundled beside the main process; on Linux the AppImage given `--api-service` runs it as its child): the
service supervises PostgreSQL 18.6 and the API, so that the loops and the scheduled triages run with
the window closed. Everything is in **the application's folder** — macOS
`~/Library/Application Support/Tillerly`, Linux `$XDG_DATA_HOME/tillerly` — beside the application's
Runner's data.

- **Its steps** ([`ApiCommandsService`](../apps/desktop/src/service/api/api-commands.service.ts),
  `ApiCommandsModule`): `install`, `start` and `restart` (`ApiStep`), and `report()`, which the main
  process calls in process (`ServiceCommands.api`, `apiReport`). Install is refused outside the
  application's edition (`API_SERVICE_OUTSIDE_APPLICATION`: development runs its API with `npm run
dev`); it records `PATH` and `LANG` when set, Electron's variable and `TILLERLY_DATA_DIR` (the
  application's folder) — no `env`. The report, `apiServiceReportSchema`: the service, its log, the
  API's URL (`endpoint.json`), what its start waits for (`start-waiting.json`, `waiting`: the keychain,
  and why; none from a service of before) and the last start's failure (`start-failure.json`).
- **What it runs** ([`ApiSupervisorService`](../apps/desktop/src/service/api/api-supervisor.service.ts),
  `ApiSupervisorModule`, started by `main.ts`): the parent of PostgreSQL
  ([`ProcessPostgresServer`](../apps/desktop/src/service/api/process-postgres-server.adapter.ts), behind
  the port `PostgresServer`) and of the API ([`ProcessApi`](../apps/desktop/src/service/api/process-api.adapter.ts),
  behind `ApiProcess`), each a child whose output goes to the service's log (`ServiceChildUtils`). Its
  start is a **state machine**, `API_START_MOVES`, each decision a rule table of
  [`ApiStartRulesUtils`](../apps/desktop/src/service/api/utils/api-start-rules.utils.ts):

```mermaid
stateDiagram-v2
    [*] --> preparing
    preparing --> initializing: no cluster, or a first migration failed on a cluster never migrated
    preparing --> checking
    initializing --> checking: initdb, pg_hba and pg_ident, the database and the API's role in single-user mode
    checking --> failed: migrations.json names one the bundle does not have (a newer database)
    checking --> restoring: the last start's migration failed after a copy was taken
    checking --> backing_up: a migration pending on a cluster migrated before
    checking --> postgres_starting
    restoring --> postgres_starting: the copy put back
    backing_up --> postgres_starting: the cluster's folder copied, the last three kept
    postgres_starting --> migrating: a migration pending
    postgres_starting --> api_starting
    migrating --> api_starting: prisma migrate deploy, start-failure.json removed, migrations.json written
    api_starting --> keychain_waiting: the keychain the API reads, locked or missing
    keychain_waiting --> failed: no keychain on this machine, after 30 s (D211)
    keychain_waiting --> api_starting: unlocked (read again every 2 s), start-waiting.json removed
    api_starting --> ready: the API takes connections on its port
    preparing --> failed
    initializing --> failed
    restoring --> failed
    backing_up --> failed
    postgres_starting --> failed
    migrating --> failed
    api_starting --> failed: the port taken, the API ended or slow
    ready --> [*]: the API watched until it ends (exit 1) or the service stops it (exit 0)
    failed --> [*]: start-failure.json written, exit 0
```

- **preparing**: the API's folder and the backups' (0700); a PostgreSQL of this cluster left running by a service killed hard stopped (its `postmaster.pid` naming this cluster); **the socket's folder** (`SocketFolderUtils`) — macOS `getconf DARWIN_USER_TEMP_DIR` + `tillerly`, Linux `$XDG_RUNTIME_DIR/tillerly` —, made 0700 and refused unless a folder, not a link, of this user, mode 0700, its socket's path at most 103 bytes (a Unix socket's limit, which a long home folder alone comes near in the application's folder); **the port**: `endpoint.json`'s, else a free one on `127.0.0.1` chosen now, kept for good — the application's Runner's credentials name it —, and written again at every start with the version of the application starting it (`API_SERVICE_VERSION`), `{ "url": "http://127.0.0.1:<port>", "version": "0.1.2" }` (an addition: an older file reads `version: null`), so that the application restarts a service that runs an older version of it.
- **initializing** ([`ClusterUtils`](../apps/desktop/src/service/api/utils/cluster.utils.ts)): `initdb` into `api/postgres.init` with an empty environment (`LC_*` C) and `INITDB_ARGUMENTS` — the role `tillerly`, UTF-8, **ICU's root collation** (`--locale-provider=icu --icu-locale=und`: the same order on macOS and Linux), `--auth-local=peer --auth-host=reject`; then `pg_hba.conf` (`local all tillerly,tillerly_api peer map=tillerly`: the socket only, by peer, **no password**) and `pg_ident.conf` (the system's user, quoted, mapped to each role); then, by PostgreSQL in single-user mode (no client is bundled; `CLUSTER_STATEMENTS`), on the database `postgres` the database `tillerly` and **the API's own role `tillerly_api`** (`LOGIN`, not a superuser), and on `tillerly` the rights it gets on whatever `tillerly` makes there — `ALTER DEFAULT PRIVILEGES FOR ROLE tillerly IN SCHEMA public` granting `SELECT, INSERT, UPDATE, DELETE` on the tables and `USAGE, SELECT` on the sequences (a database's own, hence a second run on it); then renamed `api/postgres`, mode 0700. `tillerly` keeps the migrations and owns every table; the API connects as `tillerly_api` (its `LOCAL_DATABASE_USER`), so that an SQL injection in it cannot drop or alter a table, `COPY … TO PROGRAM` nor `ALTER SYSTEM` — a process run as the person's user can still reach `tillerly` by peer. A cluster made by an older application has no `tillerly_api` and is never upgraded: its API fails to start, as `api`.
- **checking**: the bundle's migrations (the folders of `prisma/migrations`) against `api/migrations.json`, which only a successful `migrate deploy` writes: those pending, and those applied the bundle does not know — **an older application never runs on a newer database**, refused before PostgreSQL starts.
- **backing_up**: with PostgreSQL stopped — it is started only after —, the cluster's folder and `migrations.json` copied to `backups/<YYYY-MM-DD-HHmmss-SSS>` (local time, to the millisecond: two copies taken in one second are two folders, never one merged over the other), the last three kept (`BACKUPS_KEPT`, `BackupsUtils`). Once per pending set: a start that follows a failed migration restores instead.
- **restoring**: the copy the failed start's `start-failure.json` names put back over the cluster, then the same migration tried again — the API never ran in between, so nothing is lost. Never a restore to an older version. A first migration that failed on a cluster just made has no copy: the cluster, holding no data, is made again (`preparing → initializing`).
- **postgres_starting**: `postgres` itself as the child — never `pg_ctl`'s daemon — on the cluster, `-k <socket folder> -p 5432 -c listen_addresses= -c unix_socket_permissions=0700` (**no TCP**), ready once `postmaster.pid`'s last line says `ready` (60 s at most); stopped by a fast shutdown (SIGINT).
- **migrating**: the bundled Prisma CLI run as Node by the same binary, `migrate deploy --config <prisma>/prisma.config.mjs` (the installer's [`api-prisma.config.mjs`](../apps/desktop/scripts/api-prisma.config.mjs): `postgresql://tillerly@localhost/tillerly?host=<socket folder>`), given `PRISMA_SCHEMA_ENGINE_BINARY` (the engine outside the archive), the socket, and `CHECKPOINT_DISABLE` and `PRISMA_HIDE_UPDATE_MESSAGE` — the CLI asks the network nothing. A failure's first line is the migration Prisma names and the database's error (`Migration 20261205… failed: ERROR: …`, `MigrationsUtils.firstLineOf`).
- **api_starting**: first the keychain the API reads — the item `app.tillerly.desktop` / `local-secret` read, its value never kept ([`ApiKeychain`](../apps/desktop/src/service/api/api-keychain.port.ts), [`KeyringApiKeychain`](../apps/desktop/src/service/api/keyring-api-keychain.adapter.ts); none there yet, at the first start, is no refusal): locked, the start waits for it (**keychain_waiting**: `start-waiting.json`, `{ for: "keychain", firstLine }`, written, the keychain read again every `KEYCHAIN_WAIT_MS` = 2 s, `PauseUtils.until`, the file removed once it reads) — a service started before its person unlocks the keychain would otherwise fail and stay stopped; a service stopped while it waits ends with its process. **A Linux with no Secret Service** is told apart by the module's words, dbus-daemon's and dbus-broker's (Fedora) (`KEYCHAIN_MISSING`, `KeychainRefusal.kind`): asked for by name (`KEYCHAIN_OPTIONS`, D211), it refuses instead of writing to the kernel's keyring, in memory; waited for `KEYCHAIN_MISSING_MS` = 30 s, as long as a desktop may take to bring one, counted from when it went missing (`keychainWaitOf`: one locked before, its daemon starting again, gets the 30 s whole), then the start fails with `START_SAID.noKeychain`, which says what to install. Then the port kept refused when another program holds it (`ApiPortUtils.refusalOf`: another port would unpair the Runner); then `<binary> <asar>/bundle/api/dist/app/main.js` given **exactly the frozen interface's environment** (`ApiEnvironmentUtils.apiOf`): `ELECTRON_RUN_AS_NODE=1`, `TILLERLY_ENV=production`, `TILLERLY_SECRETS=keychain`, `TILLERLY_PORT`, `TILLERLY_DATA_DIR` (`<the application's folder>/api`), `TILLERLY_DATABASE_SOCKET` — no `DATABASE_URL`, nothing secret —, and only `PATH`, `HOME`, `USER`, `LOGNAME`, `LANG`, `TMPDIR`, `XDG_RUNTIME_DIR` and `DBUS_SESSION_BUS_ADDRESS` of its own (what a process of the user needs to reach the keychain, the Secret Service on Linux). Ready once its port takes a connection (120 s at most). The API reads and makes its secrets itself; the service never reads one.
- **A failed start**: `start-failure.json`, `{ kind: "migration" | "postgres" | "api", firstLine, backup }` (`startFailureSchema`: the kind the error says, else the state's, `FAILURE_KINDS`), the children stopped, and the process ends with **0**, which launchd's `KeepAlive`/`SuccessfulExit` and systemd's `Restart=on-failure` leave stopped until the application's Try again (the step `start`). The file is removed once the migration it names passed — before the wait for the keychain: a service stopped there, its machine restarted, would otherwise put the copy back over a cluster migrated since — and, for any other failure, once ready; an API that ends afterwards — or PostgreSQL, without which the API answers nothing — stops the other and ends the process with **1**, which they restart (`API_SERVICE_EXIT_CODES`). Stopped by its service (SIGTERM), the API then PostgreSQL are stopped (`onApplicationShutdown`): whoever asks a stop already under way waits for it, so PostgreSQL is told only once the API ended.
- **Where it finds its programs** (`ApiPathsUtils`, `ApiPathsModule`): Resources, two folders above the folder of its bundles in `app.asar` — `postgres/bin`, `prisma/schema-engine` (outside the archive, by architecture), `app.asar/bundle/api/dist/app/main.js`, the CLI in `app.asar/bundle/api/node_modules/prisma`, and the schema, migrations and configuration in `app.asar.unpacked/bundle/api/prisma` (the schema engine reads them from the disk). How they get there: [below](#the-installer-d181).
- **Who reaches PostgreSQL**: a confined session cannot open a Unix socket (its sandbox's `allowAllUnixSockets: false`, D160) and is denied the application's folder — the Runner's data directory in the application's edition, so its denial covers `api/`, the cluster and `backups/`; an unconfined process of the user could read the cluster's files anyway, so a password on the socket would protect nothing more.

## Update (D181)

Tillerly Desktop updates itself. Its feed — the GitHub Releases of `tillerly/tillerly-desktop` written into
`app-update.yml`, or `--update-feed <url>`, taken only by an application not installed (development's
and the tests') — is asked at the start and once a day
([`AppUpdatesService`](../apps/desktop/src/app/app-updates.service.ts), behind the port
`AppUpdater` and its adapter `ElectronAppUpdater` over electron-updater; a feed that does not answer is
logged by its error's first line only — electron-updater's message goes on with the whole response, its
headers and cookies). Nothing downloads until the
person asks — Download, in the dashboard's banner or the tray's menu — and nothing
installs until Restart to update: never at a quit by itself (`autoInstallOnAppQuit` off). Its state is a
state machine (`UPDATE_TRANSITIONS`, `UpdateStateUtils`), told to the menu in the view and to the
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
since the view reads the update's state) —; then the application quits and installs. Electron closes the
windows before it says that the application quits, so the dashboard's window, which hides when it is
closed, lets itself close from `before-quit-for-update` on (`ElectronDesktop`). At its next start,
installed, a service whose Runner tells another version on the control socket than the application's is
restarted once on the new binary — the Runner's version is its own package's, which a release holds
equal to the application's (both 0.1.2, the tag checked against both) — (`AppServiceFollowService`, `ServiceFollowUtils.restartsOf`).

| What          | Where                                                                                                                                                                                                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the tray | its actions `download_update`, `retry_update`, `restart_to_update` (`UPDATE_OFFERED`) |
| the dashboard | the bridge's `onUpdate`, `downloadUpdate`, `restartToUpdate` (`dashboard-preload.ts`), its state the bridge's `desktopUpdateSchema` (`src/bridge/`, `@tillerly/desktop/bridge/*`), which the dashboard reads too                                                                |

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

The words are `desktopUpdate`'s. The 426's screen is proven through Electron against a stand-in of
the fake vendors that refuses every request of the application under its minimum, and the banner
against the feed they serve (`tillerly-desktop.spec.ts`, `npm run e2e`); the banner's every state in
a browser with the bridge played by the test (`desktop-update.spec.ts`).

## At login, and after Quit

Started from the repository (not installed), at each of its starts the application writes them,
again when they are there (`AppLoginService`, `LoginItems`, one per platform): they record the binary
and the main process's bundle that run it now, `[binary, <bundles>/desktop/main.js, --login]`, and an
Electron moved since would leave them starting nothing.

|            | macOS (`LaunchdLoginItems`)                                                                                                                                                                                | Linux (`XdgLoginItems`)                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| at login   | `~/Library/LaunchAgents/tillerly.runner-app.plist`: the binary on `desktop/main.js` with `--login`, `RunAtLoad`, no `KeepAlive`, the Aqua session only — written, not loaded: the application runs already | `~/.config/autostart/tillerly-runner-app.desktop`                            |
| after Quit | `~/Applications/Tillerly Runner.app`: an `Info.plist`, a script running the binary on `desktop/main.js`, the helm's `icon.icns` — Spotlight and Launchpad find it                                          | `~/.local/share/applications/tillerly-runner.desktop`, the helm's `icon.png` |

Each runs the binary and the bundle that run the application now, with the variables a service records
(PATH, LANG, NODE_EXTRA_CA_CERTS, the data folder): started at login by launchd, the app would
otherwise have launchd's PATH. Started with `--login`, the app opens Settings › This machine only when the
machine must be paired; started by its member, the dashboard's window at once. In the Dock (D180), beside its
icon in the menu bar.

## The Intel build on Apple silicon (D233)

The Intel build opens on an Apple silicon Mac, where Rosetta translates every process of it — the
window, the API, the Runner, PostgreSQL — and the window waits seconds on a click. At each such start
([`AppTranslationService`](../apps/desktop/src/app/app-translation.service.ts), the options' `translated`:
Electron's `app.runningUnderARM64Translation`, or `--translated` for an application not installed, the
end-to-end tests') the system's dialog says so — *This Tillerly is made for Intel Macs* —, **Download**
opening the feed's latest release in the person's browser (`APPLE_SILICON_RELEASES_URL`), **Not now**,
the default, keeping it. Asked beside the start, never before it: the application runs either way, and a
dialog the system does not show is logged. Proven by `app-translation.spec.ts` and, through Electron, by
`tillerly-desktop.spec.ts` (`launchTranslated`).

## The installer (D181)

Tillerly Desktop is built by electron-builder from this package (`npm run package`):
`scripts/package-config.mjs` writes the configuration, `scripts/package.mjs` builds one installer
for the system and the architecture it runs on, or the one `--arch` names, into `release/`. A build of
this machine's architecture alone is given the Electron npm installed, once it was downloaded
(`electronDistOf`): Electron downloads its binary at its first use, not at install, so after a bare
`npm ci` — a release's runner — electron-builder downloads it.

|               | macOS                                                                                                                                                                                             | Linux                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| the installer | a DMG per architecture, `Tillerly-<version>-<arch>.dmg`, and a zip of each, which an update installs from; both architectures in one build (`--arch arm64,x64`), one `latest-mac.yml` naming them | the AppImage alone, `latest-linux.yml`                    |
| its identity  | `app.tillerly.desktop`, named _Tillerly_                                                                                                                                                          | its binary `tillerly`, its desktop entry                  |
| `tillerly://` | `CFBundleURLTypes` in `Info.plist`                                                                                                                                                                | `MimeType=x-scheme-handler/tillerly` in its desktop entry |
| signed        | with `CSC_LINK` or `CSC_NAME`, notarized with `APPLE_API_KEY`, `APPLE_API_KEY_ID` and `APPLE_API_ISSUER`; never with an identity the keychain merely holds (`identity: null` otherwise). `--release`, the workflow's, refuses a build that would be neither (`releaseMissingOf`, D233) | —                                                         |

The application is its bundles (`bundle/`, [below](#its-bundles-d200)) and this package's
`dependencies`, in `Resources/app.asar` — `@napi-rs/keyring` among them (D186), its native
module unpacked beside the archive (`ASAR_UNPACKED`), with which the main process reads the local
secret. npm installs that module's binding for the machine's architecture alone, so a build of the
other architecture — the release's x64 on an Apple silicon runner — is given it first by
[`fetch-bindings.mjs`](../apps/desktop/scripts/fetch-bindings.mjs) (`--arch arm64,x64`): the binding
of each architecture asked that is not installed (`KEYRING_BINDINGS`), fetched from the tarball
`package-lock.json` names and refused unless its sha512 is the lockfile's integrity, unpacked into
`node_modules`, where `bundle:api`'s staging and electron-builder find it. electron-builder's
`afterPack` then checks each application packed, before it is signed
([`native-bindings.mjs`](../apps/desktop/scripts/native-bindings.mjs), `assertBindingsOf`): no `.node`
of its architecture's binding in `app.asar.unpacked/node_modules` or `app.asar.unpacked/bundle/api/node_modules`
(`BINDING_HOMES`) stops the build, naming what it lacks. The Runner is `app.asar/bundle/runner/main.js`, which Electron's own binary runs as Node
(`ELECTRON_RUN_AS_NODE=1`: `--version` through it answers the Runner's package's version).
The feed the application updates from, `tillerly/tillerly-desktop` on GitHub, is written into
`Resources/app-update.yml`. The build is told `publish: never`: nothing leaves the machine. Its
version is this package's.

**The local edition's runtime** (D184): the installer also carries the API, PostgreSQL 18.6 and
Prisma's schema engine, which the API's service runs
([above](#the-applications-api-service-d184)). `npm run package` is `npm run bundle`, then
`npm run bundle:api`, then [`package.mjs`](../apps/desktop/scripts/package.mjs), which stages by
architecture before electron-builder runs ([`api-staging.mjs`](../apps/desktop/scripts/api-staging.mjs)):

| What                                              | Where in the application                                        | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the API's bundle                                  | `app.asar/bundle/api/dist/app/main.js`                          | `bundle:api`: the Runner built (its protocol), then the API's own script, `npm run bundle -w @tillerly/api` — the API compiled by `tsc` into `apps/api/bundle/tsc` (never `apps/api/dist`, which `npm run dev`'s API watches), then esbuild with `--packages=external` and the Runner's protocol bundled in (`--alias:@tillerly/runner/protocol=../runner/dist/protocol`: inside the archive no package `@tillerly/runner` is there to resolve it) into `apps/api/bundle/dist/app/main.js` —, copied by [`stage-api.mjs`](../apps/desktop/scripts/stage-api.mjs): two folders under `bundle/api`, as the API's code is under `apps/api`, so that it finds its prompts |
| its prompts                                       | `app.asar/bundle/api/prompts`, `src/providers/<vendor>/prompts` | `stage-api.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| its dependencies and the Prisma CLI               | `app.asar/bundle/api/node_modules` (197 packages, 66 MB)        | copied from the installed tree at the paths Node resolves them by: the API's dependencies (`@prisma/client` cut to PostgreSQL's runtime) and the CLI staged to what `migrate deploy` loads (`PRISMA_CLI_ROOTS`, its parts, `@prisma/dev` without its embedded database, the build without the query compilers and Studio); types, maps and markdown removed, licences kept; a native module (`*.node`, `@napi-rs/keyring`) unpacked                                                                                                                                                                                                                                   |
| the schema, migrations and Prisma's configuration | `app.asar.unpacked/bundle/api/prisma`                           | unpacked: the schema engine reads them from the disk; the configuration is [`api-prisma.config.mjs`](../apps/desktop/scripts/api-prisma.config.mjs)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| PostgreSQL 18.6                                   | `Resources/postgres`                                            | `stage/<os>-<arch>/postgres`, by electron-builder's `extraResources`, from `@embedded-postgres/<platform>` (optional dependencies of this package, kept out of the archive): macOS's binaries are universal and each dylib is there three times — thinned with `lipo` to the architecture, the dylibs the programs and modules load (`otool -L`, transitively) kept once, their other names symlinks; Linux's shared libraries but ecpg's and pgtypes'; PL/pgSQL, the snowball dictionaries, the encoding conversions; `share/` without the other extensions. **321 MB → 66 MB unpacked on macOS arm64 (123 MB → 25 MB compressed); Linux x64 60 MB → 57 MB**         |
| Prisma's schema engine                            | `Resources/prisma/schema-engine` (24 MB)                        | `stage/<os>-<arch>/prisma`: the one npm installed for this machine's architecture, else downloaded by Prisma's own fetcher (a macOS build of both architectures)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Each DMG names its architecture (`DMG_NAME`, `${productName}-${version}-${arch}.${ext}`, D233):
electron-builder's own name leaves x64's out, and `Tillerly-<version>.dmg`, the Intel build, looked like
the one to take. The zips keep electron-builder's names, which `latest-mac.yml` gives electron-updater.

Every binary there is signed with the application when the signing identity is set (electron-builder signs
every Mach-O of the bundle). On macOS arm64, unsigned, the DMG is **179 MB, of which the local
edition's runtime is about 53 MB compressed** (PostgreSQL 25, the API and its modules 17, the schema
engine 10); the application 480 MB unpacked. From the built application, with a data folder of its
own (`TILLERLY_DATA_DIR`), `ELECTRON_RUN_AS_NODE=1 Tillerly.app/Contents/MacOS/Tillerly
Resources/app.asar/bundle/desktop/api-service.js` makes the cluster, applies the repository's
migrations with the bundled CLI and engine, and starts the API's bundle.

The application drives **its own Runner** ([`AppRuntimeUtils`](../apps/desktop/src/app/utils/app-runtime.utils.ts),
`main.ts`), installed or started from the repository alike: its binary run as Node
(`ELECTRON_RUN_AS_NODE=1`) on `<bundles>/runner/main.js`, and `APPIMAGE` when there is one. So the
service it writes runs the application's binary as Node on macOS, and on Linux the AppImage itself
with `--runner-service` or `--api-service` ([above](#the-services-it-writes-d78-d157)): given either
flag, `main.ts` is no application — no window, no lock, no Nest —, only the parent of its own binary
run as Node on `runner/main.js --service` or on `desktop/api-service.js`, passing it `SIGTERM`,
`SIGINT` and `SIGHUP` and exiting with its code. At its start, installed, a service there and not
running is written again (`AppServiceFollowService`, `ServiceFollowUtils`: `env`, no variable changed), so
that an application moved runs from where it is now; a running one keeps its sessions.

| At login and after Quit, installed | macOS (`ElectronLoginItems`)                                                                                           | Linux (`AppImageLoginItems`)                                                                                                                                                                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| at login                           | Electron's own login item (`app.setLoginItemSettings`): the application opens; `wasOpenedAtLogin` stands for `--login` | `~/.config/autostart/tillerly.desktop`: the AppImage with `--login`                                                                                                                                                                                   |
| after Quit                         | the application where it was installed: nothing written                                                                | `~/.local/share/applications/tillerly.desktop`: the AppImage with `%u`, `MimeType=x-scheme-handler/tillerly`, made the links' handler (`app.setAsDefaultProtocolClient`); its icon copied to `~/.local/share/icons/hicolor/512x512/apps/tillerly.png` |

`LoginItemsRegistry.of(platform, packaged)` picks them. Nothing removes them: the login items of an
application started from the repository stay until they are deleted by hand.

## Its bundles (D200)

`npm run bundle -w @tillerly/desktop` (`npm run desktop:build` at the root) builds
`apps/desktop/bundle/`, three programs and what they show:

| Bundle                                                                                          | What it is                                                                    | Made by                                                                                                                      |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `runner/main.js`, `runner/package.json` | the Runner's own bundle, and its package's name and version | `npm run bundle -w @tillerly/runner`, copied (`bundle:runner`, [`copy-bundle.mjs`](../apps/desktop/scripts/copy-bundle.mjs)) |
| `desktop/main.js`, `desktop/preload.js`, `desktop/dashboard-preload.js`, `desktop/release.json` | the main process, its two preloads, the release's control plane               | `bundle:desktop` ([`bundle-desktop.mjs`](../apps/desktop/scripts/bundle-desktop.mjs), after `tsc`; `write-release.mjs`)      |
| `desktop/api-service.js`                                                                        | the API's supervisor, the API's service's program (`src/service/api/main.ts`) | `bundle:desktop`                                                                                                             |
| `window/`                                                                                       | the window of a Machine confirmation | `bundle:window` (Vite)                                                                                                       |
| `dashboard/`                                                                                    | the dashboard it shows                                                        | `npm run build -w @tillerly/web`, copied (`bundle:dashboard`)                                                                |
| `assets/`                                                                                       | its icons                                                                     | `bundle:desktop`                                                                                                             |
| `api/`                                                                                          | the API as the installer carries it                                           | `bundle:api` (above) — apart from `bundle`, as `npm run package` and the end-to-end stack ask it                             |

The desktop compiles with `tsc` (`rootDir: ..`, `paths` for `@tillerly/contracts/*` and
`@tillerly/runner/protocol/*`), so the contracts' and the protocol's closure it imports is emitted
beside its own files in `dist/` (`dist/desktop/src/…`, `dist/api/src/…`, `dist/runner/src/protocol/…`),
and esbuild bundles each program from there with two aliases
([build-and-tooling](build-and-tooling.md#tillerly-desktops-package-d200)). The scripts of
`apps/desktop`: `build` (tsc), `bundle` and its parts `bundle:desktop`, `bundle:window`,
`bundle:runner`, `bundle:dashboard`, `bundle:api`, `app` (`electron .` on the bundle, `main`
`bundle/desktop/main.js`), `app:dev`, `package`, `typecheck` and `test`. Its version (0.1.2) is the
application's, which `packageVersionOf` reads from `@tillerly/desktop`'s `package.json`; the Runner's
package keeps its own, which its hello tells.

## Gotchas

- **A window the main process brings forward while the application is not active receives no
  `focus` event.** Electron raises it, and its page is never told: what must happen whenever a window
  comes in front — the confirmation's answers off a moment again (D220) — is sent by the main process
  (`APP_CHANNELS.shown`, `ElectronDesktop.bringForwardUnlessInFront`), the page's own `focus` and
  `visibilitychange` listeners only a second way. `runner-app.spec.ts` brings it forward from a page and
  reads its answers off.

- **A service installed does not say the machine was paired.** Deleting the application and its data
  folder leaves the Runner's unit (`~/Library/LaunchAgents`, systemd's) behind: the next installation
  finds a service and no credentials, as a revoked machine's. Only `forgotten.json` tells them apart,
  and it goes with the data folder; a rule on `installed` left a reinstalled Tillerly waiting for Pair.
  For the same reason the application's start writes again only the service of a machine paired
  (`ServiceFollowUtils`): the pairing installs the one left behind.
- **The Runner finds its version in a `package.json` of its own, which its bundle must carry.** It walks up from
  its program to one named `@tillerly/runner` (`packageVersionOf`) and ends at once when there is none;
  in the application the only one above it is Tillerly Desktop's. `copy-bundle.mjs` writes the Runner's name
  and version to `bundle/runner/package.json`; without it every start fails and launchd starts it again
  every ten seconds. The end-to-end tests drive the application with a fake Runner, so one test starts
  the real one, copied away from the repository (`runCarriedRunner`, `local-edition.spec.ts`).
- **An application not installed is started on its folder, or it has Electron's version — "0.0" on
  Linux.** Given the file, `electron bundle/desktop/main.js`, Electron reads no `package.json` and
  `app.getVersion()` answers its own binary's: 44.x on macOS (`Electron.app`'s Info.plist), `"0.0"` on
  Linux, which electron-updater refuses when it is first read (`ERR_UPDATER_INVALID_VERSION`, in
  `ElectronAppUpdater`'s constructor): the start ends before a window, and every spec through Electron
  failed on the Linux CI with `firstWindow` closed. Given the folder, `electron apps/desktop` — `npm run
  app` and `app:dev` (`electron .`), and the end-to-end tests' launcher (`runner-app.ts`) —, Electron
  reads its `package.json`, its `main` the bundle's main.js and its version the application's;
  `tillerly-desktop.spec.ts` reads it back. Installed, the asar's `package.json` gives it.
- **The Linux runner of CI has no keyring, and gnome-keyring does not give it one.** There
  `safeStorage.getSelectedStorageBackend()` answers `basic_text`: the token is kept in memory, the
  dashboard opens on Settings › This machine after the sign-in instead of Work, and `sign-in.json` is
  never written. A gnome-keyring unlocked on a session bus, the bus and `XDG_CURRENT_DESKTOP=GNOME`
  given to Electron, `--password-store=gnome-libsecret`: Electron 44 still answered `basic_text`, in
  an Ubuntu 24.04 container, even after an encryption succeeded. So every launcher of the end-to-end
  tests names the tests' keychain (`TILLERLY_TEST_KEYCHAIN`, `runner-app.ts`), and the sign-in's key
  is kept as with a keyring (`TestKeychain`); the no-keyring path is `sign-in-token.spec.ts`'s. Whether
  a real GNOME or KDE desktop gets `gnome_libsecret` or `kwallet` from Electron 44 is tried by hand.
- **An Electron started again needs the display too**: `startAgain` gives it `DISPLAY` and
  `XAUTHORITY` as `launchOf` does, or on Linux it ends with "Missing X server or $DISPLAY".
- **On Linux a child of Electron keeps Electron's files**: a descriptor that is not close-on-exec
  passes to every process the main process starts, and Chromium's — its leveldb, its shared memory,
  its sockets — are not; macOS's spawn closes them all (`POSIX_SPAWN_CLOEXEC_DEFAULT`). The fake
  Runner's service, started by the application's `service install`, outlived Electron holding
  Playwright's connection, and every `app.close()` of a spec that paired waited for its timeout. The
  fake starts its service as launchd and systemd do, with nothing of who installed it
  (`DETACHED_START`, `e2e/vendors/fake-runner.mts`); the Runner's real service is started by the
  service manager, never by the application.
- **`install` forgets the person's variables.** It writes the service from the application's own
  (`ServiceInstallUtils.unitOf`, no name chosen): repairing a service that is there with it would drop
  `HTTPS_PROXY` and the others without a word. A service there is written again by `env` with nothing
  changed, which keeps them, and started by `start`, since `env` on a service stopped until start only
  writes it (`WRITE_AGAIN`).
- **A machine that lost its pairing reads as another machine to its own API**: the Runner's row is still
  paired there, so the approval is refused `409 RUNNER_ON_ANOTHER_MACHINE` and the person would be asked to
  move their sessions to the machine they are on. With this machine's own API the approval sends
  `replace: true` the first time (D205).
- **A Runner that comes online and ends within the minute, over and over, is neither repaired nor said
  failed**: each time it is online the failure is over, and the count starts again. The log says why it ends.
- **The staged API is started outside the repository, or it proves nothing**: inside the
  checkout, Node resolves `@tillerly/runner/protocol/*` through `apps/runner/package.json`'s exports and
  the root `node_modules`, which the installed application has neither of — so an API bundle whose
  protocol alias (the API's `bundle` script) is removed still starts there, and fails only from the DMG. The local stack
  copies `bundle/api` into the test's home under the system's temporary folder (`startLocalStack`); with
  the alias removed, `local-edition.spec.ts` fails on `Cannot find module`.
- **PostgreSQL's socket is one per user on macOS** (`getconf DARWIN_USER_TEMP_DIR`/`tillerly`): an end-to-end
  stack started with the real command would meet an installed Tillerly's. The bench says its host is
  Linux, as the API service's own tests do, so that the socket is in its home's `run/`.
- **`@napi-rs/keyring` is loaded with the main process's bundle** (`--packages=external`, a require at the
  top of the bundle): a machine with no keychain module for its platform does not start the application;
  N-API keeps it the same module under Electron and Node.
- **The package's specs compile as CommonJS**: `import.meta` in one is refused by the typecheck
  (TS1470) while Vitest runs it green; a spec finds the repository from `__dirname`, as
  `api-staging.spec.ts` does.
- **A build of both architectures on one machine has one architecture's keychain module**: npm installs
  `@napi-rs/keyring`'s binding for the machine's architecture alone, and the build packs the other's
  application all the same — an x64 DMG built on Apple silicon that never starts on an Intel Mac. The
  release fetches the other's first (`fetch-bindings.mjs`), and `afterPack` refuses an application
  without its own ([above](#the-installer-d181)); a contributor's `npm run package -- --arch x64` on
  Apple silicon runs `fetch-bindings.mjs --arch x64` before it.
- **Prisma's fetcher downloads into a folder that is there, or into nothing**: `download` of
  `@prisma/fetch-engine` checks that its target folder is writable and, the folder missing, returns
  without downloading and without an error. `stageSchemaEngine` makes the folder first, and stops the
  build when no engine was written (`fetchSchemaEngine`).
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
- **The application stays on Electron 44: on 45 a window dragged to another display goes back.** After
  a drag by its title bar to a second display, Electron 45 keeps the window's old place
  (`getBounds()`), so the green button or a double click on the title bar sends it back to the display it came
  from ([electron#55518](https://github.com/electron/electron/issues/55518), open and
  marked as waiting on Chromium). Only a real drag does it: a window moved by `setBounds` is right on both, so no
  test proves the fix. `tillerly-desktop.spec.ts` holds the major (`ELECTRON_MAJOR`); a later one is
  tried by hand on two displays first — drag, double click, green button.
- **safeStorage's synchronous calls are deprecated from Electron 45 on** ("isEncryptionAvailable is
  deprecated", printed in the app's log): `ElectronKeychain` uses `isAsyncEncryptionAvailable`,
  `encryptStringAsync` and `decryptStringAsync`, and `SignInTokenService` reads where the token is kept in
  its `onModuleInit`, which Nest awaits before the application starts.
- **A later start's `--url` reaches the running application a moment after**: the second Electron tells
  it through the single-instance lock and quits. The spec starts it again (`startAgain`) and waits for
  that Electron to have quit (`appsGiven`) before it pairs.
- **Nothing hands over the lock of one instance during Restart to update.** The application never
  releases it before it quits to install (`Desktop` has no `handOver` since it was found called by
  nothing), and Restart to update has not been tried on a signed build yet: if the new instance is
  refused there as a second one, the fix is written then, with its test.
- **The end-to-end tests shorten the repair's minute** with `--repair-after <ms>`, taken only by an
  application not installed, as `--update-feed` is: it must stay longer than a pairing takes, which is
  counted.

- **One command at a time.** `RunnerCommandsService.during` refuses a command while another runs
  (`RUNNER_APP_BUSY`, logged): the menu and the page offer none then, but a second click lands
  before the view that hides the button. Without it, two
  commands would run at once and the first to end would clear the other's phase.
- **Electron's lock of one instance is in its `userData`, which `HOME` does not move on macOS** (`~/Library/Application Support`, read from the account, not from the environment): an app started on another home and data folder — the end-to-end tests' — would find the member's own running app, hand it its `--url` (the test stack's address, as a control plane to pair with) and quit. `main.ts` sets `userData` to `<dataDir>/runner/electron` before asking for the lock: one app per data folder. An app of 0.4.1 or before keeps its lock in the old folder, so it and a later one started beside it do not see each other once.
- **A Runner killed ends nothing on its socket.** Its answer to `GET /watch` is closed, never ended:
  `HttpRunnerSocket` listens to `close`, or the app would keep the last state — Online, its sessions —
  for ever and never open the socket again
  ([`http-runner-socket.spec.ts`](../apps/desktop/test/app/http-runner-socket.spec.ts), over a
  real socket).
- **The tests' Runner's report is read from the standard output alone** (`CommandServiceCommands.reportOf`):
  mixed with the other, a warning of Node's (`NODE_EXTRA_CA_CERTS` not read, a deprecation) would be
  the last line, the report never read, and the application would stay Connecting with no word of why.
  The application installed reads its services in process (`ServiceCommandsService.report`), no output
  in between.
- **The Runner being paired is the application's child, started on its own**: `AppPairingService` stops it
  when the app shuts down, or Quit during a pairing would leave it running — and paired, once approved,
  outside the service.

- **The preload requires nothing but `electron`.** It runs in a sandbox, and its bundle takes what it
  imports whole: a constants file reaching `node:path` (through the service's constants) leaves the
  window blank — "Unable to load preload script" —, which no test in jsdom sees. Its channels live in
  `ipc.constants.ts`, which imports nothing;
  [`preload.spec.ts`](../apps/desktop/test/app/preload.spec.ts) holds both to it.
- **The login agent outlives its job**: loaded as a login loads it (`launchctl bootstrap gui/<uid>`
  of the agent the application wrote, the application quit first), launchd runs the binary on
  `desktop/main.js --login`, which opens the application with no window when the machine is paired.
  Untried: the menu bar's icon at login, and a login after a restart.
- **On macOS, Stop and Restart act on the service of the user**: Stop disables it and boots it out,
  Restart enables it and starts it again (a new pid); the login agent and the launcher are written at
  the application's start, the service left running and enabled. A Runner
  started by hand on the same `~/.tillerly` is the one the app shows on the socket ("Cannot reach … ·
  trying again", then Online once the service stops and leaves it the connection), as the gotcha
  below says.
- **`ELECTRON_RUN_AS_NODE` makes Electron a Node.** An editor's terminal or extension (VS Code's)
  may set it: Electron then runs the main process as plain Node, and `require('electron').app` is
  undefined. `npm run app` and `app:dev` start Electron with `env -u ELECTRON_RUN_AS_NODE`; so does a
  start by hand. The services' programs and the Runner it pairs are given it on purpose
  (`RUN_AS_NODE_VARIABLE`): they are the binary run as Node.
- **Electron downloads its binary the first time it is asked for, not at install.** Its package has
  no postinstall: `npm install` downloads nothing, and the first `npm run app -w @tillerly/desktop` of a
  checkout prints "Downloading Electron binary..." and waits (about 100 MB). Tillerly Desktop installed carries
  its own.
- **The application runs from its bundles only.** Its main process, in `bundle/desktop/`, finds its
  window (`../window`), the Runner (`../runner/main.js`), the API's supervisor (`api-service.js`
  beside it) and its icons (`../assets`) in the folder of its bundles: `npm run app -w
@tillerly/desktop` bundles and starts it.
- **The tests' Runner's commands are `service` or `api` and a verb.** `CommandServiceCommands` puts
  `service` or `api` in front of the verb it is given (`TEST_RUNNER_COMMANDS`); the e2e's fake Runner
  refuses a verb the services do not have.
- **The view keeps no flash.** A command's phase is cleared only after the service is read again,
  and a pairing turns `starting` as soon as its Runner is online: without both, the page would show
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
- **A line confirmed from a terminal shows in Confirmed commands late.** `tillerly-runner policy
confirm` writes the Runner's file from its own process; the Runner tells its socket at its next
  change only ([policies](policies.md#gotchas)).
- **The machine's state is announced by a region around its heading, never inside it**: a `role="status"`
  within the `h2` takes the heading's name away, for a screen reader and for `getByRole('heading', { name })`
  alike. The e2e reads it by `machineStateOf`.
- **The page is told a change before it is answered**: a variable just written is in the machine told while
  its call is still under way, so the dialog that adds it would call its own name taken (`takenNamesOf`).
- **A variable needs its name in the machine's settings besides its value in the service**: a session is
  given the names of the Runner's allowlist and those of the settings' `variables` alone, so a value written
  in the service by itself reaches no session.
- **A Linux with no notification daemon shows nothing**: `Notification.isSupported()` is false there,
  and `notify` returns.
- **The end-to-end tests film the window light unless a test lets the system's theme in.** Playwright's
  Electron emulates `prefers-color-scheme: light` by default, over `nativeTheme`: a test that sets the
  system's theme (`setSystemTheme`) starts the app with `launchFollowingSystem`, whose `colorScheme` is
  `null`.
- **A Linux service started at boot for a lingering user may give up on the keychain before anyone
  signs in.** A Secret Service the session bus cannot start by itself (KeePassXC's) is missing, not
  locked, until its person opens it: after `KEYCHAIN_MISSING_MS` the start fails (D211), and the
  triages wait for **Try again**. GNOME Keyring is started by the bus, and is only locked.
- **For those 30 s the window says the keychain is locked**: `start-waiting.json` names the keychain,
  not why it cannot be read, so a machine with none reads "Waiting for your keychain… Unlock it" until
  the failed start says what to install.

- **An unsigned Apple silicon build, downloaded, is "damaged"**: macOS refuses an arm64 application
  in quarantine whose signature is the linker's alone, while the Intel build of the same release opens
  under Rosetta — so the slow one is the one that works. A release is signed, or not built (`--release`,
  D233); a build of one's own is opened with `xattr -dr com.apple.quarantine`.
- **The release's secrets are repository secrets, not variables**: the workflow reads `secrets.*`; a
  variable of the same name builds an unsigned release, which only `--release` stops (0.1.1 was
  built so).

## Against the standards

- **With another control plane, a Runner that ends at each start still reads "Connecting…" for ever**:
  `AppViewUtils.servicePhaseOf` says connecting of any service enabled with no Runner on its socket, and
  only this machine's own API has the repair (D205) → the same failure said there, once the service is
  hosted.
- **The shell's files and classes still say runner-app** (D200): the main process moved to
  `apps/desktop/src/app/` with its names — `RunnerAppModule`, `runner-app.constants.ts`,
  `runner-app.interface.ts`, `runner-app.errors.ts`, the window's channels `runner-app:*`, the login
  items' `tillerly.runner-app` and `Tillerly Runner.app` —, a rename left for a mechanical step of its
  own.
- **Its generic code is a copy of the Runner's** (D96, D200): `src/common/`, `src/config/` and
  `src/control-plane/` (`RunnerConfig`, `RunnerCredentialsUtils`, `SseParserUtils`,
  `RunnerConsoleLogger`…), trimmed to what it calls and tested beside it — each package's own copy, by
  rule, so a fix in one is made in the other by hand.
- **This machine's API, what is left**: `LocalApiService` keeps the steps asked at this
  start in memory (`taken`: install and restart once each), rebuilt at the next; its health check's
  `.catch` reads an API not answering as not ready (logged at debug). **Try again on an application
  moved** starts the API's service on its old program; the next start of the application installs it
  again. The bench imports the desktop's build (`createRequire`, its types from the sources): Node
  strips no decorators. **The API answering on the kept port is not proven to be this machine's**: another
  local user listening there while the API is down would be sent the local secret (it takes a second
  local user and a race) — the API proving it holds the secret first is a change of the local
  sign-in's route, a decision to ask.

- **The installer's staging is a script, not a module**: `api-staging.mjs` decides by platform with `if`s and tables in plain JavaScript, as `package-config.mjs` does; its Prisma CLI's parts are what `migrate deploy` loads on Prisma 7.10 — a Prisma upgrade may load more, which `api-staging.spec.ts` (the staged CLI run on a real PostgreSQL) shows before a release does. Linux's schema engine is the build machine's OpenSSL's target.
- **The scripts' declaration files are read by no lint rule**: `package-config.d.mts`, `api-staging.d.mts`
  and `native-bindings.d.mts`, which type the `.mjs` scripts for their specs, match none of
  `eslint.config.mjs`'s globs (ESLint: "File ignored because no matching configuration was supplied");
  only the package's typecheck reads them, through the specs that import the scripts.
- **The shell's edges branch** (D180): `ElectronDesktop.openDashboard` (a window open or not),
  `handle`'s refusal, `ElectronKeychain.backend` — adapters at the edge, where the rule allows it —;
  `AppNotificationsService.shown` writes a notification's shape in a service, a mapper's job → a
  method of `AppWordsUtils` or a mapper of its own when the view of a notification grows.
- **`ApprovalAnswer.text` is read twice** (the 409's schema, the refusal's): each a `JsonUtils.parseText`
  of its own schema, cheap and once per approval.

- The confirmation's window is tested by the e2e (`runner-app.spec.ts`) and the main process's units: no
  test of its components in jsdom, as `apps/web` has.
- `AppViewService` builds the view in its constructor from the subjects of what it reads (the mutes,
  D161, the pause, D204, and the readiness, D205, among them): a subscription a constructor starts, ended at shutdown.
- **A job answered elsewhere closes without saying so** (D160): a job the Runner no longer lists (the
  session ended meanwhile) closes with no line; an answer not taken while the job still waits is said
  and offered again → a line of the window's state for a job gone.
## Tests

Tillerly Desktop's own specs run in its package (`apps/desktop/test/`, Vitest, `npm test -w @tillerly/desktop`): the main process's (`test/app/`) over its ports kept in memory, a real Unix socket or a local HTTP server — the services' commands in process (`in-process-service-commands.spec.ts`) and the tests' Runner's (`command-service-commands.spec.ts`, `test-runner.spec.ts`) among them —, the services and the API's supervisor (`test/service/`), the installer's staging (`test/packaging/`) and its copies of the generic code (`test/common/`, `test/config/`, `test/control-plane/`); the application whole runs through Electron in the end-to-end tests against the stack's API (`runner-app.spec.ts`, `tillerly-desktop.spec.ts`, `local-edition.spec.ts`, `npm run e2e`) — the 426's screen against a stand-in of the fake vendors, the stack's API having no minimum. `runner-app.spec.ts` drives Settings › This machine in the application's window (`machineOf`) and the confirmation's own (`confirmationOf`); the Runner and its services there are the fake Runner the tests name (`TILLERLY_TEST_RUNNER_NODE`, `TILLERLY_TEST_RUNNER_SCRIPT`, [above](#what-it-is)), started again with `--url` by `startAgain`.

Beside them: the contract's notification mutes in [`notification-mutes-schema.spec.ts`](../apps/api/test/notifications/notification-mutes-schema.spec.ts) — a Permission request, the summary or an unknown kind among the mutes refused, a kind twice kept once, a notification with no count read as null, a count of 0 refused —; and the isolation audit tries the three doors of the notifications too, the mutes each party's own ([tenancy](tenancy.md#the-doors)).

Every spec, what it proves and its describes: [generated/desktop.md](generated/desktop.md#tests).
