// What the installer carries of the local edition's API (D184), staged before electron-builder runs:
//
//   bundle/api/                 in the application's archive (app.asar)
//     dist/app/main.js          the API's bundle (npm run bundle -w @tillerly/api: tsc, then esbuild
//                               --packages=external)
//     prompts/, src/providers/<vendor>/prompts/   the actors' prompts, where the API reads them from
//                               its own folder (api-paths.ts), as in its checkout
//     prisma/                   unpacked from the archive: the schema, the migrations and Prisma's
//                               configuration of the installed API (api-prisma.config.mjs), which the
//                               schema engine reads from the disk
//     node_modules/             the API's dependencies and the Prisma CLI, staged to what migrate
//                               deploy runs, both copied from this repository's installed tree
//   stage/<os>-<arch>/          outside the archive, by architecture (electron-builder's extraResources)
//     postgres/                 @embedded-postgres's binaries, pruned
//     prisma/schema-engine      Prisma's schema engine
//
// Every native binary there is signed by electron-builder with the application.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative } from 'node:path';

// How the installer's copy of the local edition's API is staged (D184): its bundle, prompts,
// schema and migrations, its dependencies and the Prisma CLI pruned to what migrate deploy runs,
// then by architecture PostgreSQL's binaries and Prisma's schema engine — each rule named, each
// step a function.
//
// The packages of the API's dependencies that are not staged: the Runner's protocol, which esbuild
// bundles into dist/app/main.js (the API's bundle's --alias: @tillerly/runner's exports would name a
// dist/ the archive does not hold).
export const BUNDLED_DEPENDENCIES = ['@tillerly/runner'];

// The Prisma CLI, staged to what `prisma migrate deploy` loads (on Prisma 7.10, its cli.js requires
// @prisma/studio-core's data/ and @prisma/dev at its start, never their user interface nor their
// embedded database): the CLI's build, the closure of these packages, and of these two only the
// parts below.
export const PRISMA_CLI_ROOTS = ['@prisma/engines', '@prisma/config', '@prisma/dev'];
export const PRISMA_CLI_PARTS = {
  prisma: ['package.json', 'build'],
  '@prisma/studio-core': ['package.json', 'LICENSE', 'dist/data'],
};
// What the closure leaves out: @prisma/dev's embedded database and servers, which migrate deploy never
// starts, and the schema engine of the build machine (staged by architecture, below).
export const PRISMA_CLI_LEFT_OUT = [
  '@electric-sql/',
  '@prisma/query-plan-executor',
  '@prisma/streams-local',
];
export const PRISMA_DEV_LEFT_OUT = ['dist/runtime-assets'];
// Of the CLI's build, what migrate deploy never loads: the query compilers of every database, which
// generate and Studio use, and Studio: migrate deploy runs without them.
export const PRISMA_BUILD_LEFT_OUT = /^(query_compiler_|studio\.)/;
// Types only, which some packages list among their dependencies.
export const TYPES_ONLY = '@types/';

// Prisma's client keeps the runtime of every database: the API's bundle reads PostgreSQL's alone.
export const PRISMA_CLIENT_KEPT = [
  'package.json',
  'LICENSE',
  'runtime/client.js',
  'runtime/query_compiler_fast_bg.postgresql.js',
  'runtime/query_compiler_fast_bg.postgresql.wasm-base64.js',
];

// What no package needs at runtime: its types, its source maps, its markdown — its licence kept.
export const PRUNED_FILES = /\.(d\.ts|d\.mts|d\.cts|map|md|markdown)$/i;
export const KEPT_FILES = /^(licen[cs]e|notice|copying)/i;

// PostgreSQL's binaries (macOS 325 MB unpacked, universal and each dylib three times; Linux 60 MB):
// the three programs, the libraries they load, PL/pgSQL, the snowball dictionaries initdb installs
// and the encoding conversions; of share/, all but the extensions other than PL/pgSQL's and two
// samples no program reads. The migrations need no extension (gen_random_uuid is PostgreSQL's own).
export const POSTGRES_PROGRAMS = ['initdb', 'pg_ctl', 'postgres'];
export const POSTGRES_MODULE = /^(plpgsql|dict_snowball)\.|_and_/;
export const POSTGRES_UNUSED_SHARE = ['psqlrc.sample', 'pg_service.conf.sample'];
export const POSTGRES_EXTENSION_KEPT = 'plpgsql';
// Linux: every shared library but those of ecpg and pgtypes (no program here links them), no static
// one; their names as the package's postinstall makes them (pg-symlinks.json).
export const LINUX_LIBRARY_LEFT_OUT = /^lib(ecpg|pgtypes)|\.a$/;

