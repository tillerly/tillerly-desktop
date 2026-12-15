# App shell

> What it owns, what it depends on and what depends on it, where it lives and its tests are generated from graph.json and the code: [generated/app-shell.md](generated/app-shell.md) (D190).

The shell is what the member sees around every page of the [dashboard](../CONTEXT.md#dashboard): the logo and the organization, the sidebar's entries — Work (the home), Builder, Plans, Triage, …, Settings, whose sections are the pages of what is set once (the order of D138) —, the member's Runner, what blocks the agents right now, and how many human actions wait. It belongs to no bounded context; it reads them through their barrels (the alerts of [overview](overview.md), the open human actions of Delivery, who is asking from the members of [teams](teams.md), the member's Runner for its line, and, for the checklist of Settings, the member's Runner, the harnesses, the settings and the projects of [runner](runner.md), [harness](harness.md) and [workspace](workspace.md)). It lives in [`app/`](../apps/web/src/app/), the one folder nothing else imports ([web-architecture](web-architecture.md)).

## Entry and providers

[`index.html`](../apps/web/index.html) has one `#root`, loads `/src/app/main.tsx` as a module, and declares the icons, the manifest, `theme-color` per colour scheme (`#ffffff` light, `#111315` dark: the background of each theme, D148) and the title *Tillerly*, the same for every page; and loads [`public/theme.js`](../apps/web/public/theme.js) before anything else, a classic script that sets the theme's class and `color-scheme` on `<html>` before the first paint (below).

[`main.tsx`](../apps/web/src/app/main.tsx) imports [`lib/i18n/i18n.ts`](../apps/web/src/lib/i18n/i18n.ts) (which initialises i18next synchronously: the first render has its words, [design-system](design-system.md#words-i18next)) and [`ui/global.css`](../packages/ui/src/global.css), then renders, only if `#root` exists:

```
StrictMode
└─ Providers                     app/Providers.tsx
   └─ Themed (@tillerly/ui)     next-themes' ThemeProvider: attribute="class", defaultTheme="system",
      │                            enableSystem, disableTransitionOnChange,
      │                            scriptProps={{ type: 'application/json' }}
      └─ QueryClientProvider       client = useState(createQueryClient) (server-state)
         └─ TooltipProvider        (vendored: delayDuration 0)
            ├─ StartGate           this machine's API started (desktop)
            │  └─ UpdateGate       the update Tillerly Desktop must make
            │     └─ Router        app/Router.tsx
            └─ Toaster             sonner, themed by useTheme()
```

**The gates.** In Tillerly Desktop, `StartGate` ([desktop](desktop.md#this-machines-api)) stands
in place of every page while this machine's API starts or once its start failed — no page asks the API
before its start is known —; then `UpdateGate`, under the minimum version. In a browser both let the
pages through.

**The next-themes script.** next-themes renders an inline `<script>` that sets the theme class before the first paint, for server rendering. In this client-rendered app React inserts that script and the browser never runs it, and React 19 warns about a `<script>` it renders. `scriptProps={{ type: 'application/json' }}` makes it a data block: no execution, no warning (the comment in [`Themed.tsx`](../packages/ui/src/templates/Themed.tsx) says so). Its work is done instead by [`public/theme.js`](../apps/web/public/theme.js), loaded by `index.html` before the module: it reads what next-themes stores (`localStorage` `theme`: `light`, `dark` or `system`, system by default, a refused storage read as none) and sets the class and `color-scheme` next-themes would, so a page opened in the dark theme never flashes white before React mounts (`sign-in.spec.ts` opens a page with the dashboard's scripts held back and reads its theme); next-themes then owns the class.

**The theme.** [`Themed`](../packages/ui/src/templates/Themed.tsx), the interface's package's — the control panel and This machine's window of Tillerly Desktop wear the same ([desktop](desktop.md#the-window)) —: `attribute="class"` puts `light` or `dark` on `<html>`; [`global.css`](../packages/ui/src/global.css) keys `dark:` on `.dark` ([design-system](design-system.md)). `defaultTheme="system"` with `enableSystem` follows the OS until the human picks, as CONTEXT.md decides. next-themes keeps the choice in `localStorage` under its default key (no `storageKey` is set). `disableTransitionOnChange` suspends CSS transitions while the class changes.

**The Toaster** ([`ui/atoms/sonner.tsx`](../packages/ui/src/atoms/sonner.tsx), vendored) passes `useTheme().theme` to sonner (including `system`), uses the Lucide icons and the popover colours. Many writes confirm with `toast.success(...)` (a triage or a ticket's session queued, a ticket started, resumed or cancelled on the Builder, a Reassign, a project, a schedule or a plan's settings saved, an import, an invitation copied or revoked, a team made or changed); a failure is never a toast, it is the `ErrorNotice` beside the control ([server-state](server-state.md)).

## Routes

**One list of pages.** Each feature's barrel exports the descriptors of its pages (`WORK_PAGE`, `PLAN_PAGE`, `TEAMS_PAGE`…, written in its `pages.tsx` with `pageOf` or `parsedPageOf` of [`lib/pages/page.ts`](../apps/web/src/lib/pages/page.ts)): its path (from the feature's file of `lib/pages/paths/`, D198), its place — `outside` the frame, a page of the `frame`, or a section of `settings` (the control panel's pages are [admin](admin.md)'s, D178) —, its entry in the sidebar (`nav`: a `shell:nav.*` key, an icon, a badge) or among the sections of Settings (`section`: a `shell:settings.*` key), and what renders there, called when the route matches, never at module load (a function for every page, since `parsedPageOf`'s parses the URL's parameters first, [web-architecture](web-architecture.md)). [`app/pages.ts`](../apps/web/src/app/pages.ts) lists every descriptor once, in the order the frame offers them: the router mounts each at its place, the sidebar offers the pages of the frame that have an entry and then Settings, and Settings links its sections in the list's order — so a page cannot be routed and not offered, or offered and not routed.

```mermaid
flowchart LR
  subgraph features["each feature's barrel"]
    desc["pages.tsx<br/>WORK_PAGE · PLAN_PAGE · TEAMS_PAGE …<br/>{ path, place, nav? , section?, render }"]
  end
  pages["app/pages.ts<br/>PAGES, in order"]
  router["Router.tsx<br/>pagesIn(place) → PageRoute"]
  nav["shell/nav.ts<br/>NAV: the frame's entries, then Settings"]
  sections["settings/sections.ts<br/>SETTINGS_SECTIONS"]
  desc --> pages
  pages --> router
  pages --> nav
  pages --> sections
```

[`Router.tsx`](../apps/web/src/app/Router.tsx) builds one `createBrowserRouter` at module level: the `outside` pages — `/sign-in`, `/join` and `/password` ([teams](teams.md)): the person who signs in is nobody yet, the one who opens an invitation's link may be of no organization, and the one who opens a password link signs in by it — and a path-less route rendering [`AppShell`](../apps/web/src/app/shell/AppShell.tsx), whose children are the root's redirect, the `frame` pages, Settings with the `settings` pages, and `*`. Each page is mounted as a [`PageRoute`](../apps/web/src/app/routes/PageRoute.tsx), which renders the descriptor for `useParams()`. A path is written once, in the feature's file of [`lib/pages/paths/`](../apps/web/src/lib/pages/paths/) (D198; the root and Settings, which no feature owns, in [`frame.ts`](../apps/web/src/lib/pages/paths/frame.ts): `ROOT_PATH`, and `SETTINGS_PATH`, the API's `ALERT_LINKS.settings`), and the router, the sidebar and every link read it. No loader, no action, no `errorElement`, no lazy route.

| Route | Component | Node |
| --- | --- | --- |
| `/` | `HomeRedirect`: a `Navigate` to `HOME_OF[access]`, replacing the entry — `/work` from a team, Settings › Teams from none (D51) | |
| `/work` | `WorkPage` | [delivery](delivery.md) |
| `/triage` | `TriagePage`, the newest triage beside the projects | [triage](triage.md) |
| `/triage/:id` | `parsedPageOf` (`idRouteSchema`) → `TriagePage id`, the triage chosen | [triage](triage.md) |
| `/builder` | `BuilderPage` (to the first ticket that needs the member, `replace`) | [builder](builder.md) |
| `/builder/start` | `BuilderStartPage`, no ticket chosen (ranked before `/builder/:id`: a fixed segment wins) | [builder](builder.md) |
| `/builder/start/:key` | `parsedPageOf` (the protocol's `ticketKeySchema`) → `BuilderStartPage ticketKey`, the ticket chosen | [builder](builder.md) |
| `/builder/:id` | `parsedPageOf` (`idRouteSchema`) → `BuilderTicketPage id` | [builder](builder.md) |
| `/plans` | `PlansPage`: goes to the first plan that needs the member | [plans](plans.md) |
| `/plans/new` | `NewPlanPage`, ranked before `/plans/:id` by the router | [plans](plans.md) |
| `/plans/:id` | `parsedPageOf` (`idRouteSchema`) → `PlanPage id` | [plans](plans.md), [plan-publishing-and-implementation](plan-publishing-and-implementation.md) |
| `/runs/:id` | `parsedPageOf` (`idRouteSchema`) → `RunPage id` | [runs](runs.md) |
| `/settings` | `SettingsLayout`, its index `FirstSectionRedirect`: a `Navigate` to `firstSectionOf(access)` (`/settings/projects`, or `/settings/teams` from no team) | below |
| `/settings/projects` | `FirstProjectRedirect`: to the first project (`replace`), else `ProjectsPage` with none | [workspace](workspace.md) |
| `/settings/projects/:id` | `parsedPageOf` (`idRouteSchema`) → `ProjectsPage id`, the project chosen; not a section of its own | [workspace](workspace.md) |
| `/settings/connectors` | `FirstConnectorRedirect`: to the first connector that blocks runs, else the first (`replace`), else `ConnectorsPage` with none | [connectors](connectors.md) |
| `/settings/connectors/:id` | `parsedPageOf` (`idRouteSchema`) → `ConnectorsPage id`, the connector chosen; not a section of its own | [connectors](connectors.md) |
| `/settings/runner` | `RunnerPage`, no worktree chosen — no redirect: the worktrees come from the Runner, late or never | [runner](runner.md) |
| `/settings/runner/worktrees/:id` | `parsedPageOf` (`worktreeRouteSchema`: the protocol's `worktreeIdSchema`) → `RunnerPage worktreeId`, the worktree chosen; the same component as the section's, so choosing one keeps the page mounted; not a section of its own | [runner](runner.md) |
| `/settings/harness` | `HarnessPage` | [harness](harness.md) |
| `/settings/teams` | `TeamsPage`, no member chosen: the first the list shows | [teams](teams.md) |
| `/settings/teams/members/:id` | `parsedPageOf` (`idRouteSchema`) → `TeamsPage memberId`, the member chosen; the same component as the section's, `TeamsPage memberId={null}`, so choosing one keeps the page mounted; not a section of its own, reached by a member of no team too (`REACHES`: under the teams' path) | [teams](teams.md) |
| `/sign-in` (outside the shell) | `SignInPage` | [teams](teams.md#sign-in), its API [tenancy](tenancy.md#signing-in) |
| `/join` (outside the shell) | `JoinPage` | [teams](teams.md) |
| `/password` (outside the shell) | `PasswordLinkPage` | [teams](teams.md#password), its API [tenancy](tenancy.md#password-links) |
| `/admin`, `/admin/*` | not the dashboard's: Vite forwards them to the control panel's own server ([admin](admin.md#served-under-admin)), before the router | [admin](admin.md) |
| `*` | `MembersNotFound`: `NotFoundPage` with the way back to the member's home | |

The pages under `/settings` are children of `SettingsLayout`, written with their full paths (react-router accepts an absolute child path that starts with its parent's). The paths of the projects, connectors and harness pages are the API's `ALERT_LINKS` ([overview](overview.md)), read by each feature's file of `lib/pages/paths/`, so an alert's **Fix it** and the router cannot disagree; the Runner's is the API's `RUNNER_SETTINGS_PATH` (the link a Runner prints, [runner](runner.md)), `/join` the API's `JOIN_PATH` (the link an invitation carries), the work's the API's `ALERT_LINKS.work`, and the teams' `TEAMS_PATH`, built from `SETTINGS_PATH` (`lib/pages/paths/teams.ts`).

**Parameters are parsed once, at the route** (decision row "A URL the dashboard does not know answers \"Page not found\"", [CONTEXT.md](../CONTEXT.md#decisions)). A descriptor made by `parsedPageOf` runs a zod schema on the URL's parameters and renders the page with the typed result, or nothing when they do not parse, which [`PageRoute`](../apps/web/src/app/routes/PageRoute.tsx) answers with the Page not found of the descriptor's place (`NOT_FOUND_IN`). [`lib/pages/route-params.ts`](../apps/web/src/lib/pages/route-params.ts): `idRouteSchema` is `{ id: idParamSchema }`, the API's own non-empty id: the run, the plan and the Builder ticket (`/builder/:id`, [builder](builder.md)) are parsed by it; a worktree of the member's Runner by `worktreeRouteSchema`, the protocol's `worktreeIdSchema` (sixteen hex characters). A page below never re-checks what its route parsed.

[`NotFoundPage`](../apps/web/src/app/routes/NotFoundPage.tsx) renders in the main pane of the frame it was asked in: the `Page` *Page not found*, an `EmptyState` *There is nothing at this address.*, the address asked under it in mono (`useLocation().pathname`), and one button, the way home it is given ([`way-home.ts`](../apps/web/src/app/routes/way-home.ts)). In the members' frame and Settings (`MembersNotFound`, the router's `*` too) it is the home of what the member reaches (`membersHomeOf`, over `HOME_OF`, D51): **Go to Work** from a team, **Go to Teams** from none; outside the frame, where no route parses parameters today, **Open the dashboard** (`OUTSIDE_HOME`, the root).

Vite answers `index.html` for any path, so a deep link such as `/runs/<id>` loads the dashboard. The API never serves it ([D106](../CONTEXT.md#decisions)): whatever serves `apps/web/dist` online must answer `index.html` for the client routes the same way ([build-and-tooling](build-and-tooling.md)).

## The tenant in the URL

Every page of the frame is a tenant's (D174): **`/t/:tenantId/<page>`**, the tenant the person works in, their own or their organization's. The router mounts the frame at `TENANT_ROUTE` ([`lib/pages/tenant-paths.ts`](../apps/web/src/lib/pages/tenant-paths.ts)), each page of `PAGES` below it at its feature's path made relative ([`route-paths.ts`](../apps/web/src/app/routes/route-paths.ts), `pathUnder`), Settings' sections below Settings'. A feature still writes its paths from the root (`/runs/<id>`): a link goes through `inShownTenant`, which puts it under the tenant shown (a relative link, one already in a tenant, and every link outside every tenant are kept); a match of a page's pattern through `patternInShownTenant`; and what a URL shows is read without its tenant (`pagePathOf`), so `isActive`, `REACHES` and Settings' current section compare pages, not tenants.

**The frame shows its tenant before its pages render.** `AppShell`'s `TenantFrame` reads the tenant the URL names among the person's (`tenantOf` of the members feature), answers **Page not found** with no frame for one not theirs (as the API's `TENANT_NOT_FOUND`), and otherwise calls `showTenant` of [`lib/http/tenant.ts`](../apps/web/src/lib/http/tenant.ts) in its render: every request of the pages below goes through that tenant's mount ([api-boundary](api-boundary.md)) and every key of their reads starts with it ([server-state](server-state.md)). Leaving the frame shows no tenant. What the person reaches there is `accessIn(me, tenant)`: their own tenant is **`personal`** — the work, all of it, with no team asked, Settings without Teams, nothing of an organization's people (`REACHES.personal`) —, an organization's is D51's by their teams.

**A page asked with no tenant opens in the person's default tenant** ([`IntoTenant`](../apps/web/src/app/routes/IntoTenant.tsx), the root and `*`): the organization for a person who has one, else their own (`defaultTenantOf`), at the same page, its query and its hash kept — a link with no tenant, the pairing's `approveUrl`, Tillerly Desktop's pages, a bookmark. A super admin goes to the control panel; a person with no tenant at all (none, D174) gets `NoOrganizationPage`. A notification's link names its tenant already ([desktop](desktop.md)); an alert's link is put in the tenant shown by the link that renders it.

```mermaid
flowchart TD
  U["a URL"] --> T{"/t/:tenantId?"}
  T -- no --> I["IntoTenant: the default tenant, same page, query and hash kept"]
  I --> T
  T -- yes --> W{"who is asking"}
  W -- super admin --> P["the control panel"]
  W -- a person --> M{"the tenant one of theirs?"}
  M -- no --> N["Page not found, no frame"]
  M -- yes --> S["showTenant: requests and keys in it"]
  S --> A["accessIn: personal, or D51's in an organization"]
  A --> F["the frame and the page"]
```

## The sidebar and the header

**What the shell offers follows who is asking** (D51). Both frames first pass [`WhoIsAsking`](../apps/web/src/app/shell/WhoIsAsking.tsx), the one gate: it reads `useMe` from the members barrel and its `viewerAccessOf` ([teams](teams.md#what-a-person-reaches-d51)), renders nothing but `Loading` until it is read, the sign-in page or `MeNotReadPage` as below, and once known hands the frame its `KnownAccess`: nothing is offered, read or redirected that the answer would take back. **Signed in as nobody** — `/api/me` refused `NOT_SIGNED_IN`, the access `signedOut` (D115) — the shell renders a `Navigate` to `/sign-in` (`replace`), its router state the page asked for, path and query (`signInStateOf`), which the sign-in opens once signed in ([teams](teams.md#sign-in)). **A super admin** — the access `superAdmin`, never a member — is sent to the control panel, `/admin/` ([`ToControlPanel`](../apps/web/src/app/shell/ToControlPanel.tsx): `replaceWholePage` of [`lib/pages/whole-page.ts`](../apps/web/src/lib/pages/whole-page.ts), the one place the dashboard leaves itself, since the panel is another application at the same origin, D178; `Loading` meanwhile): after signing in too, since the sign-in with no page to go back to leads to the root, and after setting a password by a link. A person of no organization gets no shell at all, only `NoOrganizationPage`, with the `SignOutButton` of the sign-in feature as its way out, on the two halves of Sign in (`AuthSplit`). A member of no team gets the sidebar of `NAV_OF.organization` — one entry, *Settings*, to Settings › Teams —, no alerts banner (`BANNER_OF`), and on any page but the teams `NoTeamNotice` instead of the page ([`ReachableOutlet`](../apps/web/src/app/shell/ReachableOutlet.tsx), `REACHES` of [`nav.ts`](../apps/web/src/app/shell/nav.ts), which admits the root and Settings too: they only send on). When `/api/me` cannot be read, there is no frame either: `MeNotReadPage` says why, with **Try again** (`me.refetch()`), on `AuthSplit` too. **The access is read once**: `ReachableOutlet` hands it to the pages under the shell as the outlet's context, and `useShellAccess` ([`access-context.ts`](../apps/web/src/app/shell/access-context.ts)) reads it — `SettingsLayout`, `HomeRedirect`, `FirstSectionRedirect` — and the frame hands it to its sidebar's parts as a prop, so none of them renders before it is known.

[`AppShell.tsx`](../apps/web/src/app/shell/AppShell.tsx) is the shadcn sidebar block (D138): `SidebarProvider`, `Sidebar collapsible="icon"`, `SidebarInset` (with `min-w-0`, the page's one `<main>`: a wide table scrolls inside its own container instead of widening the page; the frame puts a `div` in it, not a second `main`). The inset is the window's height (`h-svh`), and its `div` scrolls (`min-h-0 flex-1 overflow-y-auto`): the sidebar and the page scroll each on its own, and a page of panes — a Builder ticket's — fills the height left under the banner (`min-h-0 flex-1`) and scrolls each pane inside it (D138).

- **Head of the sidebar**: [`OrganizationMenu`](../apps/web/src/app/shell/OrganizationMenu.tsx), one `SidebarMenuButton` (`size="lg"`, named *Open the menu of ‹name›*): the logo — the helm of [`design/dashboard/brand/`](../design/dashboard/brand/) (D140), a wheel around a robot's face, its eyes holes of one even-odd path, so that the mark sits on any background with no mask, inline in `currentColor`, drawn by [`HelmMark`](../packages/ui/src/molecules/HelmMark.tsx) of `ui/`, which the sign-in's template draws too —, the name of the tenant worked in — an organization's, or **Personal** (`tenantNameOf` of [`work-in.ts`](../apps/web/src/app/shell/work-in.ts)) — and the person's initials in a black `Avatar` (`initials` of [`lib/format`](../packages/ui/src/lib/format/format.ts)). It opens `PersonMenu` of the sign-in feature, whose head is the frame's: **Work in** — every tenant of the person by its name, the one worked in checked; choosing another opens the same page there when that tenant's kind has it, else its home (`workInPathOf`: `/t/A/plans` → `/t/B/plans`, Settings › Teams → their own tenant's Work) —, then who they are, their name and email; then **Change password**, then the theme — a `DropdownMenuRadioGroup` of the `THEMES` of [`themes.ts`](../apps/web/src/app/shell/themes.ts), **Light**, **Dark**, **System**, the one in use checked —, then **Sign out** ([teams](teams.md#sign-in)). Collapsed, only the logo shows. **Work in, Change password and Sign out are the phase 2's** (D185): shown only to a person holding `online` (`opensEntry` and `ENTRY_NEEDS` of [`features/members/entitlements.ts`](../apps/web/src/features/members/entitlements.ts), `PersonMenu`'s `offers`) — the person of a machine has one tenant, no password, and is signed in again at once by the application.
- **Search or jump**: [`CommandPalette`](../apps/web/src/app/shell/CommandPalette.tsx), an outline `SidebarMenuButton` with *⌘K* in a `Kbd`; it, or ⌘K / Ctrl+K anywhere (`isPaletteShortcut`, a `keydown` listener on the document), opens a `CommandDialog` whose `Command` lists `paletteOf(access)` ([`palette.ts`](../apps/web/src/app/shell/palette.ts)): **Start** — the forms that start something, each with the screen that hosts it: **New plan** (`/plans/new`), for a member of a team (`STARTS_OF`, D51) —, **Pages** — the sidebar's entries — then **Settings** — its sections —, of what the access reaches. Choosing one goes there and closes it. It only navigates.
- **Navigation**, the `NAV` table of [`nav.ts`](../apps/web/src/app/shell/nav.ts): the `nav` entry of each page of the frame in `PAGES` that has one, in its order, then Settings (the shell's own entry), each with its path, a `shell:nav.*` label key, an icon and a badge:

  | Label | Route | Icon | Badge |
  | --- | --- | --- | --- |
  | Work | `/work` | `InboxIcon` | `openHumanActions` |
  | Builder | `/builder` | `WorkflowIcon` | |
  | Plans | `/plans` | `MapIcon` | |
  | Triage | `/triage` | `ScanSearchIcon` | |
  | Outcomes | `/outcomes` | `ChartColumnIcon` | |
  | Policies | `/policies` | `ShieldIcon` | |
  | Prompts | `/prompts` | `ScrollTextIcon` | |
  | Settings | `/settings` | `SlidersHorizontalIcon` | |

  `isActive(pathname, to)`: an entry lights on its page and below it, so `/plans/<id>` lights Plans and every section of Settings lights Settings. Each entry is a `NavLink` (which sets `aria-current="page"`) and shows its label as a tooltip when the sidebar is collapsed. The entry lit is on pale green (`SELECTED_ENTRY` of [`selection.ts`](../packages/ui/src/molecules/selection.ts), D148), as is every active entry of the lists the pages put in the sidebar (plans, triages, Builder tickets and Start Workflow's filters, sessions, Settings' sections): the vendored button paints it with `sidebar-accent`, the grey of an entry hovered, which the class overrides.
- **The Work badge**: [`NavBadgeCount`](../apps/web/src/app/shell/NavBadgeCount.tsx) reads the hook `NAV_BADGE_COUNT[badge]` names ([`nav-badges.ts`](../apps/web/src/app/shell/nav-badges.ts)): for `openHumanActions`, the length of `useOpenHumanActions()` from the delivery barrel (polled every 5 s, the same query as the Work page's), in a solid black pill — what waits for the member (D139). Nothing at 0.
- **The Runner's line**, under a separator: [`RunnerStatusLine`](../apps/web/src/app/shell/RunnerStatusLine.tsx), for a member of a team only (`LINE_OF`), a link to Settings › Runner made by `runnerLineOf` ([`runner-line.ts`](../apps/web/src/app/shell/runner-line.ts)) from `useMyRunner` of the my-runner barrel, at that page's pace. It opens on the Runner's bot ([`RunnerMark`](../apps/web/src/app/shell/RunnerMark.tsx): Lucide's `Bot`, sized as the navigation's icons), the glyph of its state on the bot's lower corner only while the Runner is not at work (`badge` of the line): online, the bot alone, *Runner online* and its sessions running (*2 sessions*, mono); its state as the API says it (`RunnerView.state`): connecting — paired, never seen, within a minute of its pairing —, the running ring, *Runner connecting*; offline, the red square, *Runner offline*, the same state the alerts banner says at the same reading — the glyphs of `PRESENCE_GLYPH` of the my-runner barrel, Settings › Runner's too; none, a dashed ring, *No Runner paired*. Nothing while it is read the first time; *Runner unknown*, dashed, once that failed with nothing read before. With the sidebar collapsed to its icons, the bot and its glyph stay, the words in the tooltip.
- **The Permission requests' line and dialog** (D154, [policies](policies.md#the-dialog-the-sidebars-line-and-the-sessions-page)): under the Runner's line, `PermissionRequestsLine` of the permission-requests barrel while requests wait — their count, a button bringing the dialog back —, and `PermissionRequestDialog` mounted once in the frame, over any page; both for a member of a team only (`PERMISSION_LINE_OF`, `PERMISSION_DIALOG_OF`). `PermissionRequestsProvider` wraps the frame: what Later put aside, shared by the dialog, the line and a session's page.
- **The list of the section**: under Settings, [`SettingsSectionList`](../apps/web/src/app/settings/SettingsSectionList.tsx) (below); under the Builder, `BuilderSidebar` of the builder barrel, for a member of a team (`BUILDER_LIST_OF`: a member of no team has no Builder, D51), which shows itself only under `/builder`: on Start Workflow its filters — code host, repositories, sprint —, elsewhere the Builder tickets, **Start Workflow** pinned at the sidebar's foot ([builder](builder.md)). Under Work, the **Agents** — `AgentList` of the delivery barrel, for a member of a team (`WORK_LIST_OF`), shown only under `/work`: a row per slot of the member's Runner, what it does now, linked to its session ([delivery](delivery.md)). Under Plans, the plans — `PlanList` of the plans barrel, for a member of a team (`PLANS_LIST_OF`), shown only under `/plans`: in four groups, Needs you, Planning, Implementing and Done, each row a link to its plan, **New plan** pinned at the foot ([plans](plans.md)). Under a session's page, the sessions beside it — `RunList` of the runs barrel, for a member of a team (`RUNS_LIST_OF`), shown only under `/runs/:id` once the session is read: those of its plan, else of its ticket, else its project's triages, newest first, each a glyph, its slot and its status or what it cost and when, the one shown marked, **Load more** at the foot; nothing for a session of none of them ([runs](runs.md)). Under Triage, the triages run — `TriageList` of the triage barrel, for a member of a team (`TRIAGE_LIST_OF`), shown only under `/triage`: newest first, each a glyph, its project and when and what it found, the one shown marked, **Load more**, and **New triage** pinned at the foot ([triage](triage.md)).
- A `SidebarRail` on the edge toggles the sidebar; so does Cmd/Ctrl+B (the vendored `sidebar.tsx`). No footer: what it held — the theme toggle and the person's name — is the head's menu.
- **Narrow screens**: under 768 px ([`ui/hooks/use-mobile.ts`](../packages/ui/src/hooks/use-mobile.ts)) the sidebar is a `Sheet`, opened by the `SidebarTrigger` of a bar of 52 px shown only there (`md:hidden`).
- **Header of the page**: the `Page` template's ([design-system](design-system.md#molecules-organisms-template)), 52 px, the page's `h1` on the left and its actions on the right; the shell draws none of its own on a wide screen.

## A super admin in the dashboard

The control panel is an application of its own (D178), `apps/admin`, served under `/admin` at the dashboard's origin ([admin](admin.md)): the dashboard has no page of a super admin's, and `MembersFrame` hands the access `superAdmin` to `ToControlPanel`, which sends the whole page to `CONTROL_PANEL_PATH` (`/admin/`, [`lib/pages/control-panel.ts`](../apps/web/src/lib/pages/control-panel.ts)). The sign-in's cookie is the origin's, so the super admin arrives signed in.

## Settings

The sections of Settings are listed in the sidebar while one is open (D138): [`SettingsSectionList`](../apps/web/src/app/settings/SettingsSectionList.tsx), a `nav` labelled *Settings* under the Runner's line, hidden when the sidebar is collapsed. `settingsGroupsOf(access)` ([`sections.ts`](../apps/web/src/app/settings/sections.ts)) splits `SETTINGS_SECTIONS` — the `section` of each `settings` page of `PAGES` in its order, **Projects**, **Connectors**, **Runner**, **Harness**, **Policies**, **Teams**, **Organization settings** (Policies: D153, [policies](policies.md#the-page); Teams: [teams](teams.md); Organization settings: D119, [teams](teams.md#settings--organization); Runner, before the harness, which is checked through it: [runner](runner.md#settings--runner)) — into two `SidebarGroup`s: **You**, the member's own (Projects, Connectors, Runner, Harness, Policies), then the organization's, labelled with its name (Teams, Organization settings). A member of no team has only the organization's **Teams** (`SETTINGS_SECTIONS_OF`). Of those the access reaches, **the phase 2's need `online`** (`openSectionsOf`, D185): Teams — its members and invitations with it — everywhere, and the organization's settings outside a person's own tenant, whose settings are theirs; the palette lists the same (`paletteOf(access, held)`). Each section is a `SidebarMenuButton` around a `NavLink`, which sets `aria-current="page"`; one that holds an urgent alert — one whose link is the section's path, `sectionMarkOf` of [`section-marks.ts`](../apps/web/src/app/settings/section-marks.ts), the most severe — carries its glyph (`ALERT_GLYPH` of the overview barrel: the red square for an error, the dot for a warning) and, for a screen reader, *Something to fix here*. Each section is a route of its own, so a reload, a link or Back keeps it (`patterns.md`, "Dividing a page"); each keeps its own `Page` and `h1`. `SETTINGS_PATH` is in [`lib/pages/paths.ts`](../apps/web/src/lib/pages/paths/frame.ts); the labels are `shell:settings.*`, named by each section's descriptor.

[`SettingsLayout`](../apps/web/src/app/settings/SettingsLayout.tsx) takes the main pane's height (`flex-1 min-h-0`: a section of two panes, Projects, fills what the checklist leaves, each pane scrolling on its own; a section of one is as tall as it is, and the main pane scrolls it) and renders, above the section open (the `Outlet`), while something is missing, **Before the agents can work** ([`FirstStartChecklist`](../apps/web/src/app/settings/FirstStartChecklist.tsx), `checklistOf` of [`first-start.ts`](../apps/web/src/app/settings/first-start.ts), words in `FIRST_START_STEP` of [`labels.ts`](../apps/web/src/app/settings/labels.ts)), for a member of a team only (`CHECKLIST_OF`): a `section` across the top, above the section's header, its rows like the alerts' — its label in the design's section label (12 px, grey) with how many steps are done on the right (*1 of 4 done*, `doneCountOf`), then a row per step in the order of the first start — the member's Runner paired, the harness in use checked and with its model, the repositories folder set, a project enabled with its Tickets connector — each done, in muted text with the green check, or to do, the dashed glyph, its words, and on the right, as an alert's **Fix it →**, **Open Runner →**, **Open Harness →** or **Open Projects →**, the section where it is done (its name `FIRST_START_STEP[step].section`, the label of Settings' link). It reads `useMyRunner`, `useHarnesses`, `useSettings` and `useProjects` through their barrels; while one of them is read, it keeps its place — its label's line and a row a step, each skeleton one line of its row's type high (`h-[1lh]`, `ChecklistLoading`, `FIRST_START_STEPS`) — so the section under it does not move when it arrives (`first-start.spec.ts` measures both); if one cannot be read, it shows nothing; it goes once the four are done.

## The alerts banner

[`AlertBanner`](../apps/web/src/app/shell/AlertBanner.tsx), above the `Outlet`, polls `useAlerts()` (`GET /alerts`, every 15 s, from the overview barrel); while they are first read it keeps the place of one row (`AlertsLoading`), so the page under it moves at most once — when there is none, or more than one. On every page, the alerts that block the agents — `urgentAlertsOf`: level not `info` — are shown through the overview's `AlertList`, at the top of the page's pane, above its header (D138): one row across it per alert (`role="alert"`), its glyph (`ALERT_GLYPH`: the red square for an error, the dot for a warning), its title in bold, the API's message, and **Fix it →**, a link to the page it names. Until the alerts are read, and when they cannot be, it says nothing. What raises an alert, and its link, is the [overview](overview.md) node's.

## The theme toggle

The members' frame chooses the theme in the person's menu ([above](#the-sidebar-and-the-header)), among the `THEMES` of [`themes.ts`](../apps/web/src/app/shell/themes.ts). The control panel's header has a `ModeToggle` of its own ([admin](admin.md)); next-themes keeps the choice in the origin's `localStorage`, so the two applications share it.

## The site icons

The logo is the helm mark of [`design/dashboard/brand/`](../design/dashboard/brand/) (D140; the site's repository adopts it on its own), its files copied from `brand/favicon/` with their C2PA metadata taken out — the `<metadata>` of the SVG, the `caBX` chunk of each PNG ([CONTEXT.md](../CONTEXT.md#dashboard)):

| File | What it is |
| --- | --- |
| [`favicon.svg`](../apps/web/public/favicon.svg) | the mark, `#0a0a0a`, `#fafafa` under `prefers-color-scheme: dark`, on no tile |
| [`favicon.ico`](../apps/web/public/favicon.ico) | the mark for the browsers that ask for an ICO; declared `sizes="32x32"` |
| [`apple-touch-icon.png`](../apps/web/public/apple-touch-icon.png) | 180 × 180, the mark in white on an opaque black tile |
| [`icon-192.png`](../apps/web/public/icon-192.png), [`icon-512.png`](../apps/web/public/icon-512.png), [`icon-512-maskable.png`](../apps/web/public/icon-512-maskable.png) | the manifest's icons, drawn as the Apple touch icon; the last one `purpose: "maskable"`, the mark inside the safe zone |
| [`site.webmanifest`](../apps/web/public/site.webmanifest) | *Tillerly*, short name *Tillerly*, `start_url: "/"`, `display: standalone`, background `#ffffff`, theme `#0a0a0a`, the three icons above |

## Gotchas

- **A link written from the root leaves the tenant**. `<Link to="/runs/x">` opens `/runs/x`, which `IntoTenant` sends to the person's default tenant — not the one shown. Every link to a page of the frame goes through `inShownTenant`, every `useMatch` through `patternInShownTenant`, and a link to a page outside every tenant (`/sign-in`, `/join`, `/register`) never does. A new link is its author's to wrap — when it renders: a link made at a module's load, as the `components` of a `<Trans>` once were (`RepositoryNote` of plans, `ScanNote` of workspace, `RunnerAskNote` of harness), is made before any tenant is shown and leaves it; each now makes its link in a function its note calls. A unit test catches it, since every test acts in a tenant ([testing](testing.md)).
- **A link the interface package renders from data is not wrapped by its caller's `to`.** `Trail` of `@tillerly/ui` renders its crumbs' links itself and knows no tenant (D178): its callers (the run's page, the Prompt Studio's header) pass `crumbsInShownTenant(crumbs)`. A search of the `to=` attributes does not find these links.
- **The tenant is shown in a render.** `TenantFrame` calls `showTenant` while it renders, before the pages below it do, so that their first request and their first key are in it; an effect would come after them. It is idempotent, and leaving the frame shows none.
- **A detail page of one tenant is not found in another.** Work in keeps the page when the other tenant's kind has it: `/t/A/runs/<id>` opens `/t/B/runs/<id>`, whose run is A's, and the page says it is not there.
- **The window does not scroll; the page's pane does** (D138). Playwright's and the browser's scroll-into-view work inside it, but a Radix popover is a fixed layer beside its trigger: one taller than the room left can no longer be brought into view by scrolling the page, so it is bounded by `--radix-popover-content-available-height` and scrolls inside (Start Workflow's).
- **The collapsed sidebar is not remembered.** The vendored `SidebarProvider` writes a `sidebar_state` cookie on every toggle, but nothing reads it (that is left to a server render), and `AppShell` passes no `defaultOpen`: every load starts expanded.
- **The Work badge disappears when the sidebar is collapsed.** `SidebarMenuBadge` is hidden in icon mode by the vendored classes; the count is visible only expanded.
- **A failing `/alerts` hides the banner**: nothing says the alerts could not be read.
- **`CommandDialog` wants a `Command` inside it.** The vendored dialog (shadcn 4.21) renders no `Command` of its own: a `CommandInput` or a `CommandList` put straight in it has no store, and cmdk throws on render (`reading 'subscribe'`).
- **A section's mark needs a space before its words.** Two inline spans make one word of an accessible name: *ConnectorsSomething to fix here* until a space separates them.
- **A page that throws shows react-router's screen.** No route has an `errorElement`: a render error replaces the whole app, shell included, with react-router's default error screen.
- **The theme before the first paint is `public/theme.js`'s**, loaded by `index.html` before the app: it reads what next-themes stores and sets the class and the colour scheme, so a dark page never flashes white. The favicon and `theme-color` (`index.html`, by `media`) still follow the OS scheme, not the theme picked in the toggle.
- **A wrong URL under a sidebar entry keeps that entry.** The entries match by prefix (they light on the pages below them), so `/plans/x/y` lights Plans and says *Plans* above the Page not found. An unlisted page is matched by its route, so `/runs/x/y` has no title.
- **One bundle, one title.** Every page is imported eagerly, and the document title never changes with the route.

## Against the standards

- **Not yet the whole design** (D138): the sidebar of [`01-work`](../design/dashboard/reference/png/01-work.png) ([HTML](../design/dashboard/reference/html/01-work.html)) is built; the panes of a Builder ticket — the detail pane, resized and kept in the browser (D143) — live in the builder feature, not in a page template that Work and a plan's page could share. The banner sits above the page's header, not under it: the header is the page's.
- **A failed count is zero** — `useOpenHumanActions().data?.length ?? 0`: a failing read looks like nothing waiting → the badge shows nothing on a failure, or says it could not count.
- **`WhoIsAsking` and the frame decide and render** — `WhoIsAsking` has three `if`s over the viewer's access (`pending`, `signedOut`, `failed`), `AppShell`'s `MembersFrame` two (`superAdmin`, `none`) → a table of the access to what renders (`BANNER_OF` is one already, and the control panel's `PanelShell` is one, [admin](admin.md)), the component rendering its row.

## Tests

End to end, the shell is driven by [`tenants.spec.ts`](../e2e/tests/tenants.spec.ts) — the organization opened first, their own tenant worked in from the menu and back, a link with no tenant opened in the organization with its query, a tenant not theirs not found — and by [`platform.spec.ts`](../e2e/tests/platform.spec.ts): the dashboard sends a super admin to the control panel, after their password link and from `/work` (what the panel then does, and its header's marked entry, are [admin](admin.md#tests)'s). Which entries of the person's menu the phase 2 opens is [`entitlements.test.ts`](../apps/web/src/features/members/entitlements.test.ts)'s (D185). The router, `PageRoute` and the badge have no test of their own ([testing](testing.md)).

Every spec, what it proves and its describes: [generated/app-shell.md](generated/app-shell.md#tests).
