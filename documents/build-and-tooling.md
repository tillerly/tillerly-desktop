# Build and tooling

> **Owns** the npm workspaces and their scripts, the Node version, the TypeScript, Nest CLI and Vite configuration of the apps, the Runner's protocol export, the releases by tag (D126), the formatting configuration, the package boundaries check, the documents check and the public text's check, the community's files (the licence, the notice, how to contribute and report) and the checks of a pull request (the gate, the end-to-end tests, the sign-offs).
> **Depends on** [configuration-and-bootstrap](configuration-and-bootstrap.md), [persistence](persistence.md), [api-architecture](api-architecture.md), [testing](testing.md), [runner](runner.md).
> **Depended on by** [web-architecture](web-architecture.md), [testing](testing.md), [runner-app](runner-app.md).

The repository is one npm-workspaces monorepo. Its packages of the product are `apps/api`, the
NestJS service; `apps/runner`, the Runner, the process on a member's machine (D96); `apps/web`, the
React dashboard; `packages/ui`, `@tillerly/ui`, the interface's package the dashboard installs
([design-system](design-system.md#the-interfaces-package-d178)); and `apps/admin`, `@tillerly/admin`,
the control panel's application, which installs it too and is served under `/admin` at the
dashboard's origin (D178, [admin](admin.md)). Two workspaces are no package of the product: `e2e/`,
the end-to-end tests (D131, [testing](testing.md#the-end-to-end-tests)), and
`apps/fake-control-plane`, the fake control plane (D172). **The Runner stands alone**: it imports
nothing of another package of the repository, and is meant to be published with the dashboard
(D172). What the API and
the Runner must agree on — the wire of `/api/runner`: the job, the hello, the stream's events and the
reports, the pairing, the harnesses' reports and usage, the worktrees' listing, the folder scan and
the checkout, and the values those schemas embed (a ticket key, a branch, a slot) — is the Runner's
**protocol**, [`apps/runner/src/protocol/`](../apps/runner/src/protocol/): contract files only (zod,
types, constants; no Nest, no code of the Runner's), 32 files, about 1,150 lines, exported as
`@tillerly/runner/protocol/*`. Generic code — the domain error and its assertions,
`ErrorUtils`, `JsonUtils`, `OptionalUtils`, the prompt renderer, a run's outcome, the
checkout's placeholders and git remotes, how the data directory and the port are resolved — is each
package's own copy, tested where it is. So one file name can exist in two or three places
(`projects/projects.constants.ts` is in the protocol, the API and the Runner, each with its own part;
[Against the standards](#against-the-standards)). They ship from one commit; the API listens on its
own port, on `127.0.0.1`, as the [decisions](../CONTEXT.md#decisions) require (the service runs on
the person's machine, on localhost), on PostgreSQL (D109: Docker Compose in development,
[`compose.yaml`](../compose.yaml)), and serves no dashboard (D106); the Runner is a
process of its own. This node belongs to no bounded context: it is how the packages are installed,
built, started and checked.

```mermaid
flowchart LR
    WEB["apps/web<br/>the dashboard"]
    subgraph API["apps/api: the service, Prisma, PostgreSQL"]
        HM["HarnessesModule<br/>HarnessDescriptors: what it schedules on"]
        GA["its own generic code<br/>DomainError, assert, ErrorUtils, MoneyUtils,<br/>prompt renderer, run outcome, resolveDataDir"]
    end
    subgraph RUN["apps/runner: the Runner, standing alone"]
        HAM["HarnessAdaptersModule<br/>HarnessAdapters: the CLIs it runs"]
        GR["its own generic code<br/>DomainError, assert, ErrorUtils,<br/>prompt renderer, run outcome, resolveDataDir"]
        PROTO["src/protocol: the wire of /api/runner<br/>remote-runner, pairing, harness reports,<br/>worktree listings, folder scans, the job<br/>zod, types and constants only"]
    end
    HAM -- "relative imports" --> PROTO
    API -- "@tillerly/runner/protocol/*" --> PROTO
    RUN -- "HTTP only, never an import" --> API
    WEB -. "@tillerly/contracts/* (types, validators, constants)" .-> API
    E2E["e2e<br/>the end-to-end tests"] -. "@tillerly/contracts/* (the schemas of the answers)" .-> API
    ADMIN["apps/admin<br/>the control panel"] -. "@tillerly/contracts/* (private: never exported)" .-> API
    WEB -. "@tillerly/runner/protocol/*<br/>(a few types and bounds)" .-> PROTO
    API -. "tests only: @runner/*" .-> RUN
    BND{{"npm run boundaries<br/>holds every arrow: no other import crosses"}}
```

What depends on what: the Runner imports nothing of another package — it reaches the API over HTTP
only, and its own code reads its protocol by relative paths; the protocol imports `zod` and itself,
nothing else. The API's sources import the protocol, `@tillerly/runner/protocol/*`, and
nothing else of the Runner; its tests that run both processes import the rest of the Runner
(`@runner/*`). The dashboard imports the API's contract files, type-only but for the validators and
constants (`@tillerly/contracts/*`, D177: the time units and `INTERNAL_ERROR` of `common.constants`,
`ErrorAnswer` and `Page` of `common.types` among them), and the few types and bounds of the protocol it shows (`RunStatus`,
`LogKind`, `HarnessAuthMode` and `harnessAuthModeSchema`, `HarnessUsageWindow`, `MAX_RESOLVERS`,
`ProjectsSource` and `PROJECTS_SOURCES`, `WorktreeUnread`), never the rest of the Runner. The
end-to-end tests import the same contracts, for the schemas they parse the API's answers with, and
nothing else of a package; the control panel imports the contracts too, those of `/api/platform`
among them, which are never published (D178). [`npm run boundaries`](#the-package-boundaries-check) holds these
directions, which the compiler cannot, and holds [the contracts](#the-contracts-d177) to contracts
only. A harness is told in two halves, a hexagon's port and its adapter: its **descriptor** in the
API (`HarnessDescriptor`, `harnesses/descriptors/`: its key, what it guarantees, whether it reads its
plan's usage, what a Runner's report of its servers means — what the API schedules on, with no CLI)
and its **adapter** in the Runner (`HarnessAdapter`: how its CLI is found, checked, prepared and
read), each under its own token (`HARNESS_DESCRIPTORS`, `HARNESS_ADAPTERS`) in its package's own
`HarnessRegistry`. What the two must say alike is in the protocol (the harness's report, its
constants) or held together by a spec of the API, `test/harnesses/claude-harness-pair.spec.ts` (the
same key, the usage read alike, Claude Code's server-name rule the same in both copies); a new harness
is one of each ([harness](harness.md)).

## Workspaces and packages

| Package | Path | Module system | Role |
| --- | --- | --- | --- |
| `tillerly` (private) | [`package.json`](../package.json) | — | Declares the workspaces `packages/ui`, `apps/runner`, `apps/api`, `apps/web`, `apps/admin`, `apps/fake-control-plane` and `e2e`, `engines.node: ">=22"`, the devDependencies `concurrently` 10.0.5 and `prettier` 3.9.9, and the scripts below |
| `@tillerly/api` (private) | [`apps/api/package.json`](../apps/api/package.json) | CommonJS (no `"type"`) | `@tillerly/runner` 0.1.0 (the workspace link, for its protocol), NestJS 12, `@nestjs/throttler` 6.7.1 (the rate limits, D97), Prisma 7 + `@prisma/adapter-pg` 7.10.0 (and `pg`, its dependency; D109), `@modelcontextprotocol/sdk`, zod 4; dev: Nest CLI, Prisma CLI, TypeScript 6.0.3, Vitest 5.0.3, `tsx`, `@nestjs/testing` 12.1.2 (D121) |
| `@tillerly/runner` (private, D187: Tillerly Desktop's part, published on its own to no registry; [below](#the-runners-package-d117)) | [`apps/runner/package.json`](../apps/runner/package.json) | CommonJS (no `"type"`) | `@nestjs/common`, `@nestjs/core`, `@nestjs/schedule`, `@modelcontextprotocol/sdk`, `reflect-metadata`, `rxjs`, zod 4, and for the [Runner app](runner-app.md) (D157) `electron` 45.4.1 and `i18next` 26.4.2 — no package of the repository, no Prisma, no database; dev: TypeScript 6.0.3, Vitest 5.0.3, esbuild 0.28.2 (its bundle), and the app's window, bundled by Vite, at the dashboard's versions: Vite 8.3.1, `@vitejs/plugin-react`, React 19.3.0, `react-i18next`, Tailwind 4.3.3 (`@tailwindcss/vite`, `tw-animate-css`), `radix-ui`, `class-variance-authority`, `cn`, `lucide-react`, `shadcn` (its `tailwind.css`), `@fontsource-variable/geist`. Its `exports` open one door, `./protocol/*`: `@tillerly/runner/protocol/<folder>/<file>` is `dist/protocol/<folder>/<file>.js`, its types `dist/protocol/<folder>/<file>.d.ts`; Node refuses any other path of the package (`ERR_PACKAGE_PATH_NOT_EXPORTED`). Its `bin` is `tillerly-runner` (`bundle/main.js`, the shebang of `src/runner/main.ts` kept), its `files` the `bundle` alone, no `publishConfig`, its `engines.node` `>=22.12` (the CommonJS that can `require()` NestJS 12's ESM) and its `os` `darwin` and `linux` (npm refuses it on Windows); [`package.spec.ts`](../apps/runner/test/runner/package.spec.ts) holds the manifest to it — private, with no `publishConfig` —, its name, its command and Node to the protocol's `RUNNER_PACKAGE`, `RUNNER_BIN` and `RUNNER_NODE_MIN` (beside `RUNNER_SERVICE_INSTALL`, which the Runner's refusals say) |
| `@tillerly/fake-control-plane` (private, D172) | [`apps/fake-control-plane/package.json`](../apps/fake-control-plane/package.json) | CommonJS (no `"type"`) | zod 4 alone; dev: TypeScript 6.0.3, Vitest 5.0.3, `tsx` 4.23.15 (the API's, which runs `npm run fake` from its sources with the aliases of its `tsconfig.json`), `@types/node`. Scripts `fake`, `typecheck`, `test`; its tests in `npm test` and its typecheck in `npm run typecheck` ([fake-control-plane](fake-control-plane.md)) |
| `@tillerly/e2e` (private, D131) | [`e2e/package.json`](../e2e/package.json) | CommonJS (no `"type"`) | dev only: `@playwright/test` 1.64.1, `pg` 8.23.1 (its database made again at each run), TypeScript 6.0.3; scripts `e2e` (`playwright test`) and `typecheck`. It imports no package of the repository ([below](#the-package-boundaries-check)) |
| `@tillerly/ui` (private, D178) | [`packages/ui/package.json`](../packages/ui/package.json) | ESM (`"type": "module"`) | As `peerDependencies`, React and React DOM 19, i18next and react-i18next, react-router 8 — the applications' own, also its `devDependencies` for its tests —; as `dependencies`, the shadcn/ui runtime (`radix-ui`, `class-variance-authority`, `cn`, `lucide-react`, `cmdk`, `sonner`, `next-themes`, `@shadcn/react`, `react-resizable-panels`, `react-day-picker`, `recharts`), CodeMirror and Lezer (the editor's organisms), `react-markdown` + `remark-gfm`, Tailwind 4 and the theme's CSS (`tw-animate-css`, `shadcn`, the Geist fonts), at the dashboard's versions; dev: TypeScript, Vitest, jsdom, Testing Library. No `exports`, nothing built: an application reads its sources through the alias `@tillerly/ui/*`, as it reads the Runner's protocol; scripts `typecheck` and `test` |
| `@tillerly/web` (private) | [`apps/web/package.json`](../apps/web/package.json) | ESM (`"type": "module"`) | `@tillerly/ui` 0.1.0 (the workspace link), React 19, react-router 8, TanStack Query 5, i18next 26 + react-i18next 17, zod 4 (the contract's validators), Tailwind CSS 4, shadcn/ui runtime; dev: Vite 8.3.1, TypeScript 6.0.3, Vitest 5.0.3, jsdom, Testing Library, MSW 3 |
| `@tillerly/admin` (private, D178) | [`apps/admin/package.json`](../apps/admin/package.json) | ESM (`"type": "module"`) | `@tillerly/ui` 0.1.0, React 19, react-router 8, TanStack Query 5, i18next + react-i18next, zod 4, next-themes, lucide-react, the CodeMirror view its block's editor names, Tailwind 4; dev: Vite 8.3.1, `@vitejs/plugin-react`, TypeScript, Vitest, jsdom, Testing Library, MSW 3 — the dashboard's versions. Scripts `dev`, `build`, `typecheck`, `preview`, `test`. Reads the API's contracts as `@tillerly/contracts/*` and the package from their sources, as the dashboard does ([admin](admin.md)) |

Every version in the five `package.json` files is exact (no `^` or `~`). One `package-lock.json`
(lockfile version 3) sits at the root; every package is hoisted to the root `node_modules/`, where
`@tillerly/runner` is a link to `apps/runner`, the API's and the web's to theirs
(`apps/api/node_modules/` holds only caches — `.vite`, `.vite-temp` and `.cache/jiti` — and `apps/web/node_modules/` a few packages npm could not hoist).

## Node version

- [`.nvmrc`](../.nvmrc) pins `24`. The root `engines.node` is `>=22`; neither app declares `engines`.
- The toolchain asks for more than `>=22`: `vitest` 5.0.3 declares `^22.12.0 || ^24.0.0 || >=26.0.0`,
  `prisma` 7.10.0 `^20.19 || ^22.12 || >=24.0`, `vite` 8.3.1 `^20.19.0 || >=22.12.0` (their
  `package.json` under `node_modules/`).
- `@nestjs/core` 12 is `"type": "module"` while `apps/api` compiles to CommonJS: the API works only
  on a Node that can `require()` ESM, which the backend skill puts at 22.12
  ([`SKILL.md`](../.claude/skills/nestjs-backend/SKILL.md), "Stack facts").

## Scripts

Root ([`package.json`](../package.json)):

| Script | Runs |
| --- | --- |
| `npm run dev` | `db:up`, then the Runner's `build`, then `concurrently -n protocol,api,web,admin -c gray,blue,magenta,cyan` over the Runner's `watch` (named `protocol`: the API restarts on its output) and the `dev` of the API, of the web and of the control panel (Vite on 5174, `TILLERLY_ADMIN_PORT`, which the web's Vite forwards `/admin` to, [admin](admin.md#served-under-admin)). **No Runner**: a Runner on the contributor's machine is their service's (`tillerly-runner service`, the Runner app) or the repository's started by hand, the Runner's `dev` ([runner](runner.md)) — never both, they share `~/.tillerly` and the API takes one (`409 RUNNER_ALREADY_CONNECTED`) |
| `npm run build` | the `build` of the Runner, the API (which ends with its output check, and reads the Runner's built protocol), then the web (sequential, `&&`) |
| `npm start` | `concurrently -n api,runner -c blue,green` over the API's `start` and the Runner's |
| `npm run runner:build` | `npm run bundle -w @tillerly/runner`: the Runner's bundle, `apps/runner/bundle/main.js`, which Tillerly Desktop carries ([below](#the-runners-package-d117)). It builds the Runner's `dist/` too, which `npm run dev`'s `protocol` watches: the API may restart once |
| `npm run package` | `npm run package -w @tillerly/runner`: Tillerly Desktop's installer for this system and its architecture, in `apps/runner/release/` (D181) — a DMG on macOS, the AppImage on Linux —, signed only when `CSC_LINK` or `CSC_NAME` is set, notarized only when the App Store Connect key's three variables are set too, and said unsigned otherwise. Never published |
| `npm run runner` | `npm run start -w @tillerly/runner --`: a Runner alone, `npm run runner -- --url <control plane> --name <machine> --no-browser` with another control plane (in `https`, but on `127.0.0.1` and `localhost`), another name, or no browser opened on its link; not paired, it prints the code and the link its member pairs it with ([runner](runner.md#pairing-d54-d75)) |
| `npm test` | the tests of the API, the Runner, the interface's package, the web, then the control panel (sequential, `&&`: a failing suite skips the next) ([testing](testing.md)) |
| `npm run typecheck` | the typecheck of the Runner, the API, the interface's package (alone, with its own words), the web, the control panel, then the end-to-end tests |
| `npm run e2e` | `db:up`, then `playwright test` in `e2e/`: the API and the dashboard built into `e2e/.stack/` and started on their own database and ports (4191, 4192), the vendors faked (4193) — never `apps/*/dist`, 4100 or 5173, so it runs beside `npm run dev`. Not part of `verify` (D131); arguments after `--` go to Playwright (`npm run e2e -- tests/projects.spec.ts`). Chromium once: `npx -w @tillerly/e2e playwright install chromium` ([testing](testing.md#the-end-to-end-tests)) |
| `npm run boundaries` | `node scripts/check-boundaries.mjs`: what each package may import of the others, and the contracts contracts only ([below](#the-package-boundaries-check)) |
| `npm run contracts:export -- <folder>` | `node scripts/export-contracts.mjs`: writes the API's contracts as the package `@tillerly/contracts` into an empty folder ([below](#the-export)). Not part of `verify` |
| `npm run e2e:desktop` | `npm run e2e -w @tillerly/runner`: Tillerly Desktop's own end-to-end specs, through Electron against the fake control plane — no API, no database, no stack ([runner-app](runner-app.md#tests)). Not part of `verify`, and needs no e2e lock: every port is its own |
| `npm run docs` | `node scripts/check-documents.mjs`: the documents check, structure only |
| `npm run docs:changed` | the same with `--changed`: structure and alignment with the working tree |
| `npm run format` · `npm run format:check` | `prettier --write .` · `prettier --check .`, within `.prettierignore` |
| `npm run lint` · `npm run lint:prune` | `eslint .` · `eslint . --prune-suppressions`, which drops from `eslint-suppressions.json` the suppressions whose violation is gone (D165) |
| `npm run verify` | `db:up && format:check && lint && typecheck && boundaries && test && docs:changed && e2e:changed && public-text` |
| `npm run public-text` | `node scripts/check-public-text.mjs`: what the public text may not say, refused ([below](#the-public-texts-check-d187)) |
| `npm run e2e:changed` | `node scripts/check-e2e.mjs`: a change of the API, the dashboard, the control panel or the interface's package with no end-to-end spec changed is refused ([below](#the-end-to-end-check-d131)) |
| `npm run db:up` · `npm run db:down` | `node scripts/database.mjs up`: refuses below 5 GB free on the repository's disk (`scripts/disk-space.mjs`; `TILLERLY_SKIP_DISK_CHECK=1` goes ahead), then stops at once, saying to open Docker, when `docker info` fails, else `docker compose up --detach --wait`, handed `TILLERLY_DATABASE_PASSWORD` alone from the shell or `apps/api/.env` · `database.mjs down`: `docker compose down`, the volume kept ([persistence](persistence.md)) |

API ([`apps/api/package.json`](../apps/api/package.json)):

| Script | Runs | Notes |
| --- | --- | --- |
| `postinstall` | `prisma generate` | On every `npm install`. Writes the client into `apps/api/src/generated/prisma` (ignored by git) |
| `dev` | `prisma migrate deploy && tsc -p tsconfig.build.json && TILLERLY_ENV=development concurrently -k --raw "tsc -p tsconfig.build.json --watch --preserveWatchOutput" "node --watch-path=dist --watch-path=../runner/dist/protocol dist/main.js"` | Applies pending migrations to the database of the data directory, once; compiles the API once, then keeps two processes (`-k`: one ends, both do): `tsc` watching its sources, and `node` running `dist/main.js` in development (`TILLERLY_ENV`: the development seed signs in, [configuration-and-bootstrap](configuration-and-bootstrap.md)), restarted at every change of its own output **or of the Runner's protocol** (`../runner/dist/protocol`, which the root `dev` rebuilds with the Runner's `watch`). `concurrently` is the root's devDependency. Never cleans `dist/` (Gotchas) |
| `build` | `prisma generate && nest build && node scripts/check-build-output.mjs` | Deletes `apps/api/dist/` first (`deleteOutDir`), then `tsc` with `tsconfig.build.json`, then fails if a source file has no output (below). Needs the Runner built: it reads the protocol's declarations |
| `start` | `node dist/main.js` | Needs a previous `build`, and a database migrated: it applies no migration (D126) |
| `migrate` | `prisma migrate deploy` | The migrations, by hand: a release's `deploy-server` applies them itself, before it touches the service |
| `db:migrate` | `prisma migrate dev` | Creates a migration, against the real data directory: see [persistence](persistence.md) before running it |
| `typecheck` | `tsc --noEmit -p tsconfig.json` | Checks `src`, `test`, `prisma.config.ts` and `vitest.config.mts` |
| `test` | `vitest run --exclude 'test/capacity/**' --exclude 'test/budget/**' && npm run test:capacity` | Every spec but the capacity and budget ones, then those. Configuration in [testing](testing.md) |
| `test:capacity` | `vitest run --no-file-parallelism test/capacity test/budget` | The specs of contention and of the statement budget, alone and one at a time: beside the other specs they measure the machine's load ([testing](testing.md#the-integration-tests)) |

Runner ([`apps/runner/package.json`](../apps/runner/package.json)):

| Script | Runs | Notes |
| --- | --- | --- |
| `build` | `tsc -p tsconfig.build.json` | `dist/runner/main.js` and the rest of `src/` under `dist/`, with declarations (`dist/protocol/**/*.d.ts` are what the API's build reads); the build information inside `dist/` |
| `bundle` | `npm run build && npm run bundle:main && npm run bundle:app && npm run bundle:dashboard` | The package Tillerly Desktop carries (D117): `tsc` first, for the decorators' metadata Nest injects by, then esbuild on its output, then its app, then the dashboard built into it (D180); `bundle/` is ignored by git and Prettier |
| `bundle:main` | `esbuild dist/runner/main.js --bundle --platform=node --format=cjs --target=node22.12 --packages=external --minify --keep-names --legal-comments=none --outfile=bundle/main.js` | The Runner's own code in one minified file, the classes' names kept, every dependency left to npm (`--packages=external`), no source map |
| `bundle:app` | esbuild of `dist/runner-app/main.js` into `bundle/app/main.js` (as the Runner's), of `dist/runner-app/preload.js` and `dist/runner-app/dashboard-preload.js` into `bundle/app/` (everything inlined but `electron`: a sandboxed preload requires nothing else), `vite build --config window/vite.config.mts` into `bundle/window/`, `assets/` copied to `bundle/assets/`, and `scripts/write-release.mjs`: `bundle/app/release.json`, the release's control plane, from `TILLERLY_RELEASE_URL` when the build is given one (D180) | The [Runner app](runner-app.md) (D157), Tillerly Desktop's shell (D180), from the `dist/` the build or `npm run dev`'s `protocol` wrote |
| `bundle:dashboard` | `vite build ../web --outDir ../runner/bundle/dashboard` | The dashboard built into the application (D180): the bundle's only step that reads another package's sources, at build time — the Runner's code imports nothing of it (`npm run boundaries`) |
| `app:dev` | the Runner built, `bundle:main`, `bundle:app`, then `tillerly-runner app --url http://127.0.0.1:4100` with `TILLERLY_DASHBOARD_SERVER=http://localhost:5173` | Tillerly Desktop in development: its window's pages from `npm run dev`'s Vite, HMR included, its `/api` to `npm run dev`'s API |
| `package` | `npm run bundle && node scripts/package.mjs [--arch arm64\|x64]` | Tillerly Desktop's installer (D181): `scripts/package-config.mjs` writes electron-builder's configuration — `app.tillerly.desktop`, `tillerly://` in `Info.plist` and the desktop entry, the feed `tillerly/tillerly` on GitHub written into `app-update.yml` —, `scripts/package.mjs` builds it with `publish: never`, from the Electron npm installed when the architecture is this machine's. The GitHub Actions workflow runs it on each architecture's runner |
| `app` | `npm run bundle && node bundle/main.js app` | The Runner app started from the repository, as `tillerly-runner app` starts it: it drives the Runner of the bundle, so the contributor's own service |
| `watch` | `tsc -p tsconfig.build.json --watch --preserveWatchOutput` | The `protocol` process of `npm run dev`: rebuilds `dist/` at every change of `src/`, so the API restarts on a change of the protocol. The Runner process does not restart: it runs what it loaded |
| `dev` | `node scripts/wait-for-api.mjs && node dist/runner/main.js` | The repository's Runner, started by hand beside `npm run dev` (`npm run dev -w @tillerly/runner`, the service stopped), on the `dist/` `npm run dev` built and watches: started once the API listens on `TILLERLY_PORT`. **Not watched**: the API's restarts leave it running, which is its purpose; a change to its code needs it started again |
| `start` | `node dist/runner/main.js` | The Runner process of `npm start` and `npm run runner` (its arguments passed on: `--url`, `--name`, `--no-browser`); the package's `tillerly-runner` runs the same code, bundled; not paired, it asks to be paired every 3 s (`PAIRING_ASK_EVERY_MS`), and once paired it connects again after 0.5 to 3 s (`RECONNECT_DELAYS_MS`) while the control plane is down, so it needs no wait |
| `typecheck` | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p window/tsconfig.json` | Checks `src`, `test` and `vitest.config.mts`, no `paths`: it reads nothing of another package; then the app's window (`window/`: DOM, JSX, `@/` its own `src`, `@runner/` the Runner's sources) |
| `test` | `vitest run` | Configuration in [testing](testing.md) |

Web ([`apps/web/package.json`](../apps/web/package.json)):

| Script | Runs |
| --- | --- |
| `dev` | `vite` (port 5173) |
| `build` | `tsc --noEmit -p tsconfig.json && vite build` (output: `apps/web/dist/`) |
| `typecheck` | `tsc --noEmit -p tsconfig.json` |
| `test` | `vitest run`: configuration in [testing](testing.md) |
| `preview` | `vite preview`; no other script uses it |

Every Prisma command loads [`apps/api/prisma.config.ts`](../apps/api/prisma.config.ts), which reads
`apps/api/.env` as the app does (`loadEnvironmentFile` of the API's
[`paths.ts`](../apps/api/src/config/paths.ts)) and gives the CLI `DATABASE_URL`, empty without one:
`prisma generate` needs no database. It imports `paths.ts` by its relative source path, and `paths.ts`
imports only Node's: the CLI loads it at `postinstall`, before any package is built. Details of the
environment file are in [configuration-and-bootstrap](configuration-and-bootstrap.md), of the
database in [persistence](persistence.md).

## TypeScript

[`apps/api/tsconfig.json`](../apps/api/tsconfig.json) (the typecheck, the editor, Vitest's types):

| Group | Options |
| --- | --- |
| Modules | `module` and `moduleResolution` `nodenext`, `resolvePackageJsonExports`, `esModuleInterop`, `allowSyntheticDefaultImports`, `isolatedModules` |
| Decorators | `experimentalDecorators`, `emitDecoratorMetadata` (Nest's DI reads the metadata) |
| Output | `target` `ES2023`, `sourceMap`, `removeComments`, `incremental` — no `outDir` nor `rootDir`: the typecheck reads the Runner's sources (its protocol, and the rest for the tests), which are outside the API, and TypeScript refuses a source out of `rootDir` (`TS6059`) even with `noEmit` |
| Paths | `@tillerly/runner/protocol/*` → `../runner/src/protocol/*` (the protocol's sources: no build needed to typecheck or test), `@runner/*` → `../runner/*` (the Runner's code, for the tests that run both processes) |
| Strictness present | `strict: true`, `noUnusedLocals`, `noUnusedParameters` |
| Strictness switched off | `strictPropertyInitialization: false` |
| Strictness absent | `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax` |
| Other | `types: ["node"]`, `skipLibCheck`; `include`: `src`, `test`, `prisma.config.ts`, `vitest.config.mts` |

[`apps/api/tsconfig.build.json`](../apps/api/tsconfig.build.json) extends it for `nest build` and the
two `tsc` of `npm run dev`: `outDir` `./dist`, `rootDir` `./src`, `tsBuildInfoFile` `./dist/tsconfig.build.tsbuildinfo`,
`paths` `{}`, `include` `src`, `exclude` `node_modules`, `test`, `dist`. Because the root is `src`, the
output is `dist/main.js`, `dist/<module>/…` and `dist/generated/prisma/…` (the generated client is
under `src/`, so `tsc` compiles it). With no paths, `@tillerly/runner/protocol/…` resolves
through `node_modules/` and the Runner's `exports` to `apps/runner/dist/protocol/`: **the Runner is
built before the API**, the protocol's declarations read as a library's; at run time the API's
`dist/` requires the protocol's JavaScript the same way.

[`apps/runner/tsconfig.json`](../apps/runner/tsconfig.json) and
[`tsconfig.build.json`](../apps/runner/tsconfig.build.json) are the API's two, for the Runner: the same
options but `incremental` (set by the build only) and **no `paths`** — it reads nothing of another
package; `include` `src`, `test`, `vitest.config.mts`. The build: `rootDir` `./src`, `outDir`
`./dist`, `declaration` (the protocol's `.d.ts`, which the API's build reads), `incremental` with
`tsBuildInfoFile` `./dist/tsconfig.build.tsbuildinfo`.

[`apps/web/tsconfig.json`](../apps/web/tsconfig.json) (typecheck only, `noEmit`; Vite does the
transform):

| Group | Options |
| --- | --- |
| Modules | `module` `ESNext`, `moduleResolution` `bundler`, `isolatedModules`, `jsx` `react-jsx` |
| Output | `target` `ES2022`, `lib` `ES2025` (for `Intl.DurationFormat`), `DOM`, `DOM.Iterable`, `noEmit` |
| Strictness present | `strict: true`, `noUnusedLocals`, `noUnusedParameters` |
| Strictness absent | `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, `verbatimModuleSyntax` |
| Other | `types: ["vite/client", "node"]`, `paths: { "@/*": ["./src/*"], "@tillerly/contracts/*": ["../api/src/*"], "@tillerly/runner/protocol/*": ["../runner/src/protocol/*"] }`, `skipLibCheck`; `include`: `src`, `vite.config.ts`, `vitest.config.ts` |

## The Nest CLI and the build information

[`apps/api/nest-cli.json`](../apps/api/nest-cli.json): `sourceRoot` `src`, `collection`
`@nestjs/schematics`, `compilerOptions.deleteOutDir: true`, `compilerOptions.tsConfigPath`
`tsconfig.build.json`. No `builder` is set, so the CLI compiles with `tsc`.

`incremental: true` (inherited by `tsconfig.build.json`) keeps TypeScript's build information between
compiles, and `tsconfig.build.json` puts it inside the output: `tsBuildInfoFile`
`./dist/tsconfig.build.tsbuildinfo`. `deleteOutDir` removes `dist/` before compiling, and the build
information with it, so the next compile starts from nothing and emits every file. That closes the
trap the backend skill states as a fact ([`SKILL.md`](../.claude/skills/nestjs-backend/SKILL.md),
"`incremental` and `deleteOutDir` disagree"): `dist/` deleted, the build information kept beside the
tsconfig, `tsc` believing unchanged files already emitted and reporting success while emitting nothing
for them. The installed `@nestjs/cli` 12.0.8 also deletes the build information it resolves
(`deleteOutDirIfEnabled`, for `nest build`; no script runs `nest start`). A compile outside
the CLI — `npm run dev`'s `tsc` — deletes nothing, and after `dist/` was removed by hand
(`rm -rf apps/api/dist && npx tsc -p tsconfig.build.json`) it rebuilds everything too, the build
information having gone with `dist/`.

**The output check.** `npm run build` (API) ends with
[`apps/api/scripts/check-build-output.mjs`](../apps/api/scripts/check-build-output.mjs). It lists every
`src/**/*.ts` (`.d.ts` excluded, `src/generated/` included) and fails with "The build emitted nothing
for N source files:" and their paths when a `dist/**/*.js` is missing; otherwise it prints "Build
output complete: every source file of src/ has its .js in dist." `--dist <dir>` checks another output
directory. It checks presence, not freshness: a `.js` whose source was deleted passes, and so does a
stale one.

The typecheck has its own build information: `tsc --noEmit -p tsconfig.json` with `incremental`
and no `outDir` writes `tsconfig.tsbuildinfo` beside the tsconfig (`apps/api/`; the Runner's typecheck keeps none),
ignored by git (`*.tsbuildinfo`); a typecheck that trusts it wrongly is fixed by deleting it.

## Vite

[`apps/web/vite.config.ts`](../apps/web/vite.config.ts):

- **Plugins**: `@vitejs/plugin-react`, `@tailwindcss/vite`, and `wait-for-api` (below).
- **Aliases**: `@` → `apps/web/src`, `@tillerly/contracts` → `apps/api/src` (D177: the name the
  package of the export has, read from the API's sources while the dashboard lives here), `@tillerly/ui` →
  `packages/ui/src` (the interface's package, read from its sources, D178) and `@tillerly/runner/protocol`
  → `apps/runner/src/protocol` (`fileURLToPath(new URL(…, import.meta.url))`): the contract files of
  the API, whose types are erased and whose validators and constants are the values the dashboard
  imports ([web-architecture](web-architecture.md#the-aliases)), and the Runner's protocol — what an
  API contract file imports of it, and the few types and bounds the dashboard shows —, read from its
  sources since the Runner's build is CommonJS, which a browser cannot link. The same four aliases are
  stated in `apps/web/tsconfig.json` (`paths`) and in `apps/web/vitest.config.ts`.
- **The control panel** (D178): `adminPort = Number(process.env.TILLERLY_ADMIN_PORT ?? 5174)`,
  beside `dashboardPort`; the proxy forwards `^/admin(/|$)` to `http://127.0.0.1:<adminPort>`
  (`changeOrigin: false`, `ws: true` for the panel's hot reload), in development and in `vite preview`
  alike, and the `admin-root` plugin redirects `/admin` and `/admin?…` to `/admin/` before the proxy —
  the panel's own server answers only under its base. `/admin` is written once, `CONTROL_PANEL_ROOT`
  of [`src/lib/pages/control-panel.ts`](../apps/web/src/lib/pages/control-panel.ts), a module of no
  import that the config and the dashboard's `ToControlPanel` both read. The panel's own `vite.config.ts` is
  [admin](admin.md)'s.
- **Dev server**: `server.port: 5173` with `strictPort: true`, `server.proxy: { '/api': { target:
  'http://127.0.0.1:<apiPort>', changeOrigin: false } }`, with `apiPort = Number(process.env.TILLERLY_PORT ?? 4100)`. Only `/api` is
  proxied; `/mcp` is not (the agents reach it through their Runner's relay, which calls the API directly, D94). `strictPort` makes Vite fail when 5173 is
  taken instead of moving to 5174: the API accepts the dashboard's `Host` and `Origin` on 5173 only
  (`dashboardDevPorts`, in development only, [security](security.md)), so on another port every write would be refused. The
  proxy keeps the browser's `Host` and `Origin` (`changeOrigin: false`, stated: see the Gotchas). No `build` options: the output is
  Vite's default `dist/`.
- **`wait-for-api`** (`apply: 'serve'`, development only): a middleware that, for every request whose
  URL starts with `/api`, opens a TCP connection to `127.0.0.1:<apiPort>` and retries every
  `API_POLL_MS` (200 ms) until it connects or `API_WAIT_MS` (30 000 ms) has passed, then hands the
  request to the proxy either way. The comments say why: "the API restarts at every change: the calls
  of the dashboard wait for it to listen, instead of failing in the proxy", "The middlewares of a
  plugin run before the proxy", and "Beyond this the API is down, not starting: the call goes on and
  the proxy says why."

## Development and production topology

```
npm run dev                                         npm run build && npm start
───────────                                         ──────────────────────────
browser ─► http://localhost:5173  (Vite, HMR)       (no dashboard: D106, the proxy's online)
              │  /api/* (wait-for-api, then proxy)
              ▼
           http://127.0.0.1:4100  (node --watch dist/main.js)   node dist/main.js
              /api/*  REST    /mcp  agents (relayed)              /api/*  REST    /mcp  agents (relayed)
              /api/runner ◄── Runner                              /api/runner ◄── Runner
                                                                  everything else: 404
      apps/runner: node dist/runner/main.js (not restarted)  apps/runner: node dist/runner/main.js
              the harnesses' process groups                       the harnesses' process groups
```

- The API listens on `127.0.0.1` (`LOCAL_HOST`) and `TILLERLY_PORT` (4100 by default, `DEFAULT_PORT`),
  both of the API's [`local.constants.ts`](../apps/api/src/config/local.constants.ts), with the
  global prefix `api` except `mcp` ([`edge.ts`](../apps/api/src/common/edge.ts), which `main.ts` calls,
  [`app-config.ts`](../apps/api/src/config/app-config.ts)).
- The API serves no dashboard (D106): `apps/web/dist`, which `npm run build` makes, is not served
  by it; online the proxy (Caddy) serves it, one origin with the API (D106). The API's own paths
  ([`api-paths.ts`](../apps/api/src/config/api-paths.ts), `API_PATHS`) hold `promptsDir` only, beside
  the API's `AppConfig`, which names no path of its code.
- `TILLERLY_PORT` is read by the API and by the Runner, each through its own `resolvePort` (the Runner asks
  `http://127.0.0.1:<port>` when started with no `--url`), by the Vite config and by
  `wait-for-api.mjs`: every process of `npm run dev` inherits it from the shell, and `TILLERLY_DATA_DIR`
  too — the repository's Runner, started by hand, keeps its credentials and its `runs/` in the same data directory;
  a second Runner on one machine needs its own (`TILLERLY_DATA_DIR=<folder> npm run runner`).
- The Runner process ([runner](runner.md)) is a package of its own, `apps/runner`, compiled by `tsc`
  (no Nest CLI) to `apps/runner/dist/runner/main.js`; the same build writes `dist/protocol/`, which
  the API runs. Ctrl+C on `npm start`, or on the repository's Runner, reaches the Runner process: it stops the
  harnesses, the API records nothing, and the next start marks the runs interrupted.

## Formatting and linting

- [`.prettierrc`](../.prettierrc): `singleQuote: true`, `trailingComma: "all"`, `printWidth: 100`.
- Prettier (`prettier` 3.9.9, a root devDependency) formats every package: `npm run format` writes,
  `npm run format:check` checks, and `npm run verify` starts with the check (decision row "Prettier
  formats the code, and the gate checks it", [CONTEXT.md](../CONTEXT.md#decisions)).
- [`.prettierignore`](../.prettierignore) leaves out the vendored primitives (`packages/ui/src/atoms/`,
  which the shadcn CLI writes with double quotes and no semicolons, and which are never edited), the
  generated Prisma client, `dist/`, the lockfile, every Markdown file (wrapped by hand), `documents/`
  (its `graph.json` is written by its own generator), `.claude/`, `loadtest/`, a contributor's local folder git does not see (`.git/info/exclude`), so that its files never fail the gate, and `apps/api/.published-runners/`, the protocols of the published Runners the compatibility spec takes out of their tags (D137, [runner](runner.md#tests)), and `design/`, the designer's handoff of the dashboard, kept as delivered (D145).
- Prettier does not break a string, a comment or a test's name: thousands of lines of the two apps'
  sources are still longer than 100 characters, most of them test names.
- **ESLint holds the rules a machine can read** (D165): `eslint` 10.15.0,
  `typescript-eslint` 8.74.0 and `eslint-plugin-sonarjs` 4.2.2, root devDependencies, configured in
  [`eslint.config.mjs`](../eslint.config.mjs) for every package's `src/` and `test/`, for `e2e/` and
  for the Runner's window (`apps/runner/window/src/`) — not the vendored primitives (`packages/ui/src/atoms/`,
  `apps/runner/window/src/ui/atoms/`), the generated client, `dist/`. `npm run lint` runs it, typed
  (`projectService`), in about twenty seconds, and `npm run verify` runs it after the format check.
  Each rule is there because a defect of its kind was written and a review found it, and its comment
  in the configuration says which:

  | Rule | What it refuses |
  |---|---|
  | `sonarjs/cognitive-complexity` (6), `complexity` (8), `max-depth` (3), `no-nested-ternary` | a function hard to follow: the first `ticketsOf` of GitLab's tracker measured 7 and 11, rewritten 1 and 2. Off for the complexity of tests, which are lists of cases |
  | `sonarjs/no-duplicate-string` (3) | a literal written three times or more: named once, a constant or a util (CLAUDE.md, "Every file read and rewritten"). Off in the tests, whose cases say their own words |
  | `no-restricted-syntax`, the no-spread selectors | a spread, a JSX spread, a destructuring rest, a merge by `Object.assign` (CLAUDE.md §3) |
  | `no-restricted-syntax`, the unchecked cut | `slice` or `substring` at an `indexOf`: -1 cuts in silence |
  | `no-restricted-syntax`, the silent catch (`NO_SILENT_CATCH`) | a `.catch(...)`, or the second handler of a `.then(ok, handler)`, whose handler takes no argument and answers an empty value — `[]`, `null`, `false`, `undefined` or an empty block: "I could not look" read as "there is nothing", and a security check built on it fails open in silence ("A security check never fails open in silence", `standards-review`). The failure expected is read with a schema — the Runner's `FileFailureUtils.absentOr`, a path not there — and any other is thrown |
  | `no-restricted-syntax`, a parameter typed by an object literal (`NAMED_PARAMETER_TYPES`), in the sources and the tests | a shape with no name — a database's refusal typed `(error: { code?: string })` where pg names it `DatabaseError`; a destructured parameter is not read by it. Every site has a named shape — an interface beside its test, a type the code already has (`CiLogTail`, `NewFollowUp`, `DomainError`), `FakeJiraSearch` of the fake vendors, `StringLength` and `StringMaxLength` of the forms' bounds —, and none is suppressed |
  | `no-restricted-syntax`, a table's entry cast (`CASES_CAST_ONCE`) | a handler read from a table by its key and cast to the union — `this.outcomes[scan.outcome] as (…) => ScanView` —; every form, `as`, `as unknown as`, an alias of the function's type, the angle brackets. The one place of each package that casts is exempt, its other rules restated: the fake's `CasesUtils`, the dashboard's `viewOf` (`lib/kind-views.ts`) |
  | `no-restricted-syntax`, more than four parameters | a parameter object not yet named; a constructor is left out (its collaborators are injected), and a test's table of cases |
  | `no-restricted-syntax`, in `apps/api/src/providers/` but its `*.validators.ts` | `?? []` and `?? ''` — a vendor's missing field is settled in its schema —, and an empty text passed in a call's object to fit a signature |
  | `no-restricted-properties`, the scanner alone (`NO_BARE_SCANNER`), in every script the lint reads, its JavaScript included | `ts.createScanner`: run without the grammar it takes JSX text and a template's text after a substitution for code, so the comments it reports are wrong both ways; the syntax tree's `getLeadingCommentRanges` and `getTrailingCommentRanges` give them |
  | `@typescript-eslint/no-unnecessary-condition` | a `??` or a `?.` on what is never missing |
  | `@typescript-eslint/no-explicit-any`, `no-non-null-assertion`, `no-floating-promises` | the typing rules of the standards, and a promise nobody awaits |
  | `no-restricted-syntax`, in `apps/api/src`: an interface named `…View` | a view the API answers declared as an interface: it is a zod schema of the module's validators, its type `z.infer` of it (D177: an interface can be parsed by no test) |
  | `no-restricted-syntax`, in the `*.interface.ts` and `*.types.ts` (but `prisma/`) of the API, the Runner and the fake control plane: a type alias in an interface file, an interface in a types file | one kind per file (nestjs-backend) |
  | `no-restricted-imports`, in the API's `*.validators`, `*.types`, `*.interface` and `*.constants` but `*-internal.*`, `prisma/`, `config/` and `providers/` | a contract importing the `DomainError` class, a port, the server's configuration, Nest, Prisma or its generated client: each would reach the dashboard through the contract (D177) |
  | `no-restricted-imports`, in `apps/web/src` and `apps/admin/src`: `@tillerly/contracts/**/*.errors` | an error class's type read for its code (`PairingCodeRefused['code']`): the code is a constant of the contract (D177) |
  | `no-restricted-syntax`, in the API's `*.constants.ts`: a `z` call, a `…SchemaOf` factory, any method of a schema (`.extend`, `.array`, `.merge`, `.refine`, a parse…), by its name or a namespace's | a schema built in a constants file: a schema is named in its module's validators |
  | `no-duplicate-imports` (`allowSeparateTypeImports`) | one module imported on two lines of the same kind |
  | `no-restricted-syntax`, in `apps/web/src` and `apps/admin/src` (D178) | an inline `onCloseAutoFocus` handler — the same focus-return written eight times: `focusBackTo` of `@tillerly/ui` (one suppression, `PromptRowMenu`'s, which does more) —; a component's `error` prop typed `unknown`, though TanStack Query gives `Error \| null` (the panel's `MeNotReadPage`; five dashboard files suppressed); `window.location.replace(…)`, `.assign(…)` or `.href =` outside `lib/pages/whole-page.ts`, the one place an application leaves itself, which its tests mock |
  | `no-restricted-syntax` and `no-restricted-imports`, in `packages/ui/src` (D178) | `useTranslation()` with no namespace and no type argument — the package read the application's default namespace —, a literal key of an application's bundle (`common:`, `shell:`, `errors:`), the same `onCloseAutoFocus`, and an import of `react-router` (the package does not route; `Trail`'s is suppressed, a gap of [design-system](design-system.md#against-the-standards)) |

- **What predates a rule is listed, not fixed**: [`eslint-suppressions.json`](../eslint-suppressions.json),
  ESLint's own bulk suppressions (`eslint . --suppress-all`), counts per file and rule the
  violations that predate the rules, most of them spreads, half of those in the tests. A file may not
  exceed its count: a new violation fails the gate — and the lint then lists every violation of that
  rule in the file, the old ones beside the new, which is the one the change wrote —, and so does a
  suppression left over once its violation is fixed, until `npm run lint:prune` removes it. The list only shrinks; Prettier leaves it
  alone (`.prettierignore`). A rule added later lists what predates it the same way, once every site
  was read: a site of a security check is fixed, never suppressed — the silent catch's in the
  Runner's denials of its worktrees and of a repository's `.mcp.json` ([runner](runner.md#against-a-compromised-control-plane-d176))
  —, and the benign ones (a listing passing over a folder it cannot read) are suppressed with
  `eslint . --suppress-all`, after `npm run lint:prune` drops what the fixes emptied. A new rule's
  selectors are tried on every syntactic form of its defect first (`standards-review`).

## The package boundaries check

[`scripts/check-boundaries.mjs`](../scripts/check-boundaries.mjs), run by `npm run boundaries` and by
`npm run verify` after the typecheck (D96). The compiler
cannot hold the directions of the diagram above: one `tsconfig.json` types an app's sources and its
tests together, and the API's tests reach the Runner (`@runner/*`). The script reads every `.ts`,
`.tsx` and `.mts` file under each folder below (but `generated/`, `.stack/` and `node_modules/`), takes the specifiers of its
`import … from`, `export … from` and `import()` — `import type` included —, and fails, naming the file
and what it imports, on an alias the folder may not use, a relative path that resolves into a folder it
may not reach, or, for the protocol, any package but `zod`. It prints `Package boundaries: kept. The domain and the vendors: apart, none of N names in its code nor in its prompts. The contracts: N files, contracts only; M published, none of the platform's.`
otherwise, and runs from any directory.

| Folder | May import | Never imports | Why |
| --- | --- | --- | --- |
| `apps/runner/src/protocol` | `zod`, itself (relative paths) | any other package, any alias, any path out of the protocol | the contract both processes speak: no Nest, no code of the Runner's |
| `apps/runner/src` | its own folders, npm packages | `apps/api/`, `apps/web/`, `packages/`, `@api/`, `@runner/`, `@tillerly/runner/protocol/` (it reads its protocol relatively) | the Runner stands alone, and opens no database |
| `apps/runner/test` | the Runner's sources, npm packages | `apps/api/`, `apps/web/`, `packages/`, `@api/`, `@tillerly/runner/protocol/` | the Runner's tests move with it |
| `apps/api/src` | `@tillerly/runner/protocol/*` | `apps/runner/`, `apps/web/`, `packages/`, `@runner/`, any other path of `@tillerly/runner` | the API runs no CLI (its tests may reach the Runner, through `@runner/*`) |
| `apps/web/src` | `@tillerly/contracts/*`, `@tillerly/runner/protocol/*`, `@tillerly/ui/*` | `apps/runner/`, `apps/api/` by a relative path (the contracts come in by their alias alone, whose closure is checked), `apps/admin/`, `packages/` by a relative path, `@runner/`, `@api/` (the alias before D177), `@tillerly/contracts/providers/`, `@tillerly/admin`, any other path of `@tillerly/runner` | the dashboard reads the API's contracts, the protocol and the interface's package, never the Runner, a provider nor the control panel (D178) |
| `apps/admin/src` | its own folders, `@tillerly/ui/*`, `@tillerly/contracts/*`, `@tillerly/runner/protocol/*`, npm packages | any other `@tillerly/*` name (`only`: the three prefixes), `@api/`, `@runner/`, `@tillerly/web`, any relative path out of `apps/admin/` | the control panel imports of the other packages only the interface's, the API's contracts and the protocol (D178), and what it reaches through the contracts' alias is held to [the contracts' closure](#the-contracts-d177), as the dashboard's is: an import of the dashboard by its name or by a path, of `@api/` or of `@tillerly/runner` is refused |
| `packages/ui/src` | itself, npm packages | `apps/`, `@/`, `@api/`, `@runner/`, `@tillerly/runner`, `@tillerly/web`, `@tillerly/admin`, `@tillerly/contracts/` | the interface's package imports no application: it is given what it needs (D178): `@/features/prompts` is refused |
| `apps/fake-control-plane` (D172; its tests also `@runner/*`: a real Runner run in their process) | npm packages, itself, `@tillerly/contracts/*`, `@tillerly/runner/protocol/*` | `apps/` and `packages/` by a relative path, `@/`, `@api/`, `@runner/` (in `src/`), `@tillerly/contracts/providers/`, any other name of `@tillerly/` | the fake control plane speaks the API's contracts and the Runner's protocol, and nothing else of the repository ([fake-control-plane](fake-control-plane.md)): an import of `apps/api/src/main`, of `@tillerly/ui` or of `@runner/` in `src/` is refused |
| `e2e` (but `.stack/` and `node_modules/`) | npm packages, itself, `@tillerly/contracts/*`, `scripts/` | `apps/`, `packages/`, `@/`, `@api/`, `@runner/`, `@tillerly/runner` and its protocol, `@tillerly/contracts/providers/` | the end-to-end tests see the service as the browser does, over HTTP (D131), and parse its answers with the contracts' schemas (D177): an import of `apps/api/src/main` or of the protocol is refused |

**Inside a package: the domain and the vendors** (D130, [providers](providers.md#the-hexagon-d130)). The same
script reads every relative import of `apps/api/src` and `apps/runner/src`, resolved to its file, and
fails, naming the file, what it imports and why, on:

| From | May import | Never imports |
| --- | --- | --- |
| a provider, `apps/api/src/providers/<vendor>/` | its own folder, `apps/api/src/connectors/vendors/`, `apps/api/src/common/`, any module's contract files (`*.port`, `*.interface`, `*.types`, `*.validators`, `*.errors`, `*.constants`) | a service, a repository, a mapper or a util of the domain; another provider; a harness |
| the rest of `apps/api/src` | the list `providers/providers.ts`, from `app.module.ts` only | any file of a provider; the list from anywhere else |
| a harness, `harnesses/<key>/` of the API or the Runner (a folder with `<key>/<key>.plugin.ts` in the API's `harnesses/`) | its own folder, its package's `common/`, the Runner's protocol (for the Runner's), any module's contract files | a service or a util of the package outside `common/`, another harness, a provider |
| the rest of the API or the Runner | a harness's folder, from its package's `harnesses/` folder only (the lists of plug-ins, descriptors and adapters) | a harness's folder from anywhere else |

So a domain constant importing a client, a plug-in importing a service, the dashboard importing a
provider, a service importing the list, and the Runner's Claude adapter importing
`config/runner-config.ts` are each refused, named.

**The names: no vendor and no harness in the domain's code** (D130). The same
script reads every line of `apps/api/src` and `apps/runner/src`, but `providers/`, the two
`harnesses/` folders, `apps/runner/src/protocol/harnesses/` and `apps/runner/src/code-hosts/` — where the adapters, their lists, the
harnesses' contracts and the Runner's fixed list of code hosts no session reaches (D176) are —, with its block and line comments blanked (a `//` in a string, a URL, is no
comment), and fails, naming the file, the line and the name, on any identifier or string that holds a
vendor's or a harness's name, case aside. A comment may name one. The names are read from the tree,
never listed: the folders of `providers/` (`atlassian`, `buildkite`, `datadog`, `slack`), the first word
of the files directly in their ports' folders (`bitbucket.client.ts`, `jira.client.ts`: `bitbucket`,
`jira`), the first word of each of their guides (`providers/<vendor>/prompts/*.md`: `confluence`,
`jira`, `datadog`, so that a product no adapter is named after is caught too), and the harnesses
(`claude`, `codex`) — one more with each provider, adapter or guide a plug-in brings; the check says
how many it read. A file holding `'jira-site'` in a string is refused; `// Jira` in a comment, and a
URL followed by `// Bitbucket`, pass.

**No line is allowed a vendor's name** (D187): the check has no list of exceptions. The names it
reads include the ports' adapters `buildkite-log-reader`, `gitlab-issues`, `gitlab-reads` and
`gitlab-pipelines`; a git remote is read by one rule of the core, `RepositoryUrlUtils`, which names
no vendor (D164).

**The same names in no word of the actors' prompts** (D130): every line of the four actors'
prompts, `apps/api/prompts/<actor>/*.md` read at any depth (each actor's `core.md` and
`instructions.md`), whole — a prompt has no comment —, fails the check on a vendor's or a harness's
name, naming the file and the line ("a placeholder its port fills instead"). A provider's words are
in its own `prompts/` ([providers](providers.md#the-hexagon-d130)). So `Use Jira.` in
`triage/instructions.md`, `Search Confluence for the ADRs.` in `planner/core.md`, or
`Ask Bitbucket for it.` in a new `publisher/probe.md` is refused.

### The contracts (D177)

**A contract is what the dashboard or the control panel reaches** (D177, D178). [`scripts/contracts.mjs`](../scripts/contracts.mjs)
reads every import of `@tillerly/contracts/<path>` under some folders, and follows each file
it names through its imports — `import type` included, as the dashboard's typecheck reads them —: that
closure is the contracts. Its seeds are read in two lists. **The checked closure**
(`CHECKED_SEED_FOLDERS`: `apps/web/src`, `e2e/`, `apps/fake-control-plane/` and `apps/admin/src`) is what `npm run boundaries`
holds; **the published closure** (`PUBLISHED_SEED_FOLDERS`: `apps/web/src`, `e2e/` and `apps/fake-control-plane/`, which the public repository holds beside the dashboard — [fake-control-plane](fake-control-plane.md)) is what
[the export](#the-export) writes, so that the control panel's contracts — those of `/api/platform`
— are held to the same rule and never published (D178). Each file of the checked closure must be a
module's `*.validators.ts`, `*.types.ts`, `*.interface.ts`, `*.errors.ts` or `*.constants.ts` under
`apps/api/src`, never under `config/` (the server's configuration) nor `providers/` (a vendor's
adapter, D130), and import only `zod`, the Runner's
protocol (`@tillerly/runner/protocol/*`, held by its own rule) and other files of the closure. The
check prints one refusal per file that is not a contract and per import a contract may not make, and
`The contracts: N files, contracts only; M published, none of the platform's.` otherwise — it refuses
what [the export](#the-export) refuses, the platform's files among what it would publish included.
The contracts reached only from the panel are the platform's (`platform.types`, `platform.validators`,
`organizations.types`, `organizations.validators` and the `platform-*` files). So `AppConfig` or
`@nestjs/common` imported into `common.types.ts` is refused, named, and a file of the panel importing
`platform/platform.service` or `generated/prisma/client` through the alias is refused as no contract
file.

```mermaid
flowchart TD
    SEEDS["the imports of @tillerly/contracts/* in apps/web/src, e2e/<br/>and apps/admin/src (checked, never published)"] --> FILE["a file of apps/api/src"]
    FILE --> KIND{"a module's validators, types,<br/>interface, errors or constants,<br/>outside config/?"}
    KIND -- "no" --> REFUSED["refused: not a contract,<br/>named with what reached it"]
    KIND -- "yes" --> IMPORTS{"each of its imports"}
    IMPORTS -- "zod" --> KEPT["kept"]
    IMPORTS -- "@tillerly/runner/protocol/*" --> KEPT
    IMPORTS -- "a relative path in apps/api/src" --> FILE
    IMPORTS -- "anything else" --> REFUSEDI["refused: an import a contract may not make"]
```

What a contract may not hold lives beside it, out of the closure: the tables derived from the
actors' definitions are in `actors/actor-definitions.constants.ts`, `MULTI_INSTANCE_ACTOR` staying in
`actors.constants.ts` as a literal held equal to its derivation by `test/actors/actor-tables.spec.ts`;
the interfaces carrying the ticket tracker's port, the `DomainError` class or Node's `Buffer` are in a
`<module>-internal.interface.ts` of their module (`work`, `runs/planning`, `tenancy`, `projects`,
`plans`, `policies`, `custom-prompts/prompt-blocks`, `common`), the types carrying the server's
configuration in `<module>-internal.types.ts` (`projects`, `platform`) and `config/` (`EdgeSetup`,
`LOOPBACK_NAMES`); `GUIDE_VARIABLES` is in `custom-prompts.constants.ts`; and the error codes the
dashboard tells apart are constants (`PAIRING_CODE_REFUSED`, `DRAFT_CHANGED`,
`UNKNOWN_PLACEHOLDERS`), which the error classes use, so that no error class is imported.

### The export

`npm run contracts:export -- <folder>` runs [`scripts/export-contracts.mjs`](../scripts/export-contracts.mjs):
into an empty folder — it refuses another, never removing what it did not write —, it writes each file
of the published closure — what the dashboard, the fake control plane and the end-to-end tests
reach, never what only the control panel does (D178) — at its module's path (`actors/actors.types.ts`), its
imports of the Runner's protocol written as imports of the protocol's package, `@tillerly/protocol/<path>`
([`protocol-imports.mjs`](../scripts/protocol-imports.mjs)), a `package.json` — `@tillerly/contracts`,
the API's version, `Apache-2.0`, `exports: { "./*": "./*.ts" }`, `@tillerly/protocol` a
dependency at the Runner's version, `zod` a peer — and a `tsconfig.json` with the dashboard's options
and no types of Node's. **The protocol is never copied into the contracts** (the user's choice, against
vendoring it): the package installs once `@tillerly/protocol` is published. Until then it is proved by
hand: the package exported into a folder of the scratchpad, the protocol's sources copied beside it,
and a tsconfig of the proof's own — never shipped — mapping `@tillerly/protocol/*` to that copy
(`paths`), `zod` installed beside them, `tsc -p proof.tsconfig.json`, which gives no error.
[`contracts.spec.ts`](../apps/api/test/compatibility/contracts.spec.ts) holds the package's shape, and
that it holds the published closure alone, none of the panel's files. `verify` runs the boundary,
never the export; no release's job publishes the package.

**What the export refuses** (`exportRefusalsOf`, [`contracts.mjs`](../scripts/contracts.mjs)), naming
each file and why, and writing nothing — and `npm run boundaries`, so `verify`, refuses the same with
the same words (`// /api/platform` in `answers.constants.ts` is refused, named):

| Refused | Why |
| --- | --- |
| any refusal of **the checked closure** — the control panel's included, though the export never writes it | the export fails whenever `npm run boundaries` would (the user's choice, against reading its own closure alone) |
| a file of the published closure **whose name starts with `platform`** | a contract of `/api/platform`, kept in a `platform-*` file of the module that owns it (`platform-prompt-blocks.*`, `platform-invitations.*`, `common/platform.constants.ts`) or in `platform/`: never published (D178) |
| a file of the published closure **whose text holds `/api/platform` or `PLATFORM_PATH`** | a comment naming the platform's routes, or its path's constant: a platform schema written back into a public file is caught by the route its comment names |
| a file of the published closure **whose text quotes `'/platform'`** as a route | the platform's prefix in a list of routes: the platform's routes are listed in `tenants-internal.constants.ts`, never published, and `ROUTES_OF_THE_PERSON` names none |

The platform's shapes live in the `platform-*` files above: the built-in blocks' bodies, view, id
and position, `platformInvitationBodySchema`, `PLATFORM_PATH`; the blocks' unique indexes' names — the
database's, which no application reads — are in `prompt-blocks-internal.constants.ts`. A concept's
comment — "the platform role", "the platform API answers on" — names no route and is no refusal.

```mermaid
flowchart LR
    CHECKED["the checked closure: apps/web/src, e2e/, apps/fake-control-plane/, apps/admin/src"] -- "refusals?" --> STOP["refused, named: nothing written"]
    CLOSURE["the published closure: apps/web/src, e2e/ and apps/fake-control-plane/<br/>(scripts/contracts.mjs, never apps/admin/src)"] -- "a file named platform*,<br/>or naming /api/platform, PLATFORM_PATH?" --> STOP
    CLOSURE -- "contracts only, none of the platform's" --> COPY["each file at its module's path<br/>@tillerly/runner/protocol/* written @tillerly/protocol/*"]
    COPY --> PKG["&lt;folder&gt;: @tillerly/contracts<br/>package.json: @tillerly/protocol at the Runner's version, zod a peer"]
    PKG -. "once @tillerly/protocol is published" .-> INSTALL["npm install; tsc -p ."]
    subgraph PROOF["the proof, until then (scratchpad, never shipped)"]
        PCOPY["a copy of apps/runner/src/protocol"]
        PTS["proof.tsconfig.json<br/>paths: @tillerly/protocol/* → the copy"]
    end
    PKG --> PTS
    PCOPY --> PTS
    PTS -- "tsc -p proof.tsconfig.json" --> OK["typechecked"]
```

`packages/` is refused everywhere, so a package brought back there fails the check until a decision
says otherwise. The check reads specifiers, not resolution: a bare package name passes outside the
protocol (only aliases and relative paths are checked), and so does an import written in a way the
regular expression does not match (a `require()`).

## The end-to-end check (D131)

[`scripts/check-e2e.mjs`](../scripts/check-e2e.mjs), run by `npm run e2e:changed`, at the end of
`npm run verify` and by the Stop hook of `.claude/settings.json` (every change writes an end-to-end
test). It lists what git sees changed ([`changed-paths.mjs`](../scripts/changed-paths.mjs)): the
working tree — `git diff --name-only HEAD` and the untracked files, deleted ones included —, and when
`TILLERLY_CHANGES_BASE` names a branch, as a pull request's CI does, the commits since git's merge base
with it; and fails, naming up to eight of
them, when one is under `apps/api/src`, `apps/api/prisma`, `apps/web/src`, `apps/admin/src` or
`packages/ui/src` (D178; but the generated client, a package's `*.test.ts(x)`, the
dashboard's and the control panel's `test/` and `mocks/`, and the `.md` files of the
prompt editor's regression set, `features/prompts/spike-fixtures/` — documents only tests read) and
no `e2e/tests/**/*.spec.ts`
is among them. **No exception**: a refactor strengthens the test of the flow it touches. The Runner
is not watched, the end-to-end stack starting none. It sees that a spec moved, not what it proves:
that is `standards-review`'s ([cross-cutting.md](../.claude/skills/standards-review/references/cross-cutting.md)),
and `npm run e2e` runs them.

## The documents check

[`scripts/check-documents.mjs`](../scripts/check-documents.mjs), run by `npm run docs`,
`npm run docs:changed` and `npm run verify`. It resolves paths from the repository root and reads
`documents/graph.json`, `documents/GRAPH.md` and the guides of `guides/`.

| Check | What fails |
| --- | --- |
| Nodes | a node whose `path` is missing; a literal `code` entry that does not exist (globs are not checked), but one naming what never goes public (`NOT_PUBLIC` of `public-text.mjs`), which the public repository does not have; a `documents/*.md` other than `README.md` and `GRAPH.md` that is not a node |
| Edges | an edge from or to an unknown node |
| Diagram | an edge of `graph.json` missing from the Mermaid block of `GRAPH.md`, or drawn there without being declared (aliases come from `click <id> "<node>.md"` lines); a node never linked from `GRAPH.md` |
| Links | in every `documents/*.md` and `guides/*.md`, a relative link pointing outside the repository, at what never goes public (named as text instead: the public repository does not have it), at a missing file, or at a heading of a `.md` file that does not exist — the first of these, in that order (`LINK_REFUSALS`). Fenced code blocks are skipped; links with a scheme or starting with `#` are not checked |
| Guides | a `guides/*.md` that `guides/README.md` does not link, or no `guides/README.md` while `guides/` exists. What a guide says is not checked against the code: a change that alters a flow updates its guide (`CLAUDE.md`) |
| Coverage | a file under `apps/api/src`, `apps/api/test`, `apps/api/prisma`, `apps/api/prompts`, `apps/runner/src`, `apps/runner/test`, `apps/web/src` or `e2e` that no node's `code` claims (except `apps/api/src/generated/`, `e2e/.stack/`, `e2e/node_modules/` and `.DS_Store`) |
| Alignment (`--changed` only) | a changed file whose owning nodes all stayed unchanged. "Changed" is `git diff --name-only HEAD` plus the untracked files git does not ignore, and with `TILLERLY_CHANGES_BASE` the commits since that branch ([`changed-paths.mjs`](../scripts/changed-paths.mjs), as the end-to-end check reads them) |

**When a session ends.** Every session ends with the alignment check, whatever it wrote (the rule of `CLAUDE.md`): the working tree is shared, so a session that only read is held to the drift another session left, until its nodes move. The Stop hook of `.claude/settings.json` runs three commands for every session: `check-documents.mjs --changed || exit 2`, `check-e2e.mjs || exit 2` ([above](#the-end-to-end-check-d131)), and [`check-retro.mjs`](../scripts/check-retro.mjs): it reads the session's transcript (`transcript_path` of the hook's input, the main conversation's lines only) and, when `standards-review` or `code-review` was invoked through the Skill tool with no `retro` invoked after it, answers `decision: "block"` so the session runs the retro ([`.claude/skills/retro/`](../.claude/skills/retro/SKILL.md)) before it ends; a transcript it cannot read owes nothing.

`code` patterns: a trailing `/` is a directory prefix, `*` matches within one path segment, `**`
crosses segments, anything else is a literal path.

## The public text's check (D187)

[`scripts/check-public-text.mjs`](../scripts/check-public-text.mjs), run by `npm run public-text`, at
the end of `npm run verify`. The documentation is public with the code, and speaks only of Tillerly:
it refuses what the public text may not say, by rule, its rules being
[`public-text.mjs`](../scripts/public-text.mjs)'s, as text in and findings out.

| Rule | What it finds |
| --- | --- |
| `plan-id` | an ID the private plans define: the first cell of a row of a table of `documents/plans/*.md`, struck through or bold, with an optional letter after it (`ZQ1c`), alone, possessive or in a range; and a plan's step, the word step and its number (its parts, a letter, a range), looked for with or without the plans. A decision record (`D…`) is kept, and so is `T1`, the glossary's word for a plan's first ticket |
| `the-developer` | the author named by role, capitalised, possessive, wrapped over a line or from a comment to the next; not the Developer Certificate of Origin, a contribution's sign-off |
| `plan-file` | a file of `documents/plans/`, by its path or by a link, absolute or relative; the folder alone may be named |
| `date` | a date `YYYY-MM-DD`, but one written as a value, in backticks or quotes (a format, a fixture's day) |
| `private-word` | a word, or a pair `a/b` of a path's consecutive parts, whose SHA-256 lower-cased is in `documents/plans/private-words.json`: the words themselves are never written in a repository, and a finding never shows one |
| `address` | an email address someone could receive mail at, shown. Admitted (`ADDRESS_ADMISSIONS`, any row that holds): by name, where conduct is reported (`CODE_OF_CONDUCT.md`), an npm package's author the lock carries and the placeholder of the design's sign-in; a domain with a label `example` or `acme`, or under a reserved top level (`.example`, `.test`, `.invalid`, `.localhost`); the user of a clone URL on a code host (the hosts themselves and their SSH hosts only — `github.com`, `bitbucket.org`, `gitlab.com`, `ssh.github.com`, `ssh.bitbucket.org` —, never a mailbox under one, `users.noreply.github.com`); `git@`, an SSH remote's user; `name@2x.png`, an image at a scale. A fixture's person is acme's or the example's |

**What it reads.** Every file git tracks or would add, but what never goes public (`NOT_PUBLIC`: what
the maintainer keeps on their machine, `KEPT_PRIVATE` — the plans, the skills `animated-brand` and
`product-thinking` —, and the hosted deployment). Of the committed migrations,
which are never edited (`WORDS_ONLY`), only the words and the addresses. Of a file, by its kind
(`kindOf`): a document whole — the Markdown outside `apps/` and `packages/`, `.claude/settings.json`,
`documents/graph.json`; of code, its comments, read off TypeScript's syntax tree — JSX's included, and never JSX text or a
template's text after a substitution, which the scanner alone takes for code — and, in a test
file, the titles of `describe`, `test` and `it`, chained or through `each`; of YAML, a shell script, an
ignore file and `.env.example` their `#` comments, of the Prisma schema its `//`, of CSS its `/* */`,
of HTML its `<!-- -->`; of anything else — the agents' prompts, the tests' fixtures, JSON — only its
words, for the private ones. Consecutive comments with only blanks between them are read as one. A
file's private words and its addresses are read in its whole text, whatever its kind.

**What the plans give it.** The IDs and the private words come from `documents/plans/`, which the
public repository does not have: there, neither is looked for, and the report says so. With the plans and without `private-words.json`, the report says the private words
are not looked for, and the check exits 1: a list it cannot read would let them through unseen, so a
list that is not SHA-256s, or an empty one, stops the check (`privateHashesOf`).

**What it answers.** The counts by area (a package or a skill by its folder, the rest by its top
folder) and rule, or with `-- --list [<path>…]` every finding, `path:line  rule  excerpt`, the files
under the paths given only; it exits 1 on any finding. `NOT_PUBLIC` is also the documents check's: a node may list what never goes public
in its code, and a document names it as text, never by a link ([above](#the-documents-check)).

## The community's files and a pull request's checks

What the public repository says to whoever reads, uses or changes it, at the root:

| File | What it says |
| --- | --- |
| [`LICENSE`](../LICENSE) | Apache-2.0, its text as the Apache Software Foundation publishes it, untouched; no file carries a header |
| [`NOTICE`](../NOTICE) | "Tillerly — Copyright 2026 The Tillerly Authors", and that the name and the logo are not licensed: their use is the trademark policy's, `TRADEMARKS.md`, written before the repository is public |
| [`SECURITY.md`](../SECURITY.md) | a vulnerability is reported through GitHub's private vulnerability reporting, never an issue; the fixes go into the latest version of Tillerly Desktop |
| [`CONTRIBUTING.md`](../CONTRIBUTING.md) | the method (`CLAUDE.md`, the documents, the skills), the gate, an end-to-end spec per change, the contracts by addition only (D173), the sign-off of every commit |
| [`CODE_OF_CONDUCT.md`](../CODE_OF_CONDUCT.md) | the Contributor Covenant 2.1, its text untouched but the address conduct is reported to |

Two workflows of GitHub Actions check every pull request, beside the release's ([below](#tillerly-desktops-release-d181)):

- **[`verify.yml`](../.github/workflows/verify.yml)** runs `npm run verify` and `npm run e2e` as a
  contributor's machine does, in two jobs on Ubuntu: the database is `compose.yaml`'s, which `db:up`
  starts on the runner's Docker with Mailpit beside it, its password a value of the workflow that
  lives as long as the runner. `TILLERLY_CHANGES_BASE=origin/<the base branch>` has `docs:changed` and
  `e2e:changed` read the pull request's commits, which a checkout's working tree does not hold. A
  failed end-to-end test attaches its videos and the report to the run.
- **[`dco.yml`](../.github/workflows/dco.yml)** runs [`check-dco.mjs`](../scripts/check-dco.mjs) on
  the commits between the base and the pull request's head, merges aside: each carries a
  `Signed-off-by:` naming its author — the same name, the same address but for its case —, or the
  check names the commits and says how to sign the branch (`git rebase --signoff`). The rule is
  [`dco.mjs`](../scripts/dco.mjs)'s, text in and text out. The workflow checks out the base's commit
  and only fetches the pull request's (`refs/pull/<number>/head`): the script that judges a pull
  request is never one it wrote, and nothing of it runs.

The repository's settings are its owner's, outside this tree: the private vulnerability reporting
turned on, and the two checks required before a merge.

## The Runner's package (D117)

**The Runner is never published on its own** (D187): a person reaches it only inside Tillerly
Desktop, which brings its runtime (D171). `apps/runner/package.json` is `private` — `npm publish`
refuses it — and has no `publishConfig`; the protocol names no registry and no command of npm; a
refusal that tells a person to update says `RUNNER_UPDATE` ("update Tillerly Desktop, then open it
again"), and `service install` takes the Runner it is run from.
[`package.spec.ts`](../apps/runner/test/runner/package.spec.ts) holds the manifest to it.

A Runner is published by a release of Tillerly Desktop, which carries it (D181): the compatibility spec
reads the protocol of each tag `desktop-v<version>` ([runner](runner.md#tests), `published-runners.spec.ts`). The package keeps its
`bin`, `files` and `exports` for the workspace and for Tillerly Desktop's recipe: `npm run runner:build`
bundles `bundle/main.js`, one minified file with its classes' names kept and no source map, which the
installer carries.

## Tillerly Desktop's release (D181)

[`.github/workflows/desktop-release.yml`](../.github/workflows/desktop-release.yml), a GitHub Actions
workflow for the public repository, which this repository's GitLab CI never runs: on a tag
`desktop-v<version>` that names the version of
`apps/runner/package.json`. It runs the same recipe as a contributor's machine — `npm run package` —
on macOS for both architectures in one build (a DMG and a zip each: electron-updater installs from the
zip, and one `latest-mac.yml` names both) and on Linux for the AppImage, then puts every file in a
**draft** GitHub Release of the tag: a maintainer publishes it, which makes the version the feed's
latest. Its variable `TILLERLY_RELEASE_URL` and its secrets — `CSC_LINK`, `CSC_KEY_PASSWORD`,
`APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER` — are the maintainers' to set there; without
them the build is unsigned, and says so. The GitLab CI of the hosted deployment builds no installer.

The recipe carries the local edition's runtime (D184): `npm run package` is `bundle`, then
`bundle:api` (the API's bundle and its staged modules, `bundle/api`), then `package.mjs`, which stages
PostgreSQL and Prisma's schema engine for each architecture into `apps/runner/stage/` (ignored by git,
Prettier and ESLint) before electron-builder runs. A macOS build of both architectures downloads the
other architecture's schema engine with Prisma's own fetcher; a Linux build carries the engine of its
machine.

## The releases (D126)

`.gitlab-ci.yml` runs on two protected tags and on nothing else, each part
released on its own (a tag `runner-v<version>` runs nothing: the Runner is not published,
[above](#the-runners-package-d117)): `server-v<version>` deploys the API and
`web-v<version>` the dashboard, to the VM of README's "On a server". Each tag is checked against its
package's `version` (`apps/api/package.json`, `apps/web/package.json`): raise it, commit, then tag
and push the tag.

- **The tests**, on GitLab's shared runners (`node:24`): `test-server` runs the format check, the
  typecheck of the three packages (the dashboard reads the API's contract), the boundaries and the
  API's tests, on `postgres:18.6` as the job's service (`DATABASE_URL` at `postgres:5432`, where
  `test/global-setup.ts` makes its databases); `test-web` the typecheck and the tests of the interface's package, the dashboard and the control
  panel (D178). A deploy
  `needs` its test job.
- **The deploys**, on the GitLab Runner of the VM (the runner tag `tillerly-vm`, a shell executor
  running as `tillerly`, which asks GitLab for work outbound: no inbound port), one at a time for each
  part (`resource_group`). **What keeps a Developer's code off that Runner is GitLab's settings, not
  the file**, which a branch may rewrite: the Runner *protected*, locked to this project, running no
  untagged job; the tag patterns `server-v*` and `web-v*`, and every protected
  branch, made and merged by Maintainers only; pipeline variables for Maintainers only. A job's own
  check of `CI_COMMIT_REF_PROTECTED` only stops a tag left unprotected by mistake:
  - `deploy-server`: **the service's environment is the command `TILLERLY_ENVIRONMENT_COMMAND`
    prints** (`/home/tillerly/bin/tillerly-env`, outside the repository: it reads the provider's
    secret manager, D127), which must be executable — the VM keeps no `.env`; `npm ci`; **no release
    older than the database** — `scripts/missing-migrations.mjs`
    reads `DATABASE_URL` from that environment, given as `<("$TILLERLY_ENVIRONMENT_COMMAND")`, lists the
    migrations `_prisma_migrations` holds as applied and refuses, exit 1, one the release's
    `apps/api/prisma/migrations` lacks (none applied on a database no release migrated); a command that
    cannot read the secret stops the job here, the script naming no `DATABASE_URL`; the Runner's and
    the API's builds; **the migrations, before anything of the service is touched** — `prisma
    migrate deploy` from the checkout, run by `node --env-file=<("$TILLERLY_ENVIRONMENT_COMMAND")`, in a
    subshell, so that a failure stops the job: the service in production goes on with its code and its
    database —. The environment reaches each command through a pipe, **never a shell variable**:
    `CI_DEBUG_TRACE` prints every variable's value in the log, a pipe only as `/dev/fd/63`, and
    `DATABASE_URL` is in no command of the log. Then `rsync --delete` of the checkout into the service's
    folder (`TILLERLY_SERVICE_DIR`, `/home/tillerly/tillerly`), leaving `.git/`, `apps/web/` and
    `.deployed-commit` alone; the tag's commit
    written to `.deployed-commit`; `sudo -n systemctl restart tillerly-api` (the one line of sudoers);
    then `GET /api/health` on `127.0.0.1:4100` until it answers `200`, or the job fails;
  - `deploy-web`, with the whole history (`GIT_DEPTH: 0`): **the contract of the server in
    production** — `git diff` between `.deployed-commit` and the tag on the API's `*.validators.ts`,
    `*.types.ts`, `*.interface.ts`, `*.errors.ts` and `*.constants.ts` and the Runner's protocol —
    must be the same, else "release server-v first" (unchanged by D178); then the Runner's, the
    dashboard's and the control panel's builds, `rsync --delete --exclude /admin/` of `apps/web/dist/`
    into `TILLERLY_WEB_ROOT` (`/srv/tillerly-web`) — the exclusion keeps the panel from being deleted
    —, and `rsync --delete` of `apps/admin/dist/` into `TILLERLY_WEB_ROOT/admin/` (the panel is
    released with the dashboard, under the same tag, [admin](admin.md#served-under-admin)). The
    dashboard is built with `VITE_TILLERLY_HOSTED=true` (D180): the hosted build, where an
    invitation's and a password link's pages hand their link to Tillerly Desktop ([teams](teams.md)).

**Going back** is an earlier tag's pipeline run again from GitLab: the server's refused past a
migration (fix forward, in a new tag), the dashboard's with the same check of the contract.

```mermaid
sequenceDiagram
    participant M as Maintainer
    participant G as GitLab (shared runners)
    participant V as VM: gitlab-runner as tillerly
    participant SM as The provider's secret manager
    participant DB as Managed PostgreSQL
    M->>G: git push origin server-v0.3.0 (protected)
    G->>G: test-server: version, format, typecheck, boundaries, API tests on postgres:18.6
    G->>V: deploy-server (tag tillerly-vm)
    V->>SM: tillerly-env: the service's environment, through a pipe (D127)
    V->>DB: the migrations applied (missing-migrations.mjs)
    V->>V: npm ci, builds
    V->>DB: prisma migrate deploy (a failure stops here: the service untouched)
    V->>V: rsync to /home/tillerly/tillerly, .deployed-commit
    V->>V: sudo systemctl restart tillerly-api: start-server.sh reads the environment again, then Node
    V->>V: GET 127.0.0.1:4100/api/health until 200
    M->>G: git push origin web-v0.3.0 (protected)
    G->>G: test-web: version, typecheck, tests
    G->>V: deploy-web
    V->>V: contract of the tag = contract of .deployed-commit? builds, rsync to /srv/tillerly-web
```

## Dependencies worth knowing

- **`nodemailer` 10.6.1, pinned exactly, is a runtime dependency of `apps/api`**:
  the SMTP adapter of the `Mailer` ([registrations](registrations.md#the-mailer)). It ships its own
  types. Mailpit, its development server, is an image of `compose.yaml`, pinned too
  (`axllent/mailpit:v1.33.1`).

- **`shadcn` 4.21.0 is a runtime dependency of `apps/web`.** It is the shadcn CLI. It is installed
  because [`ui/global.css`](../packages/ui/src/global.css) imports `shadcn/tailwind.css`, the only part of it
  that reaches the bundle. It brings the CLI's own dependency tree into the install (Babel, `ts-morph`,
  `@modelcontextprotocol/sdk`, `execa`, and a nested `zod` 3.25.76 and `cn` 0.2.6 under
  `node_modules/shadcn/node_modules/`).
- **`cn` 0.4.0** (from `shadcn-ui/cn`, "Drop-in replacement for clsx + tailwind-merge") is the class
  merger. [`lib/utils.ts`](../packages/ui/src/lib/utils.ts) re-exports it, and the vendored files of
  `ui/atoms` import it from `"cn"` directly. `tailwind-merge` is not installed.
- **`@shadcn/react` 0.3.1** is used by one vendored file (`ui/atoms/message-scroller.tsx`).
- **Build-time packages among the web's `dependencies`**: `tailwindcss`, `@tailwindcss/vite`.
- **`@xyflow/react` 12.12.0** (React Flow, peer `react >= 17`) draws the Builder's canvas, its only use ([builder](builder.md)). Its `style.css` is imported by `BuilderCanvas` and its colours are replaced in `ui/global.css`.
- **`recharts` 3.8.0 and `react-day-picker` 10.0.2** (D152) are the runtimes of the vendored `ui/atoms/chart.tsx` and `ui/atoms/calendar.tsx`, written by `npx shadcn add chart calendar`; only the Outcomes page imports them, loaded when it is opened ([outcomes](outcomes.md#the-page)). The CLI also writes `date-fns` into the web's `dependencies`: it is left out, since nothing of ours imports it and it stays installed as react-day-picker's own.
- **The Prompt Studio's editor and preview** (D168): `@codemirror/state` 6.7.6, `@codemirror/view` 6.44.0, `@codemirror/language` 6.13.1, `@codemirror/lang-markdown` 6.5.2 (its `markdownLanguage` only: `markdown()` would bring HTML's and JavaScript's highlighting, +73 KB), `@codemirror/commands` 6.11.2, `@codemirror/search` 6.7.3, `@codemirror/autocomplete` 6.20.4, `@lezer/common` 1.5.7 (the outline walks Lezer's tree) and `@lezer/highlight` 1.2.5 — already installed as `@codemirror/language`'s own, declared because the editor's theme imports its `tags` —; `react-markdown` 10.1.0 and `remark-gfm` 4.0.1, no `rehype-raw`. Imported by `ui/organisms` (`CodeEditor`, `MarkdownPreview`, `SectionOutline`) and the Studio only ([prompts-and-permissions](prompts-and-permissions.md#the-prompt-studio)).
- **The Version History's comparison** (D168): `@codemirror/merge` 6.13.0 — `MergeView` and `unifiedMergeView` in `ui/organisms/TextCompare` alone, `Chunk` for its count ([prompts-and-permissions](prompts-and-permissions.md#the-version-history)). The Block Library installs nothing: the outline's reordering and the blocks' drags are the platform's drag events ([prompts-and-permissions](prompts-and-permissions.md#the-block-library)).
- **`@nestjs/event-emitter` 12.0.1** (peer `@nestjs/common` and `@nestjs/core` `^11 || ^12`, with `eventemitter2`) is the outbox's emitter ([domain-events](domain-events.md)). Its listeners are registered through `DomainEventsService.on`, never with `@OnEvent`, whose errors the library swallows by default.
- **esbuild 0.28.2** is a devDependency of `apps/runner` (D117): it bundles the Runner's package,
  never the code `npm run dev` runs. Vite and `tsx` bring the same version.
- **`electron` 45.4.1 is a devDependency of `apps/runner`** (D157, D181): electron-builder refuses
  it among `dependencies`, and the installer carries its binary; in the repository `npm run app` and
  `app:dev` start it from `node_modules`. Since Electron 45 its package has no postinstall: its binary (about 100 MB) is
  downloaded the first time `require('electron')` resolves it, never by `npm ci`. Its main process's
  other runtime, `i18next`, is a dependency; the window's React, Radix and Tailwind are
  devDependencies, inlined by Vite into `bundle/window`.
- **`electron-builder` 26.18.0 (a devDependency) and `electron-updater` 6.8.11 (a dependency) of
  `apps/runner`** (D181): the first makes the installers (`npm run package`), its
  `@electron/asar` read by nothing of ours at runtime; the second, in the application, reads the
  feed. electron-builder brings its own tree (`app-builder-lib`, `dmg-builder`, about 225 packages);
  a DMG's build downloads its `dmgbuild` bundle once, into electron-builder's cache.
- **`@embedded-postgres/darwin-arm64`, `darwin-x64`, `linux-x64` and `linux-arm64` 18.6.0-beta.19
  are optional dependencies of `apps/runner`** (D184; MIT, zonky's binaries): the
  PostgreSQL 18.6 the installer carries — their binaries only, their JavaScript never loaded. npm
  installs the one of its machine (`os`, `cpu`; macOS's is universal, so either serves both
  architectures) and its postinstall makes the Linux libraries' links. `npm run package` stages them
  pruned outside the archive ([runner-app](runner-app.md#the-installer-d181)), electron-builder keeps
  the packages out of it (`!node_modules/@embedded-postgres/**`); the Runner's tests run them, in a
  temporary folder (`test/service/api/`, `test/packaging/`). The Prisma CLI and its schema engine,
  devDependencies of `apps/api`, are staged into the installer too, to what `migrate deploy` loads.
- **`@nestjs/testing` 12.1.2** is a devDependency of `apps/api` (D121), at
  `@nestjs/core`'s version: the isolation audit starts the whole `AppModule` with it and replaces
  the configuration and the vendors' clients (`overrideProvider`,
  [`isolation-app.ts`](../apps/api/test/isolation/isolation-app.ts)); no other spec uses it, the rest
  build what they test with `new` ([testing](testing.md#layout-and-style)).
- **`tsx` 4.23.15** is a devDependency of `apps/api` that no script or configuration file of the
  repository invokes.
- **Two zod majors** in the tree: 4.6.5 (every package: the web imports the API's request schemas and
  the protocol's, so it must resolve the same major) and 3.25.76 (under `shadcn`).

## Where it lives

| File | Role |
| --- | --- |
| [`package.json`](../package.json) | Workspaces, `engines`, root scripts |
| [`package-lock.json`](../package-lock.json) | The lockfile of every workspace |
| [`.nvmrc`](../.nvmrc) | Node 24 |
| [`.prettierrc`](../.prettierrc), [`.prettierignore`](../.prettierignore) | Prettier's options, and what it leaves alone |
| [`eslint.config.mjs`](../eslint.config.mjs), [`eslint-suppressions.json`](../eslint-suppressions.json) | ESLint's rules, each with the defect it is there for, and the violations that predate them (D165); `apps/*/e2e/` linted as the tests are |
| [`.gitignore`](../.gitignore), `.prettierignore` | `apps/runner/release/` and `apps/runner/e2e/.results/` (the desktop's specs' results) besides the rest |
| [`.gitignore`](../.gitignore) | `**/node_modules/**`, `dist/`, `*.tsbuildinfo`, `apps/api/src/generated/`, `.env`, `.DS_Store`, `coverage/`, `apps/runner/bundle/`, `*.local.md` (a contributor's own notes, which the repository never names), `apps/api/.published-runners/` (the published Runners' protocols out of their tags, D137), `apps/api/.published-desktops/` (the published Tillerly Desktops' contracts out of theirs, D177), `/dashboard-leads/` (a contributor's own tool kept beside the repository: no workspace, no gate, never committed) |
| `.gitlab-ci.yml` | The pipelines of the two protected tags (D126; none publishes the Runner, D187, [the Runner's package](#the-runners-package-d117)): `server-v<version>` and `web-v<version>`, tested on GitLab's runners and deployed by the VM's GitLab Runner ([below](#the-releases-d126)) |
| `scripts/missing-migrations.mjs` | `deploy-server`'s check: a migration the production database applied that the release lacks refuses the deploy |
| [`apps/api/package.json`](../apps/api/package.json) | API dependencies and scripts, `postinstall` |
| [`apps/api/nest-cli.json`](../apps/api/nest-cli.json) | `deleteOutDir`, `tsConfigPath` |
| [`apps/api/tsconfig.json`](../apps/api/tsconfig.json) | API compiler options, typecheck scope |
| [`apps/api/tsconfig.build.json`](../apps/api/tsconfig.build.json) | Build scope, `rootDir ./src`, the build information inside `dist/` |
| [`apps/api/scripts/check-build-output.mjs`](../apps/api/scripts/check-build-output.mjs) | The end of the API's `build`: fails when a source file has no compiled output |
| [`apps/runner/scripts/wait-for-api.mjs`](../apps/runner/scripts/wait-for-api.mjs) | The Runner's `dev`: waits until the API listens on `TILLERLY_PORT` before the Runner process starts (co-owned with [runner](runner.md)) |
| [`apps/runner/package.json`](../apps/runner/package.json) | The Runner's dependencies and scripts, its `bin` and `files` (the bundle Tillerly Desktop carries; `private`, never published, D187), and its `exports`: `./protocol/*` only, the door the API's build and run time go through |
| [`apps/runner/tsconfig.json`](../apps/runner/tsconfig.json), [`tsconfig.build.json`](../apps/runner/tsconfig.build.json), [`vitest.config.mts`](../apps/runner/vitest.config.mts) | The Runner's compiler options (no `paths`), its build with declarations, and its test runner, with no alias (the vitest config owned by [testing](testing.md)) |
| [`apps/runner/src/protocol/`](../apps/runner/src/protocol/) | The protocol the build exports (owned by [runner](runner.md) and the nodes of what each file states) |
| [`apps/api/tsconfig.json`](../apps/api/tsconfig.json), [`apps/api/vitest.config.mts`](../apps/api/vitest.config.mts) | The protocol's path and alias to its sources, and `@runner/*` for the tests (the vitest config owned by [testing](testing.md)) |
| [`apps/api/src/config/api-paths.ts`](../apps/api/src/config/api-paths.ts), [`api-paths.interface.ts`](../apps/api/src/config/api-paths.interface.ts), [`api-paths.module.ts`](../apps/api/src/config/api-paths.module.ts) | The API's own paths beside its code: the prompts (owned by [configuration-and-bootstrap](configuration-and-bootstrap.md)) |
| [`apps/api/prisma.config.ts`](../apps/api/prisma.config.ts) | What every Prisma CLI command loads (owned by [persistence](persistence.md)) |
| [`apps/web/package.json`](../apps/web/package.json) | Web dependencies and scripts |
| [`apps/web/tsconfig.json`](../apps/web/tsconfig.json) | Web compiler options, the `@/*`, `@tillerly/contracts/*`, `@tillerly/runner/protocol/*` and `@tillerly/ui/*` paths |
| [`apps/web/vite.config.ts`](../apps/web/vite.config.ts) | Plugins, the `@`, `@tillerly/contracts`, `@tillerly/ui` and `@tillerly/runner/protocol` aliases, port, the `/api` and `/admin` proxy, `wait-for-api`, `admin-root` |
| [`apps/web/vitest.config.ts`](../apps/web/vitest.config.ts) | The web's test runner (owned by [testing](testing.md)) |
| [`scripts/check-boundaries.mjs`](../scripts/check-boundaries.mjs) | The package boundaries check |
| [`scripts/contracts.mjs`](../scripts/contracts.mjs), [`contracts.d.mts`](../scripts/contracts.d.mts) | The contracts' closure, and what may be in it (D177), the walk of the sources and the reading of their imports; its two lists of seeds, the check's (`CHECKED_SEED_FOLDERS`, the control panel's included) and the export's (`PUBLISHED_SEED_FOLDERS`, D178): read by the boundaries check and the export |
| [`scripts/export-contracts.mjs`](../scripts/export-contracts.mjs) | `npm run contracts:export`: the published closure written as `@tillerly/contracts` |
| [`scripts/protocol-imports.mjs`](../scripts/protocol-imports.mjs) | The contracts' imports of the protocol written as `@tillerly/protocol/*` (the export), or read in a copy beside a published version |
| [`scripts/published-contracts.mjs`](../scripts/published-contracts.mjs), [`published-contracts.d.mts`](../scripts/published-contracts.d.mts) | Each published Tillerly Desktop's contracts taken out of its tag `desktop-v*` (co-owned with [testing](testing.md)) |
| [`scripts/check-e2e.mjs`](../scripts/check-e2e.mjs) | The end-to-end check: a spec of `e2e/tests/` changed with the API or the dashboard (D131) |
| [`scripts/changed-paths.mjs`](../scripts/changed-paths.mjs), [`changed-paths.d.mts`](../scripts/changed-paths.d.mts) | What a change moved, for the end-to-end and the documents checks: the working tree, and the commits since `TILLERLY_CHANGES_BASE` |
| [`scripts/check-dco.mjs`](../scripts/check-dco.mjs), [`dco.mjs`](../scripts/dco.mjs), [`dco.d.mts`](../scripts/dco.d.mts) | The sign-offs of a pull request's commits: git's log read, and the rule with its report |
| [`.github/workflows/verify.yml`](../.github/workflows/verify.yml), [`dco.yml`](../.github/workflows/dco.yml) | A pull request's checks: the gate and the end-to-end tests; the sign-offs |
| [`LICENSE`](../LICENSE), [`NOTICE`](../NOTICE), [`SECURITY.md`](../SECURITY.md), [`CONTRIBUTING.md`](../CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](../CODE_OF_CONDUCT.md) | The community's files ([above](#the-communitys-files-and-a-pull-requests-checks)) |
| [`scripts/check-documents.mjs`](../scripts/check-documents.mjs) | The documents check |
| [`scripts/check-retro.mjs`](../scripts/check-retro.mjs) | The Stop hook's retro: a review with no retro after it keeps the session from ending |
| [`scripts/check-public-text.mjs`](../scripts/check-public-text.mjs) | `npm run public-text`: lists the files, reads the plans' IDs and the private words, reports and refuses |
| [`scripts/public-text.mjs`](../scripts/public-text.mjs), [`public-text.d.mts`](../scripts/public-text.d.mts) | The public text's rules: what is kept private (`KEPT_PRIVATE`) and what never goes public (`NOT_PUBLIC`, the documents check's too), what is read of a file by its kind, the addresses admitted, the private words' reader, the findings, the report |
| [`apps/api/src/config/local.constants.ts`](../apps/api/src/config/local.constants.ts) | `LOCAL_HOST`, `DEFAULT_PORT`: imports nothing, since `prisma.config.ts` reads it (owned by [configuration-and-bootstrap](configuration-and-bootstrap.md)) |

## Gotchas

- **`check-dco.mjs` reads the repository it is run in, the other checks the repository they are
  in.** `check-documents.mjs`, `check-e2e.mjs` and `check-public-text.mjs` resolve the root from their
  own path, since they check this tree; `check-dco.mjs` asks git in the working directory, since
  `dco.yml` runs the base's copy of it over commits fetched beside it, and its spec runs it on a
  repository of its own. Resolved from its own path, it would read this repository's commits whatever
  it was asked.

- **The agents' worktrees live inside the repository, in `.claude/worktrees/`**, each a whole checkout
  with its `node_modules` and builds, gigabytes each: `eslint .` reading them runs out of memory in
  the main checkout's `verify`. ESLint's global ignores hold
  `.claude/worktrees/**`; Prettier already ignores `.claude/`.
- **An address a spec expects found- **An address a spec expects found is joined when the test runs** (`mailbox` of
  `public-text.spec.ts`): written whole, the public text's check finds it in the spec itself.
- **A path read from git is read with `-z`**: without it, `git ls-tree --name-only` quotes a name
  that is not plain ASCII (`"documents/d\303\251cision.md"`), and an exclusion matching the quoted text
  lets the file through.
- **`verify` needs a git repository**: run in a folder with no
  `.git`, `e2e:changed` stops (`git ls-files`), and four files of the API's tests fail on
  `git tag --list` and `git rev-parse --show-toplevel` (`published-runners.spec.ts`, `answers.spec.ts`,
  `answers-reader.spec.ts`, `platform-prompt-blocks.spec.ts`), dragging the isolation suites with them.
- **Prettier run from inside a package- **Prettier run from inside a package does not read the root's `.prettierignore`**: `npx prettier --write src` in `apps/web` reformats the prompt editor's Markdown fixtures (`spike-fixtures/`), which the root ignores, and their tests fail. Run Prettier from the root, on the paths you mean.
- **An interface in a `*.types.ts`, or a type alias in a `*.interface.ts`, is refused** (`INTERFACES_IN_INTERFACE_FILES` and `TYPES_IN_TYPES` of [`eslint.config.mjs`](../eslint.config.mjs), D165): an interface written in a `connection.types.ts` beside its `connection.interface.ts`, or a type alias in an interface file, is seen by neither the standards' scan nor the lint's other rules. The API's, the Runner's and the fake's kinds files, the providers' with their own rules (`PROVIDERS_SYNTAX`); the one interface left, `LastTriageRow`, is suppressed ([workspace](workspace.md#against-the-standards)).
- **A later block's `no-restricted-syntax` replaces an earlier one's whole**, for the files both match: flat config merges a rule's options by replacing them, never by adding. A block for every `*.types.ts` placed after the providers' would drop `DEFAULTS_AT_THE_EDGE` and `NO_MADE_UP_ARGUMENT` from their types files without a word. A block that adds a selector repeats the list of every earlier block for the same files — a named list (`SOURCE_SYNTAX`, `PROVIDERS_SYNTAX`) — or excludes those files and gives them a block of their own.

- **A rename's `sed` over `eslint-suppressions.json` renames every key that matches**: renaming an
  API module `organization-settings` → `tenant-settings` would rename the keys of the dashboard's
  `features/organization-settings/`, a folder that was not renamed, and the lint then refuses those
  files' violations. Rename a key by its whole path, or let `npm run lint:prune` drop
  the old key and the lint write the new one.

- **The boundary does not prove the export typechecks alone** (D177). The check reads imports, not
  types: a contract naming a type of Node's (`Buffer`) passes it, and only the
  export's `tsc -p .` — no `@types/node` there — refuses it. Run the export into a scratch folder after
  a change of a contract that names a global.
- **The end-to-end tests are a seed of the published closure**. What `e2e/` imports of
  `@tillerly/contracts/*` is published: a spec that imported a contract of the platform
  (`platform-prompt-blocks.validators`, `platform-invitations.types`) would put it in the export, which
  then refuses to write. The panel's specs drive its forms through the page instead
  (`platform-prompt-blocks.spec.ts` is refused a wrong id, `platform.spec.ts` an empty email).
- **Playwright reads a `.mjs` of `scripts/` as CommonJS**: an `import.meta` there fails
  every spec at load, "Cannot use 'import.meta' outside a module". What the end-to-end tests import of
  `scripts/` (`published-contracts.mjs`, `protocol-imports.mjs`) finds the repository with `git
  rev-parse --show-toplevel`, never `import.meta.url`.
- **`docs:changed` and `e2e:changed` read the working tree against `HEAD`.** On a branch committed
  step by step, a commit made before them hides what they would have refused: `verify` at the end
  sees a clean tree and passes. Run both before each commit, and read their exit code — piped into
  `tail`, a refusal still lets an `&&` chain commit.

- **Vite's proxy shorthand changes the `Host`.** `'/api': 'http://127.0.0.1:4100'` (a bare target) is
  read by Vite as `{ target, changeOrigin: true }`: every call of the dashboard then reaches the API
  with `Host: 127.0.0.1:4100` and no `X-Forwarded-For` — what
  [`local-access.ts`](../apps/api/src/common/local-access.ts) reads as a call from the server itself,
  where `/api/platform` asks for the platform's token (`PLATFORM_TOKEN_REQUIRED`) and a super admin
  signed in on the dashboard reaches nothing of the control panel. The proxy is written as an object,
  with `changeOrigin: false`; the API's tests do not go through Vite, so only the browser shows it.
- **The repository's Runner runs the code it started with.** It is not restarted: `npm run dev`'s `watch`
  rebuilds `dist/` at every change under `apps/runner/src/`, but the running process keeps what it
  loaded, and a change reaches it only when it is started again (`npm run dev -w @tillerly/runner`) — while the API restarts at
  once. `wait-for-api.mjs` keeps it waiting until the API listens.
- **A change in the protocol restarts the API**. The Runner's `watch` rewrites `apps/runner/dist/` at every change of its
  sources, and the API's `node` watches `../runner/dist/protocol` beside its own `dist/`: any file of
  the protocol the build writes restarts it, its JavaScript alone included; a change of the rest of
  the Runner does not. The typecheck and the tests read the protocol's sources, so they never see it
  stale.
- **The Runner is built before the API.** `npm run build` and `npm run dev` build it first; a
  `nest build` alone, with no `apps/runner/dist/protocol/`, fails to resolve
  `@tillerly/runner/protocol/…`, and so does `node dist/main.js` at run time. The API's run
  time reaches only what the Runner's `exports` open: a `require` of another path of the Runner is
  refused by Node (`ERR_PACKAGE_PATH_NOT_EXPORTED`), as the boundaries check refuses it in the sources.

- **`npm run dev` and `npm run verify` need Docker.** Both begin with `db:up`, which stops at once,
  saying to open Docker, when it does not run.
- **`dev`, `verify` and `e2e` need 5 GB free.** `db:up` refuses below it, before Docker
  ([persistence](persistence.md)): below it a `verify` can fail on `ENOSPC` and wedge Docker's
  backend until it is force-stopped. Each worktree with its `node_modules` is about 1 GB;
  `TILLERLY_SKIP_DISK_CHECK=1` goes ahead knowing. Inside Claude Code's own sandbox, a `docker pull`
  hangs on Docker Desktop's credential helper (`credsStore: desktop`), and `compose up` with it when
  the image is missing: pull the image once outside it.
- **`npm run build` deletes `apps/api/dist/`** (`deleteOutDir`), the directory `npm run dev`'s
  `node --watch` runs from and its `tsc --watch` writes. Do not build while the dev server runs.
- **`npm run dev` never cleans `dist/`.** Its first `tsc` and its `tsc --watch` only write; only
  `nest build` (`npm run build`) deletes it. The output of a source deleted or renamed stays in
  `apps/api/dist/` across every restart and every new `npm run dev`, imported by nothing, until the next
  build — and so does the build information beside it, which a `tsc` trusts. `check-build-output.mjs`
  does not see it: it looks for missing outputs, not for extra ones.
- **The output check is not in the gate.** `check-build-output.mjs` runs at the end of `npm run build`
  only; `npm run verify` does not build, so a build that emits nothing for a file is caught only by
  building. Run it alone with `node apps/api/scripts/check-build-output.mjs`: it reads `src/` and
  `dist/` and writes nothing.
- **A leftover build information file.** `apps/api/tsconfig.build.tsbuildinfo`, written beside the
  tsconfig by a build older than `tsBuildInfoFile` in `dist/`, can still be on disk (ignored by git
  through `*.tsbuildinfo`). Nothing reads it; it can be deleted.
- **`npm run dev` applies migrations once and never generates.** `prisma migrate deploy` runs before
  the first compile, not at each restart; among the scripts, only `postinstall` and `build` name
  `prisma generate`. After a change to `schema.prisma` while the dev server runs, generate the client
  by hand.
- **`rootDir: ./src` is load-bearing.** `node dist/main.js` and the `__dirname`-relative paths of
  `api-paths.ts` (`promptsDir` two levels up) assume `src/<module>/` is compiled to `dist/<module>/`.
  A build with `rootDir .` would emit `dist/src/…` and break both.
- **The web typecheck accepts Node APIs in browser code.** One `tsconfig.json` covers `src`,
  `vite.config.ts` and `vitest.config.ts` with `types: ["vite/client", "node"]`, so `process` or `Buffer` in a component
  typechecks and fails only in the browser.
- **`wait-for-api` costs a TCP connection per `/api` call** in development, even when the API is up,
  and it checks that the port accepts connections, not that the API answers.
- **`docs:changed` before the first commit.** With no `HEAD`, every untracked file counts as changed
  (the script's comment says so). The node files are untracked too, so the alignment check passes and
  says nothing until the first commit.
- **A session that only read can be refused its end.** The Stop hook checks every session (the
  rule): while another session's code has moved without its nodes, a planning session or a review
  cannot end either. Moving the nodes ends it.
- **The alignment check has no override.** When code moved and no node changed, `npm run verify` exits
  1, including when the change altered nothing a node describes; the script's message asks to "say so
  in your reply and move on", and the frontend skill says never to edit a document only to satisfy it.
- **Inline code is not skipped by the link check.** Only fenced blocks are removed before links are
  matched: link syntax written inside backticks (a regular expression with a bracket followed by a
  parenthesis, for example) is checked as a link and fails.

## Against the standards

- **A node's header is copied by hand from `graph.json`, and nothing compares them.**
  `check-documents.mjs` holds the diagram of `GRAPH.md` to the graph's edges, never a node's
  **Depends on** and **Depended on by**: twenty-five headers of forty disagree with the graph, sixty-five
  dependencies missing from them. **Where it lives** and **Tests** restate by hand what the files and
  the specs say. D190 closes it: what the graph and the code declare is generated into
  `documents/generated/`, and `npm run docs` refuses it behind.
- **The table of the commands is written three times** — here, in `README.md` and in `CLAUDE.md` —,
  each a little apart from the others and from `package.json`. D190 closes it: one table, generated
  from `package.json` and a sentence a script.
- **Violations of the lint's rules that predate them** (D165) — listed in `eslint-suppressions.json`,
  which counts them by file and rule: spreads and destructuring rests ("The no-spread rule") the most,
  then conditions on what is never missing, functions over the cyclomatic or the cognitive limit,
  literals written three times, defaults read outside a schema in the providers, non-null assertions,
  duplicate imports, promises nobody awaits, and three contract files importing what a contract may
  not (`connector-plugin.interface.ts`, Nest and four ports; `vendors/vendors.interface.ts`,
  `DomainError`; `follow-up.interface.ts`, a port), which no dashboard reaches → fixed with the code
  they are in, each fix pruning its suppressions (`npm run lint:prune`).
- **Node range looser than the stack** (`SKILL.md`, "NestJS 12 is ESM-only … Node ≥ 22.12") — root
  `engines.node` is `>=22`, and Vitest, Prisma and Vite declare 22.12 → `engines.node` that matches
  the toolchain (`^22.12.0 || >=24`).
- **A rule stated twice** (frontend `SKILL.md`, law 2) — the default port 4100 in `DEFAULT_PORT`
  (the API's `local.constants.ts` and the Runner's `config.constants.ts`), `vite.config.ts` and
  `wait-for-api.mjs`; the three aliases of the web in `vite.config.ts`, `vitest.config.ts` and
  `apps/web/tsconfig.json`, and the contracts' and the protocol's in `e2e/tsconfig.json`; the protocol's path in the API's `tsconfig.json` and `vitest.config.mts`
  and in the web's three; the compiler options the API and the Runner each state → one owner for each
  value within a package, the other places derived from it. Across the API and the Runner the copies are deliberate (D96: the Runner stands alone), so
  they stay two.
- **A domain's contract in up to three places** (backend `SKILL.md`, "one module, one
  responsibility") — the protocol is one concept (the wire), but a statement lives where its users
  are, so one file name can be split across `apps/runner/src/protocol/<domain>/`,
  `apps/api/src/<domain>/` and `apps/runner/src/<domain>/`: files of the protocol are in all three
  (`projects/projects.constants.ts`, `harnesses/harnesses.interface.ts`,
  `common/common.constants.ts`, `worktrees/worktrees.constants.ts`…), more in the protocol and the
  API (`runs/runs.interface.ts`, `actors/actors.constants.ts`…): a reader looks in each.
- **Generic code written twice** (backend `SKILL.md`, "every helper an injectable util") — the domain
  error, its assertions, `ErrorUtils`, `JsonUtils`, `OptionalUtils`, `BearerUtils`,
  `TtlCacheUtils`, the prompt renderer, a run's outcome, the checkout's placeholders, git remotes,
  `resolveDataDir` and `resolvePort` are in the API and in the Runner, each tested where it is, and
  nothing checks that the two copies agree but the harness pair's spec. Deliberate (D96: the Runner
  stands alone and carries its own), and a fix is made twice.
- **A dependency nobody uses** (the backend skill's [`security.md`](../.claude/skills/nestjs-backend/references/security.md),
  "Dependencies": every package runs with the member's tokens) — `tsx` in `apps/api` → remove it, or
  name what needs it.
- **A generator installed as a runtime dependency** (frontend `SKILL.md`, "shadcn/ui is a generator,
  not a dependency") — `shadcn` in `apps/web` `dependencies`, needed only for `shadcn/tailwind.css` →
  a devDependency, or the stylesheet's content in the theme; a decision for the user.
- **Rules with no tool behind them** — no `process.env` outside `config/`, Prisma only in the
  `prisma/prisma-*.repository.ts` files, no `HttpException` outside the exception filter, no type or
  schema outside the contract files, one `fetch` in `lib/http`, no palette colours: the code holds
  some of them, and neither a rule of `eslint.config.mjs` nor `npm run boundaries` checks them; only
  review does. (The packages' import directions have their tool: `npm run boundaries`.)

## Tests

The sign-offs' check is [`dco.spec.ts`](../apps/api/test/tooling/dco.spec.ts): a sign-off of the author, in another case, beside a co-author's; none, someone else's, the author under another name or address, one quoted inside a line; the report and git's log read; and the command on a repository of its own, a signed branch, a merge left unread, an unsigned commit named. [`changed-paths.spec.ts`](../apps/api/test/tooling/changed-paths.spec.ts) reads a repository's changes with no base, with the base branch (its later commits not the change's) and with no commit yet.

The public text's check is [`public-text.spec.ts`](../apps/api/test/tooling/public-text.spec.ts): each rule on every form of what it looks for and on the forms it must leave, what is read of each kind of file, the test titles, the lines, what is never read and what only for its words, the addresses found and admitted and the domains that only resemble an admitted one, the private words' reader, the report; each rule inverted makes it fail.

Nothing else here is tested: not `wait-for-api`, not the build layout, not `scripts/check-retro.mjs`, not `scripts/check-documents.mjs`,
not `scripts/check-boundaries.mjs`, not `check-build-output.mjs`, not the workflows of `.github/`, which only GitHub runs. The output check is itself the test
of the build, and it runs only when the API is built.
`npm run verify` is the only gate that combines the formatting check, the typecheck, the package
boundaries, the tests of the three packages that have them and the documents check. On GitHub, `verify.yml` runs it on every pull request ([above](#the-communitys-files-and-a-pull-requests-checks)); `.gitlab-ci.yml` runs on a tag `server-v*` or `web-v*` only (above).