// electron-builder's architectures, as lipo and Prisma name them.
export const LIPO_ARCHS = { arm64: 'arm64', x64: 'x86_64' };
export const SCHEMA_ENGINE_TARGETS = { 'darwin-arm64': 'darwin-arm64', 'darwin-x64': 'darwin' };
// electron-builder's names of the systems (its ${os} of extraResources).
export const BUILDER_OS = { darwin: 'mac', linux: 'linux' };

// The folder a package is in, as Node resolves it from a folder of the installed tree.
const resolveFrom = (root, from, name) => {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (dir === root || dir === dirname(dir)) return null;
  }
};

const dependenciesOf = (dir) => {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  return Object.keys(pkg.dependencies ?? {}).concat(Object.keys(pkg.optionalDependencies ?? {}));
};

// The packages names need, transitively, from the installed tree: their folders, those a name of
// `leftOut` starts left out with what only they need.
export function closureOf(root, names, leftOut = []) {
  const seen = new Set();
  const out = (dir) =>
    leftOut.some((prefix) => relative(root, dir).includes(`node_modules/${prefix}`));
  const todo = names.map((name) => resolveFrom(root, root, name));
  while (todo.length > 0) {
    const dir = todo.pop();
    if (dir === null || seen.has(dir) || out(dir)) continue;
    seen.add(dir);
    dependenciesOf(dir).forEach((name) => todo.push(resolveFrom(root, dir, name)));
  }
  return Array.from(seen).sort();
}

const pruned = (from) => !(PRUNED_FILES.test(basename(from)) && !KEPT_FILES.test(basename(from)));

const copyPackage = (root, dir, out, parts) => {
  const target = join(out, relative(root, dir));
  (parts ?? ['.']).forEach((part) => {
    const source = join(dir, part);
    if (existsSync(source)) {
      cpSync(source, join(target, part), { recursive: true, dereference: true, filter: pruned });
    }
  });
};

