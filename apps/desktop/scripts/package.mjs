// npm run package (D181): the bundle made first (npm run bundle and npm run bundle:api, before
// this script), then, for each architecture asked, PostgreSQL's binaries and Prisma's schema engine
// staged outside the archive (D184: stage/<os>-<arch>), then Tillerly Desktop's installer
// for this system and its architecture — or those `--arch` names, comma separated (the GitHub Actions
// workflow's arm64,x64 on macOS) — into release/. Never published: electron-builder is told so; the
// workflow uploads what it wrote. With --release, the workflow's, a build that could not be signed and
// notarized stops before anything is staged, naming the variables it lacks (D233).
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { Arch, build, Platform } from 'electron-builder';
import { BUILDER_OS, sizeOf, stagePostgres, stageSchemaEngine } from './api-staging.mjs';
import { assertBindingsOf } from './native-bindings.mjs';
import {
  electronDistOf,
  packageConfigOf,
  PRODUCT_NAME,
  releaseMissingOf,
  STAGE_DIR,
} from './package-config.mjs';

const PACKAGE_DIR = fileURLToPath(new URL('..', import.meta.url));
const REPOSITORY = join(PACKAGE_DIR, '..', '..');

// The platform's builder target, by Node's name for it.
const PLATFORMS = { darwin: Platform.MAC, linux: Platform.LINUX };

const { values } = parseArgs({
  options: {
    arch: { type: 'string', default: process.arch },
    release: { type: 'boolean', default: false },
  },
});

// A release is signed and notarized, or it is not built: unsigned, every person's Mac but the
// builder's refuses it as damaged. A build on a developer's machine may stay unsigned.
const missing = values.release ? releaseMissingOf(process.platform, process.env) : [];
if (missing.length > 0) {
  console.error(`A release must be signed and notarized: set ${missing.join(', ')}.`);
  process.exit(1);
}

// Electron's own binary, the one npm installed beside the Runner, when the architecture is this
// machine's and it was downloaded (electronDistOf); else electron-builder downloads it.
const archs = values.arch.split(',');
const installed = join(dirname(createRequire(import.meta.url).resolve('electron')), 'dist');
const electronDist = electronDistOf(archs, process.arch, installed, existsSync(installed));

const megabytes = (bytes) => `${Math.round(bytes / 1048576)} MB`;
for (const arch of archs) {
  const stage = join(PACKAGE_DIR, STAGE_DIR, `${BUILDER_OS[process.platform]}-${arch}`);
  const sizes = stagePostgres({
    repository: REPOSITORY,
    platform: process.platform,
    arch,
    out: join(stage, 'postgres'),
  });
  console.log(`PostgreSQL for ${arch}: ${megabytes(sizes.from)} pruned to ${megabytes(sizes.to)}.`);
  await stageSchemaEngine({
    repository: REPOSITORY,
    platform: process.platform,
    arch,
    out: join(stage, 'prisma'),
  });
  console.log(`Prisma's schema engine for ${arch}: ${megabytes(sizeOf(join(stage, 'prisma')))}.`);
}

// Each application packed, before it is signed: it carries its architecture's keychain module, or the
// build stops (native-bindings.mjs). electron-builder names the architecture by its enum.
const checkBindings = (context) =>
  assertBindingsOf({
    platform: context.electronPlatformName,
    arch: Arch[context.arch],
    appOutDir: context.appOutDir,
    productName: PRODUCT_NAME,
  });

const { config, said } = packageConfigOf(
  process.platform,
  archs,
  process.env,
  electronDist,
  checkBindings,
);
said.forEach((line) => console.log(line));

const written = await build({
  projectDir: PACKAGE_DIR,
  config,
  publish: 'never',
  targets: PLATFORMS[process.platform].createTarget(),
});
written.forEach((path) => console.log(`Written: ${path}`));
