#!/usr/bin/env node
/**
 * Writes the API's contracts as the package @tillerly/contracts, into the folder it is given (D173,
 * D177): the published closure of what the dashboard and the end-to-end tests import, as
 * TypeScript, its imports of the protocol written as imports of @tillerly/protocol.
 *
 *   npm run contracts:export -- <folder>
 *
 * What it writes is the published closure of scripts/contracts.mjs — what the dashboard and the
 * end-to-end tests import, and whatever that imports, never what only the control panel reaches —,
 * each file at its module's path (actors/actors.types.ts), as TypeScript: the dashboard imports
 * @tillerly/contracts/<path> as it does in this repository. Their imports of the Runner's protocol
 * (@tillerly/runner/protocol/<path>) are written as imports of its package, @tillerly/protocol/<path>,
 * a dependency at the Runner's version; zod is a peer (the protocol is never copied into the
 * contracts). The package installs once @tillerly/protocol is published; until then it is
 * typechecked against a copy of the protocol mapped by a tsconfig of the proof's own
 * (documents/build-and-tooling.md, "The export"). Its tsconfig.json holds the dashboard's options,
 * for when its dependencies are installed.
 *
 * It refuses to write while `npm run boundaries` would refuse the contracts — the control panel's
 * included, which it never writes —, while what it would write holds a contract of the platform (a
 * file named platform*, or a text naming /api/platform or PLATFORM_PATH), and into a folder that is
 * not empty: it never removes what it did not write. `npm run verify` runs the boundary, never the
 * export; the release's job comes with the publication.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  CHECKED_SEED_FOLDERS,
  CONTRACTS_SOURCE,
  PUBLISHED_SEED_FOLDERS,
  ROOT,
  contractsClosure,
  exportRefusalsOf,
} from './contracts.mjs';
import { PROTOCOL_PACKAGE, packagedProtocolImports } from './protocol-imports.mjs';

const PACKAGE_NAME = '@tillerly/contracts';
const API_PACKAGE = 'apps/api/package.json';
// The Runner's package, whose version the protocol is published at.
const RUNNER_PACKAGE = 'apps/runner/package.json';
// What a consumer reads of the package: every contract by its path, as TypeScript.
const EXPORTS = { './*': './*.ts' };
const LICENSE = 'Apache-2.0';
// The package's typecheck once its dependencies are installed: the dashboard's own options (apps/web).
const TSCONFIG = {
  compilerOptions: {
    target: 'ES2022',
    lib: ['ES2025'],
    module: 'ESNext',
    moduleResolution: 'bundler',
    strict: true,
    noEmit: true,
    isolatedModules: true,
    skipLibCheck: true,
    types: [],
  },
  include: ['**/*.ts'],
  exclude: ['node_modules'],
};

const folderArgument = process.argv[2];
if (folderArgument === undefined) {
  console.error('Usage: npm run contracts:export -- <folder>');
  process.exit(1);
}
const folder = resolve(process.cwd(), folderArgument);
if (existsSync(folder) && readdirSync(folder).length > 0) {
  console.error(`${folder} is not empty: the export writes into an empty folder only.`);
  process.exit(1);
}

const closure = contractsClosure(PUBLISHED_SEED_FOLDERS);
const refusals = exportRefusalsOf(contractsClosure(CHECKED_SEED_FOLDERS), closure);
if (refusals.length > 0) {
  refusals.forEach((refusal) => console.error(refusal));
  console.error('Nothing written: the contracts are not contracts only, or hold the platform’s.');
  process.exit(1);
}

const write = (packagePath, text) => {
  const path = join(folder, packagePath);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

closure.files.forEach((file) =>
  write(
    file.slice(CONTRACTS_SOURCE.length),
    packagedProtocolImports(readFileSync(join(ROOT, file), 'utf8')),
  ),
);

const api = JSON.parse(readFileSync(join(ROOT, API_PACKAGE), 'utf8'));
const runner = JSON.parse(readFileSync(join(ROOT, RUNNER_PACKAGE), 'utf8'));
const zodVersion = api.dependencies.zod;
write(
  'package.json',
  `${JSON.stringify(
    {
      name: PACKAGE_NAME,
      version: api.version,
      description:
        "The contracts of Tillerly's API: the schemas, types and constants of what the dashboard sends and reads. Exported read-only from the API at each release of the server; never changed here (D173).",
      license: LICENSE,
      type: 'module',
      exports: EXPORTS,
      dependencies: { [PROTOCOL_PACKAGE]: runner.version },
      peerDependencies: { zod: `^${zodVersion}` },
    },
    null,
    2,
  )}\n`,
);
write('tsconfig.json', `${JSON.stringify(TSCONFIG, null, 2)}\n`);
console.log(
  `${PACKAGE_NAME} ${api.version} written to ${folder}: ${closure.files.length} contracts, importing ${closure.protocol.length} paths of ${PROTOCOL_PACKAGE} ${runner.version}.`,
);