// The API's bundle's companions in bundle/api: its prompts, its providers' prompts, its schema,
// migrations and Prisma's configuration, and node_modules.
export function stageApi({ repository, out }) {
  const api = join(repository, 'apps', 'api');
  cpSync(join(api, 'prompts'), join(out, 'prompts'), { recursive: true });
  readdirSync(join(api, 'src', 'providers'), { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(join(api, 'src', 'providers', entry.name, 'prompts')),
    )
    .forEach((entry) =>
      cpSync(
        join(api, 'src', 'providers', entry.name, 'prompts'),
        join(out, 'src', 'providers', entry.name, 'prompts'),
        { recursive: true },
      ),
    );
  rmSync(join(out, 'prisma'), { recursive: true, force: true });
  cpSync(join(api, 'prisma', 'schema.prisma'), join(out, 'prisma', 'schema.prisma'));
  cpSync(join(api, 'prisma', 'migrations'), join(out, 'prisma', 'migrations'), { recursive: true });
  cpSync(
    new URL('./api-prisma.config.mjs', import.meta.url),
    join(out, 'prisma', 'prisma.config.mjs'),
  );
  return stageModules({ repository, out: join(out, 'node_modules') });
}

// node_modules of bundle/api: the API's dependencies and the Prisma CLI, from the installed tree, at
// the paths Node resolves them by — a package nested under another stays nested.
export function stageModules({ repository, out }) {
  const api = JSON.parse(readFileSync(join(repository, 'apps', 'api', 'package.json'), 'utf8'));
  const names = Object.keys(api.dependencies).filter(
    (name) => !BUNDLED_DEPENDENCIES.includes(name),
  );
  const nodeModules = join(out, '..');
  rmSync(out, { recursive: true, force: true });
  const modules = closureOf(
    repository,
    names.concat(PRISMA_CLI_ROOTS),
    PRISMA_CLI_LEFT_OUT.concat(TYPES_ONLY),
  );
  const parts = Object.fromEntries(
    Object.entries(PRISMA_CLI_PARTS)
      .map(([name, kept]) => [resolveFrom(repository, repository, name), kept])
      .concat([[resolveFrom(repository, repository, '@prisma/client'), PRISMA_CLIENT_KEPT]]),
  );
  modules
    .concat(Object.keys(parts).filter((dir) => !modules.includes(dir)))
    .forEach((dir) => copyPackage(repository, dir, nodeModules, parts[dir]));
  PRISMA_DEV_LEFT_OUT.forEach((part) =>
    rmSync(join(out, '@prisma', 'dev', part), { recursive: true, force: true }),
  );
  readdirSync(join(out, 'prisma', 'build'))
    .filter((name) => PRISMA_BUILD_LEFT_OUT.test(name))
    .forEach((name) => rmSync(join(out, 'prisma', 'build', name), { force: true }));
  readdirSync(join(out, '@prisma', 'engines'))
    .filter((name) => name.startsWith('schema-engine-'))
    .forEach((name) => rmSync(join(out, '@prisma', 'engines', name), { force: true }));
  return { packages: modules.length };
}

// The dylibs of a macOS folder its programs and modules load, by their @rpath name, transitively.
const dylibsOf = (native, files) => {
  const seen = new Set();
  const todo = files.concat();
  while (todo.length > 0) {
    const file = todo.pop();
    execFileSync('otool', ['-L', file], { encoding: 'utf8' })
      .split('\n')
      .slice(1)
      .map((line) => line.trim().split(' ')[0])
      .filter((name) => name.startsWith('@rpath/') || name.startsWith('@loader_path/'))
      .map((name) => basename(name))
      .filter((name) => !seen.has(name))
      .forEach((name) => {
        seen.add(name);
        todo.push(join(native, 'lib', name));
      });
  }
  return Array.from(seen).sort();
};

// A Mach-O file thinned to one architecture: the package's are universal.
const thin = (from, to, arch) => {
  const archs = execFileSync('lipo', ['-archs', from], { encoding: 'utf8' }).trim().split(' ');
  if (archs.length > 1) {
    execFileSync('lipo', [from, '-thin', LIPO_ARCHS[arch], '-output', to]);
  } else {
    cpSync(from, to);
  }
};

const shareOf = (native, out) => {
  cpSync(join(native, 'share'), join(out, 'share'), { recursive: true });
  const extensions = join(out, 'share', 'postgresql', 'extension');
  readdirSync(extensions)
    .filter((name) => !name.startsWith(POSTGRES_EXTENSION_KEPT))
    .forEach((name) => rmSync(join(extensions, name)));
  POSTGRES_UNUSED_SHARE.forEach((name) =>
    rmSync(join(out, 'share', 'postgresql', name), { force: true }),
  );
};

const POSTGRES_STAGERS = {
  // macOS: thinned, each dylib once — its other names symlinks to it.
  darwin: (native, out, arch) => {
    const modules = readdirSync(join(native, 'lib', 'postgresql')).filter((name) =>
      POSTGRES_MODULE.test(name),
    );
    POSTGRES_PROGRAMS.forEach((name) =>
      thin(join(native, 'bin', name), join(out, 'bin', name), arch),
    );
    modules.forEach((name) =>
      thin(join(native, 'lib', 'postgresql', name), join(out, 'lib', 'postgresql', name), arch),
    );
    const loaded = dylibsOf(
      native,
      POSTGRES_PROGRAMS.map((name) => join(native, 'bin', name)).concat(
        modules.map((name) => join(native, 'lib', 'postgresql', name)),
      ),
    );
    const byContent = new Map();
    loaded.forEach((name) => {
      const hash = createHash('sha256')
        .update(readFileSync(join(native, 'lib', name)))
        .digest('hex');
      const first = byContent.get(hash);
      if (first) {
        symlinkSync(first, join(out, 'lib', name));
      } else {
        byContent.set(hash, name);
        thin(join(native, 'lib', name), join(out, 'lib', name), arch);
      }
    });
  },
  // Linux: the shared libraries but ecpg's and pgtypes', their other names symlinks as the package's
  // postinstall makes them.
  linux: (native, out) => {
    POSTGRES_PROGRAMS.forEach((name) => cpSync(join(native, 'bin', name), join(out, 'bin', name)));
    readdirSync(join(native, 'lib'), { withFileTypes: true })
      .filter((entry) => entry.isFile() && !LINUX_LIBRARY_LEFT_OUT.test(entry.name))
      .forEach((entry) => cpSync(join(native, 'lib', entry.name), join(out, 'lib', entry.name)));
    readdirSync(join(native, 'lib', 'postgresql'))
      .filter((name) => POSTGRES_MODULE.test(name))
      .forEach((name) =>
        cpSync(join(native, 'lib', 'postgresql', name), join(out, 'lib', 'postgresql', name)),
      );
    const links = JSON.parse(
      readFileSync(join(native, '..', 'native', 'pg-symlinks.json'), 'utf8'),
    );
    links
      .map((link) => [basename(link.source), basename(link.target)])
      .filter(
        ([source, target]) =>
          existsSync(join(out, 'lib', source)) && !existsSync(join(out, 'lib', target)),
      )
      .forEach(([source, target]) => symlinkSync(source, join(out, 'lib', target)));
  },
};

// The installed package of PostgreSQL's binaries for a target: macOS's are universal, so either
// darwin package serves both architectures; Linux's is the target's own.
export function postgresPackageOf(repository, platform, arch) {
  const candidates =
    platform === 'darwin' ? ['darwin-arm64', 'darwin-x64'] : [`${platform}-${arch}`];
  const found = candidates
    .map((name) => join(repository, 'node_modules', '@embedded-postgres', name, 'native'))
    .find((dir) => existsSync(join(dir, 'bin', 'postgres')));
  if (found === undefined) {
    throw new Error(
      `No PostgreSQL binaries for ${platform}-${arch}: npm installs @embedded-postgres/${candidates[0]} on that system`,
    );
  }
  return found;
}

export function stagePostgres({ repository, platform, arch, out }) {
  const native = postgresPackageOf(repository, platform, arch);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'bin'), { recursive: true });
  mkdirSync(join(out, 'lib', 'postgresql'), { recursive: true });
  POSTGRES_STAGERS[platform](native, out, arch);
  shareOf(native, out);
  return { from: sizeOf(native), to: sizeOf(out) };
}

