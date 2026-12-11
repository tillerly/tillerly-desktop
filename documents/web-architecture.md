# Web architecture

> **Owns** the folder shape of `apps/web` (`app/`, `features/<feature>/`, `lib/`, beside the interface's package `@tillerly/ui`), the import direction between them and the barrels that carry it, the `@/`, `@tillerly/contracts/*`, `@tillerly/runner/protocol/*` and `@tillerly/ui/*` aliases, and its compiler and generator settings (`tsconfig.json`, `components.json`).
> **Depends on** [build-and-tooling](build-and-tooling.md), [api-architecture](api-architecture.md).
> **Depended on by** [api-boundary](api-boundary.md), [design-system](design-system.md), [teams](teams.md).

`apps/web` is the dashboard of [CONTEXT.md](../CONTEXT.md#dashboard): one React 19 single-page app that shows each bounded context on its own pages. This node says where its code lives and what may import what. It does not describe what any page does: that is in the feature nodes ([overview](overview.md), [actors](actors.md), [runs](runs.md), [delivery](delivery.md), [builder](builder.md), [plans](plans.md), [reassign](reassign.md), [triage](triage.md), [workspace](workspace.md), [connectors](connectors.md), [runner](runner.md), [harness](harness.md), [teams](teams.md)) and in the four other web nodes ([app-shell](app-shell.md), [api-boundary](api-boundary.md), [server-state](server-state.md), [design-system](design-system.md)).

The code is grouped by domain, as [react-frontend](../.claude/skills/react-frontend/SKILL.md) states it (decision row "The dashboard is grouped by feature, beside a domain-free `ui/`, an `app/` shell and `lib/`", [CONTEXT.md](../CONTEXT.md#decisions)).

## The folders

```
apps/web/src/
  app/                  main.tsx, Providers.tsx, Router.tsx, pages.ts (PAGES), query-client.ts,
                        badge-tones.test.ts
    routes/             PageRoute, NotFoundPage
    shell/              AppShell, HomeRedirect, ReachableOutlet, access-context.ts, nav.ts,
                        nav-badges.ts, NavBadgeCount, AlertBanner, ModeToggle, themes.ts
    settings/           SettingsLayout, sections.ts, labels.ts, FirstSectionRedirect,
                        FirstStartChecklist, first-start.ts
  features/<feature>/   index.ts (the barrel), api.ts, keys.ts, queries.ts, paths.ts, pages.tsx,
                        labels.ts, <Page>.tsx, <topic>.ts rules (+ <topic>.test.ts), form.ts
                        (or form/, one module per body), components/
  lib/
    http/               client.ts: the one fetch, ApiError, searchParams; error-sentence.ts: how a
                        failure reads, given to the package's ErrorNotice (ErrorSentenceContext)
    query/              cadences.ts, use-paged-query.ts, use-write.ts
    i18n/               i18next, the typed resources, keys.ts (GroupKey), en/ (one bundle per
                        namespace; a large one spreads the group files of its folder, en/plans/)
    form/               form.ts: a body checked by the contract's schema before it is sent;
                        bounds.ts, use-schema-form.ts, use-edits.ts, use-debounced-value.ts
    pages/              page.ts (a page's descriptor), paths.ts (the root, Settings),
                        route-params.ts
    clipboard/          clipboard.ts, use-copy-text.ts: a text handed to the clipboard
    external-links.ts   the key of a ticket written into the page the API answered for its site
    http-url.ts         whether a text is an http(s) URL: the one shape made a link
    optional.ts         what only some cases have, named: never a ternary inside a spread
    kind-views.ts       one view per kind of a tagged union, an exhaustive table
  test/                 setup.ts, render.tsx, invalidation.tsx (testing)
  mocks/                handlers.ts, server.ts, fixtures/: the API of the tests (MSW)

packages/ui/src/        @tillerly/ui, the interface's package (D178), imported as @tillerly/ui/…
  global.css            the theme
  atoms/                the shadcn/ui primitives, written by the CLI, never edited
  hooks/                use-mobile.ts, written by the CLI for the sidebar
  molecules/            small compositions of atoms (+ their modules: status-tones.ts, notice-levels.ts,
                        field-issues.ts, numeric-column.ts, error-sentence.ts, save-states.ts)
  organisms/            page pieces, still domain-free (Async, ColumnHeads + columns.ts, DetailPanes,
                        LoadMore, PanesAsync, Section; the Prompt Studio's CodeEditor + code-editor-theme.ts,
                        MarkdownPreview + markdown-preview.ts, SectionOutline + section-outline.ts)
  templates/            Page, AuthSplit
  i18n/                 its words, namespace ui (en.ts, resources.ts)
  lib/                  utils.ts (cn), format/ (money, durations, dates, counts, in the current
                        locale; units.ts), layout/layout-storage.ts
```

| Folder | Node |
| --- | --- |
| [`app/`](../apps/web/src/app/) | [app-shell](app-shell.md); [`query-client.ts`](../apps/web/src/app/query-client.ts) is [server-state](server-state.md)'s, [`badge-tones.test.ts`](../apps/web/src/app/badge-tones.test.ts) [design-system](design-system.md)'s |
| [`features/`](../apps/web/src/features/) | the feature nodes below; each feature's `api.ts` follows [api-boundary](api-boundary.md), its `keys.ts` and `queries.ts` [server-state](server-state.md) |
| [`@tillerly/ui`](../packages/ui/src/), [`lib/i18n/`](../apps/web/src/lib/i18n/), [`lib/external-links.ts`](../apps/web/src/lib/external-links.ts), [`lib/http-url.ts`](../apps/web/src/lib/http-url.ts), [`lib/kind-views.ts`](../apps/web/src/lib/kind-views.ts) | [design-system](design-system.md) |
| [`lib/pages/`](../apps/web/src/lib/pages/), [`app/pages.ts`](../apps/web/src/app/pages.ts), `features/*/pages.tsx` | [app-shell](app-shell.md) |
| [`lib/http/`](../apps/web/src/lib/http/), [`lib/form/`](../apps/web/src/lib/form/), [`lib/clipboard/`](../apps/web/src/lib/clipboard/) | [api-boundary](api-boundary.md) |
| [`lib/query/`](../apps/web/src/lib/query/) | [server-state](server-state.md) |
| [`test/`](../apps/web/src/test/), [`mocks/`](../apps/web/src/mocks/) | [testing](testing.md) |

**File names.** A component file is PascalCase and exports the component it is named after (`RunStatusBadge.tsx`); a module that decides is kebab-case `.ts` (`run-status.ts`), its test beside it (`run-status.test.ts`); a screen's test is `<Page>.test.tsx`. The CLI's files (the package's `atoms/`, `hooks/`) are kebab-case and keep the CLI's formatting.

## The features

A feature folder is named after its graph node, so that the node of a folder is found without a lookup:

| Feature | Pages | Node(s) whose web half it holds |
| --- | --- | --- |
| [`overview`](../apps/web/src/features/overview/) | none: the alerts of the shell's banner | [overview](overview.md) |
| [`delivery`](../apps/web/src/features/delivery/) | `/work` | [delivery](delivery.md), the web half of [pull-request-follow-up](pull-request-follow-up.md) |
| [`builder`](../apps/web/src/features/builder/) | `/builder`, `/builder/start` (and `/:key`), `/builder/:id`, and the Builder tickets or Start Workflow's filters in the sidebar | [builder](builder.md); its `TicketMenu` is [reassign](reassign.md)'s too |
| [`plans`](../apps/web/src/features/plans/) | `/plans`, `/plans/:id` | [plans](plans.md), [plan-publishing-and-implementation](plan-publishing-and-implementation.md), [reassign](reassign.md) |
| [`triage`](../apps/web/src/features/triage/) | `/triage` | [triage](triage.md) |
| [`runs`](../apps/web/src/features/runs/) | `/runs/:id`, and the sessions beside the one shown in the sidebar; the cost totals card of `/settings/harness` | [runs](runs.md) |
| [`actors`](../apps/web/src/features/actors/) | none: **Tickets worked at once** on `/settings/harness` | [actors](actors.md) |
| [`workspace`](../apps/web/src/features/workspace/) | `/settings/projects` | [workspace](workspace.md) |
| [`connectors`](../apps/web/src/features/connectors/) | `/settings/connectors` | [connectors](connectors.md) |
| [`runner`](../apps/web/src/features/runner/) | `/settings/runner` | [runner](runner.md) |
| [`harness`](../apps/web/src/features/harness/) | `/settings/harness` | [harness](harness.md) |
| [`teams`](../apps/web/src/features/teams/) | `/settings/teams` | [teams](teams.md) |
| [`members`](../apps/web/src/features/members/) | none: who is asking (`useMe`), what the viewer reaches (the shell's gate), the Members tab of `/settings/teams` | [teams](teams.md) |
| [`invitations`](../apps/web/src/features/invitations/) | `/join` (outside the shell); the Invitations tab of `/settings/teams` | [teams](teams.md) |
| [`sign-in`](../apps/web/src/features/sign-in/) | `/sign-in` (outside the shell); the person's menu (`PersonMenu`), which the sidebar's head opens, **Sign out** (D115) | [teams](teams.md), the web half of the sign-in of [tenancy](tenancy.md#signing-in) |
| [`passwords`](../apps/web/src/features/passwords/) | `/password` (outside the shell); **Change password** in the person's menu, **Password link** in the Members tab's row menu | [teams](teams.md#password), the web half of the [password links](tenancy.md#password-links) |
| [`platform`](../apps/admin/src/features/platform/) | not the dashboard's (D178): `/admin`, `/admin/organizations/:organizationId`, `/admin/prompt-blocks`, in the control panel's own application ([admin](admin.md)) | [teams](teams.md#the-control-panel), the web half of [the control panel](tenancy.md#the-control-panel) |

`plans` rather than `planning`: it is the node id, the route, the sidebar label and the API module (`apps/api/src/plans/`); decision row "The Planning feature of the dashboard is `features/plans`" ([CONTEXT.md](../CONTEXT.md#decisions)).

Every feature has the files it needs from this list, named the same, so an unfamiliar one is read in the same order (every one has `index.ts`, `api.ts`, `keys.ts` and `queries.ts`, but `sign-in`, which reads nothing and so has no `keys.ts`; `actors`, `members` and `overview` have no page, so no `paths.ts`):

| File | Holds | Rule |
| --- | --- | --- |
| `index.ts` | the barrel: what other features and `app/` may import | leaf modules first (keys, paths, labels), then the hooks, the components and the page, which import other barrels |
| `api.ts` | one function per endpoint, typed by the contract | the only place a path of the API is written ([api-boundary](api-boundary.md)) |
| `keys.ts` | the feature's key object, every key under one root (`runKeys.all` = `['runs']`) | a key is never written at a hook ([server-state](server-state.md)) |
| `queries.ts` | the reads and the writes, with their cadence and what each write invalidates | |
| `paths.ts` | the paths of the feature's own pages (`WORK_PATH`, `runPath(id)`) and the route patterns of those with parameters (`RUN_ROUTE`, `PLAN_ROUTE`); a path the API's links name is the API's constant (`ALERT_LINKS`, `RUNNER_SETTINGS_PATH`, `JOIN_PATH`), the root and Settings `lib/pages/paths.ts`'s | a path another feature or `app/` links to is exported through the barrel: every link asks the feature that owns the page; a route pattern only the feature's `pages.tsx` reads stays inside it |
| `pages.tsx` | the descriptors of the feature's pages (`WORK_PAGE`, `PLAN_PAGE`…): path, place, entry in the sidebar or among the sections of Settings, what renders ([app-shell](app-shell.md)) | exported through the barrel, last; `app/pages.ts` lists them once, for the router, the sidebar and Settings |
| `labels.ts` | the label tables of the feature's closed sets: a tone and an i18n **key** per value | exhaustive `Record`s; the component renders the key |
| `<topic>.ts` | a rule, a table or a derivation a screen reads | no JSX, a unit test beside it |
| `form.ts` | what a form sends, through the contract's request schema ([`lib/form`](../apps/web/src/lib/form/form.ts)); a feature with several bodies has a `form/` folder, one module per body, imported by its own path (no barrel) | the component holds the form with `useSchemaForm` and `useEdits` ([api-boundary](api-boundary.md#a-form-checked-before-it-is-sent)) |
| `<Page>.tsx`, `components/` | markup and wiring, one exported component per file | no rule a test could read without a DOM |

## Who imports whom

One way: `app → features → @tillerly/ui (organisms → molecules → atoms → theme)`, with `lib/` beside them. Checked on the working tree:

| From | May import | Verified |
| --- | --- | --- |
| `app/` | features through their barrels, `ui/`, `lib/`, `@tillerly/contracts` (types) | `pages.ts` (every page's descriptor), read by `Router`, `nav.ts` and `settings/sections.ts`, `AppShell`, `access-context.ts`, `ReachableOutlet`, `AlertBanner`, `nav-badges`, `settings/first-start.ts`, the tests |
| `features/a/` | another feature **only through its barrel** (`@/features/b`), `ui/`, `lib/`, `@tillerly/contracts`, the Runner's protocol | no import reaches into another feature's files |
| `@tillerly/ui` | itself and packages | it imports no application — no `features/`, `app/`, `lib/`, `@tillerly/contracts` or protocol (`npm run boundaries`, D178): what it needs of an application is given, a prop, a callback or `ErrorSentenceContext` |
| `lib/` | `lib/`, `@tillerly/ui`, `@tillerly/contracts` (types, a schema and constants) | nothing in `lib/` imports `features/` or the protocol; `http/client.ts` takes `ErrorAnswer` from `@tillerly/contracts/common/common.types`, `http/error-sentence.ts` the package's `ErrorSentence`, `query/use-paged-query.ts` `Page`, `external-links.ts`, `pages/paths.ts` (`ALERT_LINKS`) and `pages/route-params.ts` (`idParamSchema`) from `@tillerly/contracts` |
| the package's `atoms/` | other atoms, `hooks/use-mobile`, packages | 36 of the 38 import `cn` from the `cn` package directly (`collapsible` and `sonner` use none); none imports `@/lib/utils` |

What each feature takes from another, read from the import lines:

| Feature | From other barrels |
| --- | --- |
| `overview` | none |
| `members` | none |
| `actors` | `members` (`useIsOrganizationAdmin`); keys of `runs`, `delivery`, `overview` |
| `delivery` | `builder` (`StartWorkflow`, `useBuilderTickets`, `BUILDER_PATH`, `builderTicketPath`), `workspace` (`useTicketUrlOf`), `plans` (`planPath`; and, D159, `QuestionCard`, `answersOf`, `NO_PICKS`, `pickOf`, `questionNumberOf`, `withChoice`, `withOwn`, `QuestionPicks` — a stopped session's questions answered as the planner's are), `runs` (`runPath`); keys of `actors`, `builder`, `plans`, `runs`, `workspace`, `overview` |
| `builder` | `plans` (`ReassignDialog`, `planPath`), `delivery` (`useResumeTicket`, `WORK_PATH`), `members` (`useIsMine`), `runs` (`runPath`, `useRun`, `useRunLog`, `RUN_STATUS`, `logTime`, `logGoneOf`, `isActiveRun`, `SANDBOX_MODE` — a ticket's stream and Run tab; `useMyActiveRuns` — Start Workflow's free slots), `actors` (`useActors`, the same), `connectors` (`CONNECTORS_PATH`), `workspace` (`PROJECTS_PATH`, `BranchPicker` — Start's branch, D136); keys of `actors`, `delivery`, `plans`, `runs`, `overview` |
| `plans` | `workspace` (`useProjects`, `useTicketUrlOf`, `ProjectTicketRef`, `PROJECTS_PATH`), `delivery` (`TICKET_STATUS`), `builder` (`builderTicketPath`), `members` (`useIsMine`, `useIsOrganizationAdmin`), `runs` (`runPath`); keys of `actors`, `builder`, `delivery`, `runs`, `overview` |
| `runs` | `plans` (`planPath`, `PLANS_PATH`), `builder` (`BUILDER_PATH`), `triage` (`TRIAGE_PATH`) — the breadcrumb of a session's page, `run-crumbs.ts` —, `members` (`useIsMine`); for **Why it stopped** (D159), `delivery` (`FixIt`, `workActionPath`) and `plans` (`questionNumberOf`); keys of `actors`, `builder`, `delivery`, `plans`, `overview` |
| `triage` | `workspace` (`useProjects`, `useUpdateProject`, `useTicketUrlOf`), `runs` (`RUN_STATUS`, `runGlyphOf`, `runPath`), `members` (`useIsMine`); keys of `actors`, `runs`, `workspace`, `overview` |
| `workspace` | `connectors` (`useConnectors`, `CONNECTORS_PATH`), `runner` (`useRunnerAsk`, `answerOf`, `pollingOf`, `isAwaiting`); keys of `actors`, `builder`, `connectors`, `overview` |
| `connectors` | keys of `actors`, `builder`, `overview`, `workspace` |
| `runner` | `delivery` (`agentRowsOf`, `agentLineOf`, `AGENT_GLYPH`, `useOpenHumanActions`: the slots), `actors` (`useActors`), `runs` (`useMyActiveRuns`), `builder` (`builderTicketPath`: a worktree's ticket); keys of `runs`, `overview` |
| `harness` | `connectors` (`CredentialForm`, `CredentialSummaryView`), `actors` (`TicketsAtOnceRow`: the member's resolvers), `runner` (`useMyRunner`, `useRunnerAsk`, `answerOf`, `cadenceOf`, `RUNNER_PATH`), `runs` (`CostSummary`); keys of `actors`, `connectors`, `overview` |
| `teams` | `members` (`useMe`, `useMembers`, `useSetMemberRole`, `organizationNameOf`, the role rules and labels — `mayDeactivate`, `managesTeam`, `ROLE_CHANGE_FROM` among them —, `PEOPLE_WRITES`), `invitations` (`InvitationsSection`), `passwords` (`PasswordLinkDialog`, `useMakePasswordLink`), `runner` (`PRESENCE_GLYPH`), `builder`, `plans`, `runs` (the paths the Deactivate dialog links) |
| `invitations` | `members` (`useMe`, the role rules and labels, `PEOPLE_WRITES`), `sign-in` (`SIGN_IN_PATH`, `signInStateOf`: the Join page's way to sign in) |
| `sign-in` | `members` (`useMe`), `passwords` (`ChangePasswordDialog`) |
| `passwords` | none |
| `organization-settings` | `members` (`useMe`, `organizationNameOf`, `useIsOrganizationAdmin`), `actors` (`ResolverLimitRow`: the organization's limit of tickets at once) |
| `app/` | every page's descriptor from its barrel (`WORK_PAGE`, `PLAN_PAGE`…), and the paths it redirects to (`WORK_PATH`, `TEAMS_PATH`); `overview` (`AlertList`, `urgentAlertsOf`, `useAlerts`), `delivery` (`useOpenHumanActions`), `members` (`useMe`, `viewerAccessOf`, `KnownAccess`, `MeNotReadPage`, `NoOrganizationPage`, `NoTeamNotice`; `isSignedOut` and `membersKeys` in `query-client.ts`), `builder` (`BuilderSidebar`, in the sidebar), `runs` (`RunList`, the sessions beside the one shown, in the sidebar under `/runs/:id`), `sign-in` (`PersonMenu`, `SignOutButton`, `SIGN_IN_PATH`, `signInStateOf`, `SIGN_IN_PAGE`), `passwords` (`PASSWORD_PAGE`) `workspace` (`useProjects`, `useSettings`), `harness` (`useHarnesses`), `runner` (`useMyRunner`) |

Most of these edges are **key objects**: a write invalidates the keys of the features it changes ([server-state](server-state.md)). They make the barrels circular — `actors ⇄ runs`, `delivery ⇄ runs`, `runs ⇄ plans`, `runs ⇄ builder`, `runs ⇄ triage`, `plans ⇄ builder`, `delivery ⇄ builder`, … — which is safe only as long as no key is read while a module loads: the invalidation lists are built when the hook runs (actors' `RESOLVERS_CHANGE` is the one built at module load: see Gotchas), and each barrel exports its leaf modules first.

## The aliases

| Alias | Target | Declared in |
| --- | --- | --- |
| `@/*` | `apps/web/src/*` | [`tsconfig.json`](../apps/web/tsconfig.json) `paths`, [`vite.config.ts`](../apps/web/vite.config.ts) and [`vitest.config.ts`](../apps/web/vitest.config.ts) `resolve.alias` |
| `@tillerly/contracts/*` | `apps/api/src/*` | the same three files: the API's contracts (D177), by the name of the package `npm run contracts:export` writes them as; its former name `@api/*` refused by `npm run boundaries` |
| `@tillerly/runner/protocol/*` | `apps/runner/src/protocol/*` | the same three files: the Runner's protocol (D96), for the few values of it the dashboard shows and for what an API contract file it imports takes from the protocol (`harnesses.interface.ts` its `HarnessDescriptorShape`, …). The name is the one the API's build resolves through the Runner's package `exports`; here it points at the sources: without it the bundler reads the Runner's build, CommonJS, which a browser cannot link (the dashboard is then blank), and the typecheck its `.d.ts`, absent on a fresh clone |

```mermaid
flowchart LR
  subgraph web["apps/web/src"]
    feature["a feature, lib/, app/"]
  end
  subgraph api["apps/api/src"]
    contract["a module's contract files<br/>*.interface · *.types · *.validators · *.constants"]
  end
  subgraph runnerPkg["apps/runner/src"]
    protocol["protocol/: the wire between the API and the Runner<br/>runs.types · harnesses.* · settings.* · actors.constants · worktrees.types"]
    runner["the rest of the Runner"]
  end
  feature -- "@tillerly/contracts/*" --> contract
  feature -- "@tillerly/runner/protocol/*" --> protocol
  contract -- "@tillerly/runner/protocol/*<br/>(the same sources, for the web)" --> protocol
  feature -. "never (npm run boundaries)" .-> runner
```

**Which of the two.** A contract file is where its package keeps it. Almost every one is the API's,
under `@tillerly/contracts/*`, generic values included: the units of time (`SECOND_MS`…`DAY_MS`) and
`INTERNAL_ERROR` from `@tillerly/contracts/common/common.constants`, `ErrorAnswer` and `Page` from
`@tillerly/contracts/common/common.types`. The Runner's protocol (`apps/runner/src/protocol/`, D96) holds only the wire between the API and the Runner, so
the dashboard reaches `@tillerly/runner/protocol/*` for a few values the wire carries —
`RunStatus` and `LogKind` (`…/runs/runs.types`), `HarnessAuthMode`, `HarnessUsageWindow` and
`harnessAuthModeSchema` (`…/harnesses/*`), `ProjectsSource` and `PROJECTS_SOURCES`
(`…/settings/*`), `MAX_RESOLVERS` (`…/actors/actors.constants`), `WorktreeUnread`
(`…/worktrees/worktrees.types`). A name is imported from the file that declares it: one file name can
exist in both (`runs.types.ts`, `harnesses.types.ts`), with other names in each — `RunDetailView` is
`@tillerly/contracts/runs/views/views.types`, `WorktreesView`
`@tillerly/contracts/worktrees/worktrees.types`. The rule of what the
web may import is the same for both, and `npm run boundaries` refuses from `apps/web/src` any other
path of the Runner (`@runner/*`, `apps/runner`, `@tillerly/runner` outside `protocol/`).

**What the web takes from `@tillerly/contracts` and the protocol.** Every API shape is imported **type-only** from the module's contract files (`import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types'`): esbuild erases them. Every answer the web reads is a zod schema of the module's `*.validators.ts`, its type `z.infer` of it in `*.types.ts` (D177) — the dashboard parses none of them in production: the API's integration tests and the end-to-end tests do ([testing](testing.md#the-answers-parsed-d177)). The values the web imports are schemas from a `*.validators.ts` — a request body or a parameter (to check a form, or a route's params, with the API's own rule), or a closed set's enum (`builderTicketStatusSchema`, `connectorAuthModeSchema`…) — and constants from a `*.constants.ts` (a bound, a closed list, a key: `MAX_RESOLVERS` (the protocol's), `PRIORITIES`, `ACTIVE_RUN_STATUSES`, `ALERT_LINKS`…). Those two kinds of file import only `zod` and each other, so they bring nothing of Nest or Prisma into the bundle (decision row "The dashboard reads every API shape from the API's contract files, type-only, through `@tillerly/contracts/*`", [CONTEXT.md](../CONTEXT.md#decisions)). What a contract may import is held by `npm run boundaries` ([build-and-tooling](build-and-tooling.md#the-contracts-d177)): a module's contract files, `zod` and the Runner's protocol, nothing else — the error codes the web tells apart are constants (`PAIRING_CODE_REFUSED`, `DRAFT_CHANGED`, `UNKNOWN_PLACEHOLDERS`), never an error class's type.

The contract files are typechecked under the web's compiler options when the web imports them, so a contract may never reach a class: `HarnessDescriptorShape` (the API's `harnesses/harnesses.interface.ts`) and `RunLog` (the API's `runs.interface.ts`) are the interfaces the harness descriptor and the API's log writer implement, so that `connectors.interface.ts`, `harnesses.interface.ts` and `runs.interface.ts` name a shape and not the class.

## Compiler and generator settings

[`tsconfig.json`](../apps/web/tsconfig.json) (typecheck only: `noEmit`; Vite and esbuild build):

| Option | Value | What it implies |
| --- | --- | --- |
| `target` / `lib` | `ES2022` / `ES2025`, `DOM`, `DOM.Iterable` | `ES2025` for `Intl.DurationFormat` ([`lib/format`](../packages/ui/src/lib/format/format.ts)) |
| `module` / `moduleResolution` | `ESNext` / `bundler` | extensionless relative imports, `package.json` `exports` honoured |
| `jsx` | `react-jsx` | no `import React` needed |
| `strict`, `noUnusedLocals`, `noUnusedParameters` | `true` | |
| `isolatedModules` | `true` | a re-exported type needs `export type` |
| `skipLibCheck` | `true` | |
| `types` | `vite/client`, `node` | Node globals typecheck in browser code too, because the two configs share this project |
| `paths` | `@/*`, `@tillerly/contracts/*`, `@tillerly/runner/protocol/*`, `@tillerly/ui/*` (→ `../../packages/ui/src/*`, also in `vite.config.ts` and `vitest.config.ts`: the package is read from its sources, D178) | see above |
| `include` | `src`, `vite.config.ts`, `vitest.config.ts` | the tests are typechecked with the app |

Not set: `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `baseUrl`.

[`components.json`](../apps/web/components.json) tells the shadcn CLI what to generate and where (co-owned with [design-system](design-system.md)): style `radix-nova`, `rsc: false`, `tsx: true`, `rtl: false`, Tailwind with no config file, CSS in the package's `global.css` (`../../packages/ui/src/global.css`), base colour `neutral`, CSS variables, no prefix, icons `lucide`, menus `default` with a `subtle` accent, no extra registries. Its `aliases` decide where `npx shadcn add` writes, all in the package (D178, shadcn's monorepo layout, the package's own [`components.json`](../packages/ui/components.json) saying the same): `ui` → `@tillerly/ui/atoms`, `hooks` → `@tillerly/ui/hooks`, `utils` → `@tillerly/ui/lib/utils`, `components` → `@tillerly/ui/molecules`, `lib` → `@/lib`.

## Enforcing the direction

ESLint ([`eslint.config.mjs`](../eslint.config.mjs), `npm run lint`, in `verify`) holds the no-spread rule, `no-explicit-any`, `no-nested-ternary` and the contracts' imports; the direction inside the dashboard is not among its rules yet, and the edge between the packages is held by `npm run boundaries` ([`scripts/check-boundaries.mjs`](../scripts/check-boundaries.mjs), in `verify`): `apps/web/src` never imports the Runner but its protocol. Prettier formats it ([`.prettierrc`](../.prettierrc): single quotes, trailing commas, width 100; checked by `npm run verify`, `ui/atoms` left out by [`.prettierignore`](../.prettierignore)).

| Rule | Holds |
| --- | --- |
| zones of `import/no-restricted-paths` or `eslint-plugin-boundaries`: `ui/**` may not import `features/**`, `app/**`, `@tillerly/contracts/**`; `lib/**` may not import `ui/**`, `features/**`; `features/a/**` may import `features/b` only (the barrel); nothing imports `app/**` | the one-way direction, barrels |
| `@typescript-eslint/consistent-type-imports`, and `no-restricted-imports` on `@tillerly/contracts/*` allowing values only from `*.validators` and `*.constants` | contracts are type-only |
| `no-restricted-globals` for `fetch` outside `lib/http/**` | the one boundary |
| `no-restricted-syntax` on palette classes (`(text\|bg\|border\|ring)-(red\|amber\|emerald\|sky\|zinc…)-\d+`) and on `queryKey: [` outside `keys.ts` | theme only; key objects |
| `no-nested-ternary`, `react/no-danger` | the no-ternary rule; no raw HTML |
| `ui/atoms/**` excluded from lint (Prettier already leaves it out), and a check that regenerating them changes nothing | vendored primitives stay unedited |

## Where it lives

| File | Role |
| --- | --- |
| [`apps/web/tsconfig.json`](../apps/web/tsconfig.json) | compiler options, the `@/`, `@tillerly/contracts/*` and `@tillerly/runner/protocol/*` aliases, what is typechecked |
| [`apps/web/components.json`](../apps/web/components.json) | where the shadcn CLI writes, and with which style (co-owned with [design-system](design-system.md)) |
| [`apps/web/vite.config.ts`](../apps/web/vite.config.ts), [`apps/web/vitest.config.ts`](../apps/web/vitest.config.ts) | the bundler's and the tests' copies of the aliases ([build-and-tooling](build-and-tooling.md), [testing](testing.md)) |
| `apps/web/src/features/*/index.ts` | each feature's barrel, e.g. [`features/runs/index.ts`](../apps/web/src/features/runs/index.ts) |
| `apps/web/src/features/*/paths.ts` | the paths of each feature's pages, e.g. [`features/runs/paths.ts`](../apps/web/src/features/runs/paths.ts) |
| `apps/web/src/features/*/pages.tsx` | the descriptors of each feature's pages, e.g. [`features/runs/pages.tsx`](../apps/web/src/features/runs/pages.tsx) ([app-shell](app-shell.md)) |

## Gotchas

- **The aliases are declared three times**, in `tsconfig.json` `paths`, `vite.config.ts` and `vitest.config.ts`. Changing one without the others typechecks and fails at bundle or test time, or the reverse.
- **`components.json` decides where the CLI writes.** A primitive moved by hand without changing `aliases.ui` is recreated at the old place by the next `npx shadcn add`, with imports between primitives pointing there.
- **The barrels are circular.** A key object read at module level in a `queries.ts` (`const INVALIDATES = [runKeys.all]` outside a function) is `undefined` or a TDZ error in whichever barrel loads second. Build invalidation lists inside the hook, and keep a barrel's leaf exports first. `RESOLVERS_CHANGE` ([`features/actors/queries.ts`](../apps/web/src/features/actors/queries.ts)) reads the keys of `runs`, `delivery` and `overview` at module level: it holds because each of those barrels exports its `keys.ts` first. `SECTION` of [`features/runs/run-crumbs.ts`](../apps/web/src/features/runs/run-crumbs.ts) reads `BUILDER_PATH`, `PLANS_PATH` and `TRIAGE_PATH` at module level the same way: it holds because the builder, plans and triage barrels export their `paths.ts` right after their keys, before any module that imports `runs`.
- **Node types are global in browser code.** `types: ["vite/client", "node"]` serves the configs, but it also lets `process.env.X` typecheck in a component, where it is `undefined` at run time (only `import.meta.env.VITE_*` exists in the browser).

## Against the standards

- **ESLint does not hold the direction yet** — none of the zones of the table above is among its rules → the rules table above.
- **No spread, anywhere** (react-frontend "The no-spread rule") — files of `apps/web/src`, its tests included and `ui/atoms/` left out, still spread props, query options and fixtures (`{ ...current, [input]: value }` in [`CredentialForm.tsx`](../apps/web/src/features/connectors/components/CredentialForm.tsx), `{ ...credential, status: 'error' }` in its tests), held as suppressions of [`eslint-suppressions.json`](../eslint-suppressions.json) → each written whole, or by a builder that takes what differs.

## Tests

Nothing checks the import direction, the barrels or the aliases beyond `tsc --noEmit`, `npm run boundaries` (no import of the Runner but its protocol) and the suite itself: a broken alias fails every test that imports through it ([testing](testing.md)).
