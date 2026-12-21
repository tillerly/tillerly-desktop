#!/usr/bin/env node
/**
 * Keeps the packages apart: what each one may import of the others (D96, D200), read in every folder
 * of each — its sources, its tests, its scripts, its window and its end-to-end support.
 *
 *   apps/runner        nothing of another package: the Runner process alone; its protocol
 *                      (src/protocol) is the only door into it
 *   apps/runner/src/protocol   zod and itself only: the contract both processes speak, no Nest, no
 *                      code of the Runner's
 *   apps/desktop       Tillerly Desktop (D200): of another package, only the API's contracts
 *                      (@tillerly/contracts/*, whose closure the contracts' check reads), the Runner's
 *                      protocol and the interface's package (@tillerly/ui) — never another file of the
 *                      Runner, of the API, of the dashboard or of the control panel
 *   apps/desktop/src/bridge   zod and itself only: what the main process tells the dashboard's
 *                      window (@tillerly/desktop/bridge/*), the one part of the desktop the dashboard
 *                      imports
 *   apps/api/src       the Runner's protocol (@tillerly/runner/protocol), never the rest of
 *                      the Runner: the API runs no CLI (its tests may, through @runner/*, to run the
 *                      two together)
 *   apps/web/src       the API's contracts (@tillerly/contracts/*), the Runner's protocol, the
 *                      desktop's bridge and the interface's package (@tillerly/ui), never the rest of
 *                      the Runner or of the desktop, nothing of the API's providers, and nothing of the
 *                      control panel (D178)
 *   apps/admin/src     the control panel (D178): of another package, only the interface's package
 *                      (@tillerly/ui), the API's contracts (@tillerly/contracts) and the Runner's
 *                      protocol — never the dashboard, whose copies it holds on purpose
 *   packages/ui/src    no application: the interface's package is given what it needs (D178)
 *   e2e                nothing of any package but the API's contracts: the end-to-end tests see the
 *                      service as the browser does, over HTTP (D131), and parse its answers with the
 *                      contracts' schemas (D177)
 *
 * And keeps the contracts contracts only (D177, scripts/contracts.mjs): what the dashboard, the
 * end-to-end tests and the control panel import as @tillerly/contracts/*, and whatever that imports, is
 * a module's *.validators, *.types, *.interface, *.errors or *.constants file importing zod, the
 * Runner's protocol and other contracts only; and the dashboard's and the end-to-end tests' closure,
 * which every person's Tillerly Desktop carries, holds none of the platform's — a file named
 * platform*, or naming /api/platform or PLATFORM_PATH: refused.
 *
 * And keeps the domain apart from the vendors, inside a package (D130):
 *
 *   apps/api/src/providers/<vendor>/   a provider imports its own folder, the domain's side for
 *                      providers (connectors/vendors/), common/ and the contract files of any module
 *                      (*.port, *.interface, *.types, *.validators, *.errors, *.constants) — never a
 *                      service, a repository, a mapper, a util of the domain, nor another provider
 *   the rest of apps/api/src           nothing of providers/ but the list of plug-ins
 *                      (providers/providers.ts), imported by the composition root, app.module.ts
 *   harnesses/<key>/, in the API and the Runner   imported only from their package's harnesses/
 *                      folder (its list of plug-ins or adapters); a harness imports its own folder, its
 *                      package's common/, the Runner's protocol and contract files, never another
 *                      adapter's folder
 *   a vendor's or a harness's name     in no identifier and no string of the domain's code, in the
 *                      API and the Runner — only in providers/ and harnesses/, which hold the adapters
 *                      (and the protocol's registries.constants.ts, the registries and the code hosts'
 *                      downloads every session reaches, D226, and its never-reached.constants.ts, the
 *                      code hosts no session reaches, D213)
 *                      and their lists; a comment may name one. The names are read from the
 *                      tree: the folders of providers/, the names its adapters' files start with
 *                      (bitbucket.client.ts), and the harnesses
 *   the same names     in no word of the actors' prompts (apps/api/prompts/<actor>/*.md), which speak of the
 *                      roles: a provider's words are in its own prompts/, read through its plug-in
 *
 * The compiler cannot hold this: one tsconfig types an app's sources and its tests together, the
 * tests reach further, and the scripts are typed by none. It runs from any directory: paths are resolved from the repository root.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import {
  CHECKED_SEED_FOLDERS,
  CONTRACTS_ALIAS,
  PROTOCOL_ALIAS,
  PUBLISHED_SEED_FOLDERS,
  ROOT,
  contractsClosure,
  contractRefusalsOf,
  filesUnder,
  SOURCE,
  specifiersOf,
} from './contracts.mjs';

const PROTOCOL = 'apps/runner/src/protocol/';
const BRIDGE = 'apps/desktop/src/bridge/';
// The Runner's package, of which the API and the dashboard may import its protocol only.
const RUNNER_PACKAGE = '@tillerly/runner';
// Tillerly Desktop's package, of which the dashboard may import its bridge only (D200).
const BRIDGE_ALIAS = '@tillerly/desktop/bridge/';
// What the boundaries read in every folder: the sources, and the scripts' modules.
const READ = /\.(ts|tsx|mts|mjs)$/;
// The interface's package and the control panel itself (D178); the API's contracts as the control
// panel imports them are contracts.mjs's alias.
const UI_ALIAS = '@tillerly/ui/';
const ADMIN_PACKAGE = '@tillerly/admin';
const WEB_PACKAGE = '@tillerly/web';
// Where each package is, the folders an import of it must not reach (but those it may), the aliases
// it must not use, and, for the protocol, the only packages it may import.
const PACKAGE_RULES = [
  {
    from: 'apps/runner/src/protocol',
    never: ['apps/', 'packages/'],
    but: [PROTOCOL],
    aliases: ['@'],
    packages: ['zod'],
  },
  {
    from: 'apps/runner/src',
    never: ['apps/', 'packages/'],
    but: ['apps/runner/'],
    aliases: ['@api/', '@runner/', PROTOCOL_ALIAS],
    only: { scope: '@tillerly/', prefixes: [] },
  },
  {
    from: 'apps/runner/test',
    never: ['apps/', 'packages/'],
    but: ['apps/runner/'],
    aliases: ['@api/', PROTOCOL_ALIAS],
    only: { scope: '@tillerly/', prefixes: [] },
  },
  {
    from: 'apps/runner/scripts',
    never: ['apps/', 'packages/'],
    but: ['apps/runner/'],
    aliases: ['@api/', '@runner/'],
    only: { scope: '@tillerly/', prefixes: [] },
  },
  {
    from: 'apps/desktop/src/bridge',
    never: ['apps/', 'packages/'],
    but: [BRIDGE],
    aliases: ['@'],
    packages: ['zod'],
  },
  {
    from: 'apps/api/src',
    never: ['apps/runner/', 'apps/desktop/', 'apps/web/', 'packages/'],
    aliases: ['@runner/', RUNNER_PACKAGE, '@tillerly/desktop'],
  },
  {
    from: 'apps/web/src',
    // The API only through the contracts' alias, whose closure the contracts' check reads (D177);
    // the desktop only through its bridge (D200).
    never: ['apps/runner/', 'apps/desktop/', 'apps/api/', 'apps/admin/', 'packages/'],
    aliases: ['@runner/', '@api/', '@tillerly/contracts/providers/'],
    only: {
      scope: '@tillerly/',
      prefixes: [UI_ALIAS, CONTRACTS_ALIAS, PROTOCOL_ALIAS, BRIDGE_ALIAS],
    },
  },
  {
    // Of the @tillerly/* names, only those three: `only` lists the prefixes a name of the scope may
    // start with.
    from: 'apps/admin/src',
    never: ['apps/', 'packages/'],
    but: ['apps/admin/'],
    aliases: ['@api/', '@runner/', WEB_PACKAGE, ADMIN_PACKAGE],
    only: { scope: '@tillerly/', prefixes: [UI_ALIAS, CONTRACTS_ALIAS, PROTOCOL_ALIAS] },
  },
  {
    from: 'packages/ui/src',
    never: ['apps/'],
    aliases: [
      '@/',
      '@api/',
      '@runner/',
      RUNNER_PACKAGE,
      WEB_PACKAGE,
      ADMIN_PACKAGE,
      CONTRACTS_ALIAS,
    ],
  },
  {
    from: 'e2e',
    never: ['apps/', 'packages/'],
    aliases: [
      '@/',
      '@api/',
      '@runner/',
      PROTOCOL_ALIAS,
      RUNNER_PACKAGE,
      '@tillerly/contracts/providers/',
    ],
  },
];
// The desktop's every folder (D200): of the @tillerly/* names, only the contracts, the protocol and
// the interface's package; never a path into another package.
const DESKTOP_RULES = ['src', 'test', 'window', 'e2e', 'scripts'].map((folder) => ({
  from: `apps/desktop/${folder}`,
  never: ['apps/', 'packages/'],
  but: ['apps/desktop/'],
  aliases: ['@api/', '@runner/', '@tillerly/contracts/providers/'],
  only: { scope: '@tillerly/', prefixes: [UI_ALIAS, CONTRACTS_ALIAS, PROTOCOL_ALIAS] },
}));
const RULES = PACKAGE_RULES.concat(DESKTOP_RULES);
// The walk of the sources and the reading of their imports are the contracts' (contracts.mjs): the
// generated client, node_modules and the end-to-end tests' stack are never entered.

// A name of a scope the rule narrows (`only`) that starts with none of its prefixes.
const outsideOnly = (rule, specifier) =>
  rule.only !== undefined &&
  specifier.startsWith(rule.only.scope) &&
  !rule.only.prefixes.some((prefix) => specifier.startsWith(prefix));

// The Runner's protocol, open to a rule that does not name its alias among those it refuses.
const protocolOpen = (rule, specifier) =>
  specifier.startsWith(PROTOCOL_ALIAS) && !rule.aliases.includes(PROTOCOL_ALIAS);
// An alias the rule refuses, the protocol's when it is open aside.
const refusedAlias = (rule, specifier) =>
  !protocolOpen(rule, specifier) && rule.aliases.some((alias) => specifier.startsWith(alias));
// A package or an alias a rule refuses: with a list of packages, any not listed; else a name of the
// scope it narrows outside its prefixes, or an alias it refuses.
const refusedName = (rule, specifier) =>
  rule.packages
    ? !rule.packages.includes(specifier)
    : outsideOnly(rule, specifier) || refusedAlias(rule, specifier);
// A path a rule refuses: into a folder it never reaches, but those it may.
const refusedPath = (rule, target) =>
  !(rule.but ?? []).some((folder) => target.startsWith(folder)) &&
  rule.never.some((folder) => target.startsWith(folder));

// What an import crosses, by its kind: a relative path is read from the file's folder, any other
// name as it is written.
const crossingOfName = (rule, _file, specifier) =>
  refusedName(rule, specifier) ? specifier : null;
const crossingOfPath = (rule, file, specifier) => {
  const target = relative(ROOT, resolve(ROOT, dirname(file), specifier));
  return refusedPath(rule, target) ? target : null;
};
const crossingOf = (rule, file, specifier) =>
  (specifier.startsWith('.') ? crossingOfPath : crossingOfName)(rule, file, specifier);

const crossings = RULES.flatMap((rule) =>
  filesUnder(rule.from, READ).flatMap((file) =>
    specifiersOf(file)
      .map((specifier) => ({ file, crossing: crossingOf(rule, file, specifier) }))
      .filter(({ crossing }) => crossing !== null),
  ),
);

// Inside the API and the Runner: the domain and the vendors' adapters (D130).
const API = 'apps/api/src/';
const PROVIDERS = `${API}providers/`;
const PROVIDER_LIST = `${PROVIDERS}providers.ts`;
const COMPOSITION_ROOT = `${API}app.module.ts`;
// Besides contract files, what an adapter's folder may import: for a provider, what the domain offers
// the providers and what is no domain's at all; for a harness, its package's common/, and the
// Runner's protocol, which is contract only (D96).
const FOR_PROVIDERS = [`${API}connectors/vendors/`, `${API}common/`];
const FOR_HARNESSES = {
  'apps/api/src/harnesses/': [`${API}common/`],
  'apps/runner/src/harnesses/': ['apps/runner/src/common/', 'apps/runner/src/protocol/'],
};
const CONTRACT = /\.(port|interface|types|validators|errors|constants)\.ts$/;
const HARNESS_HOMES = ['apps/api/src/harnesses/', 'apps/runner/src/harnesses/'];
// The harnesses: the folders of the API's harnesses/ that hold a plug-in, <key>/<key>.plugin.ts (D105);
// the Runner's adapter of each is its folder of the same key.
const HARNESSES = readdirSync(join(ROOT, HARNESS_HOMES[0]), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((key) => readdirSync(join(ROOT, HARNESS_HOMES[0], key)).includes(`${key}.plugin.ts`));

// The adapter's folder a path is in — providers/<vendor>/ or harnesses/<key>/ —, or null.
const adapterOf = (path) => {
  const provider = path.startsWith(PROVIDERS) && path.slice(PROVIDERS.length).split('/');
  if (provider && provider.length > 1) return `${PROVIDERS}${provider[0]}/`;
  const home = HARNESS_HOMES.find((folder) => path.startsWith(folder));
  const harness = home && path.slice(home.length).split('/');
  return harness && harness.length > 1 && HARNESSES.includes(harness[0])
    ? `${home}${harness[0]}/`
    : null;
};
const homeOf = (adapter) => adapter.slice(0, adapter.slice(0, -1).lastIndexOf('/') + 1);

const sourceFileOf = (target) =>
  [`${target}.ts`, target, `${target}/index.ts`].find((candidate) => {
    try {
      return readFileSync(join(ROOT, candidate)) && true;
    } catch {
      return false;
    }
  }) ?? `${target}.ts`;

// What an adapter's folder may import besides its own: a contract file, or a folder open to it — to a
// provider, FOR_PROVIDERS; to a harness, its package's FOR_HARNESSES.
const openFoldersOf = (adapter) =>
  adapter.startsWith(PROVIDERS) ? FOR_PROVIDERS : FOR_HARNESSES[homeOf(adapter)];
const reachable = (adapter, target) =>
  openFoldersOf(adapter).some((folder) => target.startsWith(folder)) || CONTRACT.test(target);

// Why an import from one file of the API or the Runner to another crosses the boundary: the first of
// these that holds of it — `from` and `to` are the adapters' folders the file and its target are in,
// or null. An adapter importing out of its folder is held by the second alone: what it may reach
// crosses nothing, and the others are of the domain's files.
const ADAPTER_CROSSINGS = [
  {
    holds: ({ from, to }) => from && to && from !== to,
    why: 'another adapter',
  },
  {
    holds: ({ from, to, target }) => from && to !== from && !reachable(from, target),
    why: 'a part of the domain an adapter must not reach',
  },
  {
    holds: ({ file, from, to }) => !from && to?.startsWith(PROVIDERS) && file !== PROVIDER_LIST,
    why: 'a provider',
  },
  {
    holds: ({ file, from, to }) => !from && to && !file.startsWith(homeOf(to)),
    why: "a harness, outside its package's list",
  },
  {
    holds: ({ file, from, target }) =>
      !from && target === PROVIDER_LIST && file !== COMPOSITION_ROOT,
    why: 'the list of providers, which only the composition root imports',
  },
];

// Why an import from one file of the API or the Runner to another crosses the boundary, or null.
const adapterCrossingOf = (file, target) => {
  const link = { file, target, from: adapterOf(file), to: adapterOf(target) };
  return ADAPTER_CROSSINGS.find(({ holds }) => holds(link))?.why ?? null;
};

const adapterCrossings = ['apps/api/src', 'apps/runner/src'].flatMap((dir) =>
  filesUnder(dir).flatMap((file) =>
    specifiersOf(file)
      .filter((specifier) => specifier.startsWith('.'))
      .map((specifier) => sourceFileOf(relative(ROOT, resolve(ROOT, dirname(file), specifier))))
      .map((target) => ({ file, target, why: adapterCrossingOf(file, target) }))
      .filter(({ why }) => why !== null),
  ),
);

// The names the domain's code never holds: each provider's folder, the first word of the files of its
// ports' folders (providers/atlassian/code-host/bitbucket.client.ts: bitbucket), and each harness.
const PROVIDER_FOLDERS = readdirSync(join(ROOT, PROVIDERS), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const ADAPTER_FILES = PROVIDER_FOLDERS.flatMap((vendor) =>
  readdirSync(join(ROOT, PROVIDERS, vendor), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((port) =>
      readdirSync(join(ROOT, PROVIDERS, vendor, port.name), { withFileTypes: true })
        .filter((entry) => entry.isFile() && SOURCE.test(entry.name))
        .map((entry) => entry.name.split('.')[0]),
    ),
);
// And the first word of each of its guides (providers/atlassian/prompts/confluence.md: confluence):
// a product no adapter is named after.
const GUIDE_FILES = PROVIDER_FOLDERS.map((vendor) => join(ROOT, PROVIDERS, vendor, 'prompts'))
  .filter((prompts) => existsSync(prompts))
  .flatMap((prompts) => readdirSync(prompts).filter((name) => name.endsWith('.md')))
  .map((name) => name.split('.')[0]);
const VENDOR_NAMES = Array.from(
  new Set(PROVIDER_FOLDERS.concat(ADAPTER_FILES, GUIDE_FILES, HARNESSES)),
);
const NAMED = new RegExp(VENDOR_NAMES.join('|'), 'i');
// Where the names belong: the adapters' folders and their lists, the harnesses' contracts in the
// protocol (D96), and the protocol's fixed lists of the code hosts, read by the API and the Runner —
// the registries and their anonymous downloads every session reaches (D226), and those no session
// reaches (D213).
const NAME_HOMES = [PROVIDERS].concat(HARNESS_HOMES, [
  'apps/runner/src/protocol/harnesses/',
  'apps/runner/src/protocol/sandbox/registries.constants.ts',
  'apps/runner/src/protocol/sandbox/never-reached.constants.ts',
]);
// A comment may name a vendor: block comments and line comments are blanked, line by line, before
// the code is read. A `//` inside a string (a URL) is no comment.
const codeOf = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

const namings = ['apps/api/src', 'apps/runner/src'].flatMap((dir) =>
  filesUnder(dir)
    .filter((file) => !NAME_HOMES.some((home) => file.startsWith(home)))
    .flatMap((file) =>
      codeOf(readFileSync(join(ROOT, file), 'utf8'))
        .split('\n')
        .map((line, index) => ({
          file,
          line: index + 1,
          name: line.match(NAMED)?.[0],
        }))
        .filter(({ name }) => name !== undefined),
    ),
);

// The actors' prompts, whole: a prompt has no comment. Each actor's is a folder, its core and its
// instructions: every markdown file below, at any depth.
const PROMPTS = 'apps/api/prompts';
const promptNamings = readdirSync(join(ROOT, PROMPTS), { recursive: true })
  .filter((name) => name.endsWith('.md'))
  .flatMap((name) =>
    readFileSync(join(ROOT, PROMPTS, name), 'utf8')
      .split('\n')
      .map((line, index) => ({
        file: `${PROMPTS}/${name}`,
        line: index + 1,
        name: line.match(NAMED)?.[0],
      }))
      .filter(({ name }) => name !== undefined),
  );

// The contracts, a closure of contract files (D177): the control panel's included. Refused: whatever
// is no contract, and a contract of the platform in the published closure — the dashboard's and the
// end-to-end tests', which every person's Tillerly Desktop carries.
const contracts = contractsClosure(CHECKED_SEED_FOLDERS);
const published = contractsClosure(PUBLISHED_SEED_FOLDERS);
const contractRefusals = contractRefusalsOf(contracts, published);

for (const { file, crossing } of crossings) {
  console.error(`${file} imports ${crossing}, which its package must not reach`);
}
for (const { file, target, why } of adapterCrossings) {
  console.error(`${file} imports ${target}: ${why} (D130)`);
}
for (const { file, line, name } of namings) {
  console.error(`${file}:${line} names "${name}", a vendor or a harness: its port's words instead`);
}
for (const { file, line, name } of promptNamings) {
  console.error(
    `${file}:${line} names "${name}", a vendor or a harness: a placeholder its port fills instead`,
  );
}
for (const refusal of contractRefusals) {
  console.error(refusal);
}
if (
  crossings.length +
    adapterCrossings.length +
    namings.length +
    promptNamings.length +
    contractRefusals.length >
  0
) {
  process.exit(1);
}
console.log(
  `Package boundaries: kept. The domain and the vendors: apart, none of ${VENDOR_NAMES.length} names in its code nor in its prompts. The contracts: ${contracts.files.length} files, contracts only; ${published.files.length} published, none of the platform's.`,
);