// Prisma's schema engine of another system or architecture, downloaded by Prisma's own fetcher into
// target. The fetcher writes into a folder that is there: one missing, it returns having downloaded
// nothing, and says nothing.
async function fetchSchemaEngine({ engines, platform, arch, out, target }) {
  const require = createRequire(join(engines, 'package.json'));
  const { download } = require('@prisma/fetch-engine');
  const { enginesVersion } = require('@prisma/engines-version');
  const binaryTarget = SCHEMA_ENGINE_TARGETS[`${platform}-${arch}`];
  if (binaryTarget === undefined) {
    throw new Error(`Prisma's schema engine for ${platform}-${arch} is staged on that system only`);
  }
  const fetched = join(out, 'fetched');
  mkdirSync(fetched, { recursive: true });
  await download({
    binaries: { 'schema-engine': fetched },
    binaryTargets: [binaryTarget],
    version: enginesVersion,
    showProgress: false,
  });
  const engine = readdirSync(fetched).find((name) => name.startsWith('schema-engine-'));
  if (engine === undefined) {
    throw new Error(
      `Prisma's fetcher wrote no schema engine for ${binaryTarget} ${enginesVersion}`,
    );
  }
  cpSync(join(fetched, engine), target);
  rmSync(fetched, { recursive: true, force: true });
}

// Prisma's schema engine for a target: the one npm installed when it is this machine's, else
// downloaded by Prisma's own fetcher (a macOS build of both architectures on one of them).
export async function stageSchemaEngine({ repository, platform, arch, out }) {
  const engines = join(repository, 'node_modules', '@prisma', 'engines');
  const installed = readdirSync(engines).find((name) => name.startsWith('schema-engine-'));
  mkdirSync(out, { recursive: true });
  const target = join(out, 'schema-engine');
  if (platform === process.platform && arch === process.arch && installed !== undefined) {
    cpSync(join(engines, installed), target);
  } else {
    await fetchSchemaEngine({ engines, platform, arch, out, target });
  }
  chmodSync(target, 0o755);
}

// A folder's size in bytes, its symlinks counted as links.
export function sizeOf(folder) {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .reduce((sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size, 0);
}
