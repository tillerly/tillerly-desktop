# Admin app

> **Owns** `apps/admin`, the control panel's application (D178): a private Vite + React app for the super admin, served under `/admin` at the dashboard's origin — its entry, providers and router (basename `/admin`), its frame (`PanelShell`, `PanelFrame`, its header's pages), its sign-in page and header menu, its HTTP module (its one `fetch`), its words, its copies of the dashboard's people pieces, a block's text over the package's editor engine, its tests' setup and mocks, and how it is served in development, in the end-to-end stack and online. The pages themselves — the organizations, a registry, the built-in prompt blocks — are [teams](teams.md#the-control-panel)'.
> **Depends on** [design-system](design-system.md) (`@tillerly/ui`), [teams](teams.md) (its pages, and the features it copies), [tenancy](tenancy.md) (`/api/platform`, `/api/me`, the sign-in), [app-shell](app-shell.md) (the frame it was cut from), [build-and-tooling](build-and-tooling.md).
> **Depended on by** [teams](teams.md).

The control panel is not a frame of the dashboard (D116's `/platform` is gone). D171 leaves the browser to the super admin alone, and keeps the panel out of the open client: D178 makes it an application of its own, `@tillerly/admin`, private, built from the interface's package `@tillerly/ui` ([design-system](design-system.md#the-interfaces-package-d178)). It imports, of the other packages, only `@tillerly/ui/*`, the API's contracts as `@tillerly/contracts/*` (an alias of `apps/api/src`, the name the dashboard's are given by D177) and the Runner's protocol — `npm run boundaries` refuses anything else, the dashboard first ([build-and-tooling](build-and-tooling.md#the-package-boundaries-check)). What it reaches through `@tillerly/contracts/*` is held to the contracts' closure as the dashboard's is — a module's validators, types, interface, errors or constants, importing zod, the protocol and other contracts only —, and is never exported: `npm run contracts:export` writes what the dashboard and the end-to-end tests reach, never the contracts of `/api/platform` that only the panel reads ([build-and-tooling](build-and-tooling.md#the-contracts-d177)). The dashboard never imports it either.

## Served under /admin

**The same origin as the dashboard**: the panel's calls of `/api` are the dashboard's origin's, so the sign-in's cookie, the API's local access policy (`apps/api/src/common/local-access.ts`: a write's `Origin` must be the dashboard's) and the platform's routes answer it unchanged, with no CORS. The app is built with Vite's `base: '/admin/'` ([`vite.config.ts`](../apps/admin/vite.config.ts), `ADMIN_BASE`, made from `PANEL_BASENAME` of [`lib/pages/paths.ts`](../apps/admin/src/lib/pages/paths.ts)), its router's basename `/admin` (`PANEL_BASENAME`), and it listens on `127.0.0.1` only (`ADMIN_HOST`), on `TILLERLY_ADMIN_PORT` (5174 by default).

```mermaid
flowchart LR
  B["Browser<br/>one origin"]
  subgraph dev["npm run dev"]
    WD["dashboard's Vite :5173<br/>adminRoot: /admin → /admin/"]
    AD["admin's Vite :5174<br/>base /admin/, 127.0.0.1"]
    API1["API :4100"]
  end
  subgraph e2e["npm run e2e (.stack/)"]
    WP["dashboard's preview :4192"]
    AP["admin's preview :4194<br/>.stack/admin, base /admin/"]
    API2["API :4191"]
  end
  subgraph online["online"]
    PX["the proxy at TILLERLY_PUBLIC_URL"]
    AF["apps/admin/dist<br/>(served at /admin/)"]
    WF["apps/web/dist"]
    API3["API 127.0.0.1:4100"]
  end
  B -->|"/admin/*, its HMR socket too"| WD --> AD
  B -->|/api| WD --> API1
  B -->|"/admin/*"| WP --> AP
  WP -->|/api| API2
  B -->|"/admin/*"| PX --> AF
  PX -->|/api, /mcp| API3
  PX -->|"anything else"| WF
```

- **In development**, `npm run dev` starts the panel's Vite beside the dashboard's (`concurrently`, the `admin` process); the dashboard's Vite forwards `^/admin(/|$)` to it (`proxy`, its WebSocket too: the panel's hot reload reaches the browser through the dashboard's port), the browser's `Host` kept as for `/api`. `/admin` without its slash — what the panel's router writes for the organizations, and what a person types — is sent on to `/admin/` by the dashboard's `adminRoot` plugin, since the panel's Vite answers only under its base. Open http://localhost:5173/admin.
- **In the end-to-end stack** ([testing](testing.md#the-end-to-end-tests)), `global-setup.ts` builds the panel into `e2e/.stack/admin` and serves it with `vite preview` on 4194 (`PORTS.admin`), behind the dashboard's preview, which forwards `/admin` the same way; the stack waits for it (`ADMIN_URL`).
- **Online**, the proxy serves `apps/admin/dist` at `/admin/`, as it serves the dashboard's files at `/` (README, "Online, behind a proxy"). The tag `web-v*` releases it with the dashboard: `test-web` typechecks and tests it too, `deploy-web` builds it and ships its `dist` to `$TILLERLY_WEB_ROOT/admin` ([build-and-tooling](build-and-tooling.md#the-releases-d126)).

## The frame

[`main.tsx`](../apps/admin/src/app/main.tsx) imports the panel's i18n and the package's theme (`@tillerly/ui/global.css`), then [`Providers`](../apps/admin/src/app/Providers.tsx) — next-themes, the query client ([`query-client.ts`](../apps/admin/src/app/query-client.ts): the dashboard's policy, who is asking read again on a refusal `NOT_SIGNED_IN`), `ErrorSentenceContext` given the panel's [`errorSentence`](../apps/admin/src/lib/http/error-sentence.ts), tooltips and toasts — and [`Router`](../apps/admin/src/app/Router.tsx): `PAGES` of [`pages.ts`](../apps/admin/src/app/pages.ts) (the sign-in `outside`, the organizations, a registry and Prompt blocks in the `panel`), descriptors of [`lib/pages/page.ts`](../apps/admin/src/lib/pages/page.ts) (`pageOf`, `parsedPageOf`, written field by field), each mounted by `PageRoute`, its parameters parsed once (`platformOrganizationRouteSchema`), one Page not found (`PanelNotFound`, the frame's `*` and a registry whose id does not parse), which shows the address whole, the base with it (`useHref`), and leads back to the organizations.

[`PanelShell`](../apps/admin/src/app/shell/PanelShell.tsx) reads who is asking (`useMe`, `panelAccessOf` of the panel's `members` feature) and draws, from a table (`PANEL_OF`), one thing per answer:

```mermaid
stateDiagram-v2
  [*] --> pending: GET /api/me
  pending --> superAdmin: MeView.superAdmin
  pending --> member: anyone else signed in
  pending --> signedOut: 401 NOT_SIGNED_IN
  pending --> failed: any other failure
  superAdmin --> PanelFrame: the header, the page
  member --> ToDashboard: the whole page to / (replaceWholePage)
  signedOut --> ToSignIn: /admin/sign-in, told to come back
  failed --> MeNotReadPage: Try again refetches
  ToSignIn --> pending: signed in
```

[`PanelFrame`](../apps/admin/src/app/shell/PanelFrame.tsx): a header of 52 px — [`ProductMark`](../apps/admin/src/app/shell/ProductMark.tsx) (*Tillerly*, *Control panel*), linking the organizations; [`PanelNav`](../apps/admin/src/app/shell/PanelNav.tsx), *Control panel pages*, the `panel` pages of `PAGES` that have an entry (`PANEL_NAV` of [`nav.ts`](../apps/admin/src/app/shell/nav.ts)), the one the address is under `aria-current` (`activeEntryOf`, the deepest: the organizations hold every address, Prompt blocks its own); [`ModeToggle`](../apps/admin/src/app/shell/ModeToggle.tsx); the person's [`HeaderAccountMenu`](../apps/admin/src/features/sign-in/components/HeaderAccountMenu.tsx) (**Change password**, **Sign out** to the panel's sign-in) — then the page. The window is titled *Tillerly · Control panel* ([`index.html`](../apps/admin/index.html)); the theme is next-themes' at the origin, shared with the dashboard, set before the first paint by [`public/theme.js`](../apps/admin/public/theme.js).

**Its sign-in page** (`/admin/sign-in`, [`SignInPage`](../apps/admin/src/features/sign-in/components/SignInPage.tsx)) is the dashboard's form in the operator's words — *The control panel, for the super admins of the platform.*; a forgotten password is another super admin's link to give —; signed in, back to the panel's page asked (`nextPathOf`). A super admin who signs in on the dashboard, or sets their password by a link (the dashboard's `/password`: the API writes the dashboard's address into every link), is sent to `/admin/` by the dashboard ([app-shell](app-shell.md#a-super-admin-in-the-dashboard)).

## Its copies

**A copy of what it uses**, left to diverge on purpose — what the operator needs, not the dashboard's features whole:

| Copy | Of the dashboard's | What it keeps |
| --- | --- | --- |
| [`features/members/`](../apps/admin/src/features/members/) | `members` | who is asking (`useMe`, `meKeys`), `panelAccessOf` (`PanelAccess`: `superAdmin`, `member`, `pending`, `signedOut`, `failed`), `isSignedOut`, the role words (`ORGANIZATION_ROLE`, `TEAM_ROLE`), `MeNotReadPage` (its own file, its failure `Error \| null`) |
| [`features/sign-in/`](../apps/admin/src/features/sign-in/) | `sign-in` | the sign-in page and its form, `nextPathOf`, `useSignOutToSignIn`, `HeaderAccountMenu` (the dashboard's `PersonMenu` folded into it) |
| [`features/passwords/`](../apps/admin/src/features/passwords/) | `passwords` | `ChangePasswordDialog` (`changePasswordValuesOf`), `PasswordLinkDialog` and `PasswordLinkMaking`; no password link's page |
| [`features/invitations/`](../apps/admin/src/features/invitations/) | `invitations` | `InvitationCells`, `InvitationActions`, `InviteReady`, `INVITATION_COLUMNS`, `INVITATION_DAYS` (`invitation-days.ts`), `intoOf`, `inviterOf` (gone from the dashboard, where only the panel used them) |
| [`features/prompt-text/`](../apps/admin/src/features/prompt-text/) | `prompts` (a block's text) | what is the panel's own around the package's editor engine: `BlockTextEditor` over `blockExtensionsOf` and `placeholdersEffectOf` of `@tillerly/ui`, the placeholders a block's actors fill and their words, made a `PlaceholderSpec` ([`placeholders.ts`](../apps/admin/src/features/prompt-text/placeholders.ts): `KnownPlaceholders`, `blockPlaceholdersOf`, `meaningOf`, `placeholderSpecOf`), the actors' words ([`actors.ts`](../apps/admin/src/features/prompt-text/actors.ts)) |
| [`lib/`](../apps/admin/src/lib/) | `lib` | `http/client.ts` (its one `fetch`, `ApiError`, `http` without `put`), `http/error-sentence.ts`, `form/` (`parseWith` of a flat body, `optionOf`, `focusFirstInvalid`, `useSchemaForm`'s `onSubmit`, `maxLengthOf` of a `StringMaxLength`), `query/` (`useWrite` — its invalidations and what a refusal makes stale —, `useChangeOfPerson`, `SLOW_MS` alone), `clipboard/`, `pages/` (`page.ts`, written field by field, `paths.ts`, `route-params.ts`, `whole-page.ts`), `i18n/` — trimmed to what the panel calls |
| [`lib/i18n/en/`](../apps/admin/src/lib/i18n/en/) | the bundles | `platform` (moved whole), `shell`, `members`, `signIn`, `passwords`, `invitations`, `prompts`, `errors`, `common` — the words the panel shows, `CONTEXT.md`'s, plus the package's `ui` |

**One `fetch` per application** (CLAUDE.md §5, D178): the panel's is in [`lib/http/client.ts`](../apps/admin/src/lib/http/client.ts), the dashboard's in its own.

## Where it lives

| File | Role |
| --- | --- |
| [`apps/admin/package.json`](../apps/admin/package.json), [`tsconfig.json`](../apps/admin/tsconfig.json), [`vite.config.ts`](../apps/admin/vite.config.ts), [`vitest.config.ts`](../apps/admin/vitest.config.ts) | `@tillerly/admin`, private: its dependencies at the dashboard's versions, `@tillerly/ui` and `sonner` (its toasts) among them; its aliases (`@/`, `@tillerly/contracts/*`, `@tillerly/runner/protocol/*`, `@tillerly/ui/*`); `base: '/admin/'`, 127.0.0.1, `TILLERLY_ADMIN_PORT`; jsdom at `http://localhost:5173/admin/`, half the machine's cores and 15 s a test ([`scripts/vitest-shared.mjs`](../scripts/vitest-shared.mjs), [testing](testing.md)) |
| [`apps/admin/index.html`](../apps/admin/index.html), [`apps/admin/public/`](../apps/admin/public/) | the entry, the title, the icons and `theme.js` |
| [`apps/admin/src/app/`](../apps/admin/src/app/) | `main.tsx`, `Providers.tsx`, `query-client.ts`, `Router.tsx`, `pages.ts`; `routes/` (`PageRoute`, `PanelNotFound`, `NotFoundPage`, `way-home.ts`: `PANEL_HOME`); `shell/` (`PanelShell`, `PanelFrame`, `PanelNav`, `nav.ts`, `ToDashboard`, `ProductMark`, `ModeToggle`, `themes.ts`) |
| [`apps/admin/src/features/`](../apps/admin/src/features/) | `platform/` (the pages, [teams](teams.md#the-control-panel)) and the copies above |
| [`apps/admin/src/lib/`](../apps/admin/src/lib/) | the copies above |
| [`apps/admin/src/test/`](../apps/admin/src/test/), [`apps/admin/src/mocks/`](../apps/admin/src/mocks/) | `setup.ts` (MSW, the zone, what jsdom lacks), `render.tsx` (`renderPage`, `renderRoutes`, with the panel's `ErrorSentenceContext`); `handlers.ts` (`apiUrl`, `get`, `refusal`), `server.ts`, `fixtures/` (`members.ts`, `invitations.ts`, `platform.ts`) |
| [`apps/web/vite.config.ts`](../apps/web/vite.config.ts) | the dashboard's forwarding of `/admin` and `adminRoot` (owned by [build-and-tooling](build-and-tooling.md#vite)) |

## Gotchas

- **A second reader of a failed read with no data reads it again.** TanStack Query sets a query with no data back to `pending` when a new observer mounts on its failure: a `MeNotReadPage` that called `useMe` itself would mount, read again, unmount on `pending`, mount on the failure… for ever. `PanelShell` reads who is asking once and hands the read down (`PANEL_OF` of render functions). The dashboard's `WhoIsAsking` does the same.
- **A narrow window scrolls the header's pages.** A header whose pages do not scroll runs them under the theme and the person's name at 390 px: `PanelNav` scrolls inside the header (`overflow-x-auto`, `no-scrollbar`, its links `shrink-0`) and the right side never shrinks; `platform.spec.ts` measures it.
- **`localhost` may be IPv6 alone.** Vite's default host is `localhost`, which macOS answers on `::1`: the dashboard's proxy, aiming at `127.0.0.1`, is refused. The panel listens on `127.0.0.1` explicitly.
- **The panel's Vite answers only under `/admin/`.** `/admin` alone is a 404 there; the dashboard's `adminRoot` redirects it, in development and in the stack's preview. Online, the proxy must do the same (README).
- **A link is written without the base.** The router's basename adds `/admin`: `organizationPath` is `/organizations/<id>`, and a test's memory router (no basename) reads it so.
- **The API writes the dashboard's address into its links.** A super admin's password link opens the dashboard's `/password`, which sends them on to the panel once signed in: no route of the API changed (D178).

## Against the standards

- **The header's menu reads who is asking again** — `HeaderAccountMenu` calls `useMe` under `Async`, though `PanelShell` drew the frame only once a super admin was read; it cannot loop (there is data), but it re-checks what the shell guaranteed (react-frontend, the no-ternary rule) → `PANEL_OF.superAdmin` hands the `MeView` to `PanelFrame` and on to the menu.
- **The placeholders' domain is written twice** — `KnownPlaceholders`, `isKnown`, `meaningOf` and `placeholderSpecOf` in the panel's `features/prompt-text` and in the dashboard's Studio, both over the API's contract, which the package may not import → one owner once the dashboard and the panel live in repositories apart, or a contract-side helper.

## Tests

- [`PanelShell.test.tsx`](../apps/admin/src/app/shell/PanelShell.test.tsx): a super admin lands on the organizations in the frame; an address of nothing is Page not found in the frame, with the way back; a member has the whole page sent to the dashboard (`replaceWholePage` mocked) and no panel drawn; who is asking not readable said, **Try again** reading it again; nobody signed in sent to the sign-in, told to come back; **Prompt blocks** from the header, marked; the super admin's menu: Change password, the focus back on the menu, and Sign out to the sign-in page.
- [`nav.test.ts`](../apps/admin/src/app/shell/nav.test.ts): the header's pages in order, and the entry marked the deepest that holds the address.
- [`SignInPage.test.tsx`](../apps/admin/src/features/sign-in/components/SignInPage.test.tsx), [`rules.test.ts`](../apps/admin/src/features/sign-in/rules.test.ts): the panel's sign-in in its own words, back to the page asked.
- The copies' rules, without a DOM: [`members/rules.test.ts`](../apps/admin/src/features/members/rules.test.ts) (`panelAccessOf` for each answer, `isSignedOut`), [`invitations/rules.test.ts`](../apps/admin/src/features/invitations/rules.test.ts) (`intoOf`, `inviterOf`, `INVITATION_DAYS`), [`passwords/rules.test.ts`](../apps/admin/src/features/passwords/rules.test.ts) (`changePasswordValuesOf`, `parseChangePassword`, `PASSWORD_LINK_HOURS`), [`prompt-text/rules.test.ts`](../apps/admin/src/features/prompt-text/rules.test.ts) (the actors' words, `placeholderSpecOf`), [`form.test.ts`](../apps/admin/src/lib/form/form.test.ts), [`error-sentence.test.ts`](../apps/admin/src/lib/http/error-sentence.test.ts), [`clipboard.test.ts`](../apps/admin/src/lib/clipboard/clipboard.test.ts), [`page.test.tsx`](../apps/admin/src/lib/pages/page.test.tsx).
- The pages' tests are [teams](teams.md#tests)'; end to end, [`platform.spec.ts`](../e2e/tests/platform.spec.ts) and [`platform-prompt-blocks.spec.ts`](../e2e/tests/platform-prompt-blocks.spec.ts) drive the panel under `/admin` behind the dashboard's preview.
