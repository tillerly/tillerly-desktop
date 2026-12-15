/**
 * The API's contracts (D177): what the dashboard and the control panel import of the API, as
 * `@tillerly/contracts/<path>`, and whatever that imports, followed file by file. `npm run boundaries`
 * holds that closure to contracts only:
 *
 *   a file of the closure   a module's *.validators.ts, *.types.ts, *.interface.ts, *.errors.ts or
 *                           *.constants.ts under apps/api/src — never a class, a port, a service, an
 *                           actor's definition or the server's configuration
 *   what it imports         zod, the Runner's protocol (@tillerly/runner/protocol/*) or another file of
 *                           the closure, type-only imports included: the dashboard's typecheck reads them
 *
 * Two closures, by where their seeds are read. The published one starts from the imports of the
 * dashboard (apps/web/src) and of the end-to-end tests (e2e/), which parse the API's answers with its
 * schemas, which Tillerly Desktop carries to every person: no contract of the platform belongs in it.
 * The checked one adds the control panel's (apps/admin/src, D178), whose contracts — those of
 * /api/platform — are held to the same rule and never published. Paths are the repository's,
 * wherever it runs from.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The API's contracts (D177), followed file by file from what the dashboard, the end-to-end tests
// and the control panel import of the API: the published closure and the checked one, which `npm
// run boundaries` holds to contracts only. `ROOT` is the repository's, wherever it runs from.
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// The alias the dashboard and the end-to-end tests import the contracts by, and where it reads them
// while the dashboard lives in this repository (apps/web/tsconfig.json, vite.config.ts).
export const CONTRACTS_ALIAS = '@tillerly/contracts/';
export const CONTRACTS_SOURCE = 'apps/api/src/';
// The Runner's protocol, which a contract may import: its own rule holds it to zod and itself.
export const PROTOCOL_ALIAS = '@tillerly/runner/protocol/';
// The packages a contract may import.
export const CONTRACT_PACKAGES = ['zod'];
// The kinds of file a contract is, by its suffix.
export const CONTRACT_FILE = /\.(validators|types|interface|errors|constants)\.ts$/;
// What is never a contract, whatever its suffix: the server's configuration (D177).
const NEVER_CONTRACTS = [
  { folder: `${CONTRACTS_SOURCE}config/`, what: "the server's configuration" },
  { folder: `${CONTRACTS_SOURCE}providers/`, what: "a vendor's adapter (D130)" },
];
// Where the seeds are read: for the published closure, the dashboard's and Tillerly Desktop's
// sources (D200) and the end-to-end tests; for the check, the control panel's sources too, which no person's application carries.
export const PUBLISHED_SEED_FOLDERS = ['apps/web/src', 'apps/desktop/src', 'e2e'];
export const CHECKED_SEED_FOLDERS = PUBLISHED_SEED_FOLDERS.concat(['apps/admin/src']);
// What a walk of the sources never enters: the packages, Prisma's generated client, what the
// end-to-end tests' stack built (e2e/.stack), and the packages' builds and bundles.
const SKIPPED_DIRS = ['node_modules', '.stack', 'generated', 'dist', 'bundle', 'release', 'stage'];
export const SOURCE = /\.(ts|tsx|mts)$/;
// A module named by an import, an export or a dynamic import — `import './x'` for its side effects
// included —: its specifier, in the first group that matched.
const SPECIFIER =
  /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;

// Every source file under a folder of the repository, by its path from the root.
export const filesUnder = (dir, source = SOURCE) =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return SKIPPED_DIRS.includes(entry.name) ? [] : filesUnder(path, source);
    return source.test(entry.name) ? [path] : [];
  });

// Every module a file names, in its order.
export const specifiersOf = (file) =>
  Array.from(readFileSync(join(ROOT, file), 'utf8').matchAll(SPECIFIER)).map(
    (match) => match[1] ?? match[2] ?? match[3],
  );

// The file a relative specifier names, as TypeScript resolves it: the file, or a folder's index.
const sourceFileOf = (target) =>
  [`${target}.ts`, `${target}/index.ts`].find((candidate) => existsSync(join(ROOT, candidate))) ??
  `${target}.ts`;

// The file a specifier of `file` names inside the repository, or null for a package.
const targetOf = (file, specifier) => {
  if (specifier.startsWith(CONTRACTS_ALIAS)) {
    return sourceFileOf(`${CONTRACTS_SOURCE}${specifier.slice(CONTRACTS_ALIAS.length)}`);
  }
  if (specifier.startsWith('.')) {
    return sourceFileOf(relative(ROOT, resolve(ROOT, dirname(file), specifier)));
  }
  return null;
};

// Why a contract may not import a specifier, or null when it may.
const crossingOf = (specifier, target) => {
  if (target !== null) {
    return target.startsWith(CONTRACTS_SOURCE) ? null : 'a file outside the API';
  }
  if (specifier.startsWith(PROTOCOL_ALIAS) || CONTRACT_PACKAGES.includes(specifier)) return null;
  return 'a package a contract may not import';
};

// Every import of the contracts by the files under some folders: the file and what it names.
export const seedsUnder = (folders) =>
  folders
    .flatMap((folder) => filesUnder(folder))
    .flatMap((file) =>
      specifiersOf(file)
        .filter((specifier) => specifier.startsWith(CONTRACTS_ALIAS))
        .map((specifier) => ({ from: file, specifier })),
    );

// The closure of some seeds: its files, in the order they were reached, the protocol's files it
// imports, and every refusal — a file that is not a contract, an import a contract may not make.
export const closureOf = (seeds) => {
  const reachedBy = new Map();
  const protocol = new Set();
  const refusals = [];
  const queue = seeds.map(({ from, specifier }) => ({ from, target: targetOf(from, specifier) }));
  while (queue.length > 0) {
    const { from, target } = queue.shift();
    if (reachedBy.has(target)) continue;
    reachedBy.set(target, from);
    const never = NEVER_CONTRACTS.find(({ folder }) => target.startsWith(folder));
    if (never !== undefined) {
      refusals.push(`${target}, reached from ${from}, is ${never.what}, never a contract (D177)`);
      continue;
    }
    if (!CONTRACT_FILE.test(target)) {
      refusals.push(`${target}, reached from ${from}, is not a contract file (D177)`);
      continue;
    }
    for (const specifier of specifiersOf(target)) {
      const next = targetOf(target, specifier);
      const why = crossingOf(specifier, next);
      if (why !== null) {
        refusals.push(`${target} imports ${specifier}: ${why} (D177)`);
      } else if (next !== null) {
        queue.push({ from: target, target: next });
      } else if (specifier.startsWith(PROTOCOL_ALIAS)) {
        protocol.add(specifier.slice(PROTOCOL_ALIAS.length));
      }
    }
  }
  return { files: Array.from(reachedBy.keys()), protocol: Array.from(protocol), refusals };
};

// The closure of what the files under some folders import: CHECKED_SEED_FOLDERS for the check,
// PUBLISHED_SEED_FOLDERS for what the dashboard carries.
export const contractsClosure = (folders) => closureOf(seedsUnder(folders));

// What tells a contract of the platform (/api/platform, the control panel's), which is never
// published: its file's name, or a word of its text — the routes in a comment, the path's constant.
// Each signal with what the refusal says of it.
const PLATFORM_SIGNALS = [
  {
    holds: ({ file }) => basename(file).startsWith('platform'),
    why: "its name says it is the platform's",
  },
  {
    holds: ({ text }) => /\/api\/platform|PLATFORM_PATH/.test(text),
    why: "it names the platform's routes or path (/api/platform, PLATFORM_PATH)",
  },
  // The platform's prefix as a route under /api, quoted ('/platform'): how a table of routes, such as
  // ROUTES_OF_THE_PERSON, would name it.
  {
    holds: ({ text }) => /['"`]\/platform['"`/]/.test(text),
    why: "it names the platform's route ('/platform')",
  },
];

// The files of the published closure that are the platform's: one refusal per signal held.
export const platformRefusalsOf = (files) =>
  files.flatMap((file) => {
    const source = { file, text: readFileSync(join(ROOT, file), 'utf8') };
    return PLATFORM_SIGNALS.filter(({ holds }) => holds(source)).map(
      ({ why }) => `${file} is in the published contracts, but ${why}: never published`,
    );
  });

// What `npm run boundaries` refuses of the contracts: whatever is no contract, the control panel's
// closure included, and a contract of the platform in the published closure, which every person's
// Tillerly Desktop carries.
export const contractRefusalsOf = (checked, published) =>
  checked.refusals.concat(platformRefusalsOf(published.files));
