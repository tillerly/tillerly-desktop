import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  CHECKED_SEED_FOLDERS,
  CONTRACT_FILE,
  PUBLISHED_SEED_FOLDERS,
  closureOf,
  contractsClosure,
  exportRefusalsOf,
  platformRefusalsOf,
} from '../../../../scripts/contracts.mjs';

// The contracts' closure and their export (D177): what the dashboard, the end-to-end tests and the
// control panel import holds contract files of the API only, a service reached through the
// contracts' alias refused (D178); the package exported holds the closure of the dashboard and the
// end-to-end tests alone, each contract at its module's path, the protocol imported by its package
// at the Runner's version, zod its peer; a file naming the platform's routes, path or prefix
// refused, and a folder that is not empty never written. Its fixture is under `fixtures/`.
const REPOSITORY = join(__dirname, '..', '..', '..', '..');
const EXPORT_SCRIPT = join(REPOSITORY, 'scripts', 'export-contracts.mjs');
const API_SOURCE = 'apps/api/src/';
const PROTOCOL_IMPORT = '@tillerly/runner/protocol/';
const PROTOCOL_PACKAGE_IMPORT = '@tillerly/protocol/';
const RUNNER_PACKAGE = join(REPOSITORY, 'apps', 'runner', 'package.json');
// The control panel's sources, and a file of them the closure is given to read (D178).
const PANEL_SOURCE = 'apps/admin/src';
const PANEL_FILE = `${PANEL_SOURCE}/features/platform/api.ts`;
// What only the control panel reaches: the contracts of /api/platform, never published.
const PLATFORM_CONTRACT = `${API_SOURCE}platform/platform.types.ts`;
// The platform's shapes kept in the modules that own them: each file named for the platform, and a
// public contract beside each.
const PLATFORM_BLOCKS = `${API_SOURCE}custom-prompts/prompt-blocks/platform-prompt-blocks.validators.ts`;
const PLATFORM_INVITATIONS = `${API_SOURCE}invitations/platform-invitations.types.ts`;
const PUBLIC_BLOCKS = `${API_SOURCE}custom-prompts/prompt-blocks/prompt-blocks.validators.ts`;
// A file whose name says nothing of the platform, but whose text names its path's constant.
const NAMES_THE_PLATFORM_PATH = `${API_SOURCE}common/local-access.ts`;
// A file that names the platform's route as a prefix under /api ('/platform'), as the published
// ROUTES_OF_THE_PERSON once did.
const NAMES_THE_PLATFORM_ROUTE =
  'apps/api/test/compatibility/fixtures/names-platform-route.constants.ts';
// A service of the platform, reached from the panel through the contracts' alias.
const PLATFORM_SERVICE_SEED = {
  from: PANEL_FILE,
  specifier: '@tillerly/contracts/platform/platform.service',
};

// What the export's package.json says of itself, and what the Runner's says of its version.
const exportedPackageSchema = z.object({
  name: z.literal('@tillerly/contracts'),
  dependencies: z.object({ '@tillerly/protocol': z.string() }),
  peerDependencies: z.object({ zod: z.string() }),
});
const runnerPackageSchema = z.object({ version: z.string() });

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );

// The export, run as `npm run contracts:export -- <target>` runs it; it throws when it refuses.
const exportInto = (target: string): void => {
  execFileSync('node', [EXPORT_SCRIPT, target], { cwd: REPOSITORY, stdio: 'ignore' });
};

// The export into a folder of the system's temporary one, made before the tests and removed after.
let folder: string;
let exported: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'tillerly-contracts-'));
  exported = join(folder, 'package');
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

// The contracts are what the dashboard and the control panel reach (D177), and the export writes the
// dashboard's alone.
describe('The contracts and their export (D177)', () => {
  test('Given what the dashboard, the end-to-end tests and the control panel import, when its closure is read, then it holds contract files of the API only, none of the server’s configuration, and nothing is refused', () => {
    const closure = contractsClosure(CHECKED_SEED_FOLDERS);

    expect(closure.refusals).toEqual([]);
    expect(closure.files.filter((file) => !file.startsWith(API_SOURCE))).toEqual([]);
    expect(closure.files.filter((file) => !CONTRACT_FILE.test(file))).toEqual([]);
    expect(closure.files.filter((file) => file.startsWith(`${API_SOURCE}config/`))).toEqual([]);
    expect(closure.files).toContain(`${API_SOURCE}answers.constants.ts`);
    expect(CHECKED_SEED_FOLDERS).toContain(PANEL_SOURCE);
    expect(closure.files).toContain(PLATFORM_CONTRACT);
  });

  test('Given a file of the control panel importing a service of the API through the contracts’ alias, when its closure is read, then the service is refused as no contract (D178)', () => {
    const closure = closureOf([PLATFORM_SERVICE_SEED]);

    expect(closure.refusals).toEqual([
      `${API_SOURCE}platform/platform.service.ts, reached from ${PANEL_FILE}, is not a contract file (D177)`,
    ]);
    expect(closure.files).toEqual([`${API_SOURCE}platform/platform.service.ts`]);
  });

  test('Given the closure, when it is exported, then the package holds each contract at its module’s path, imports the protocol by its package at the Runner’s version, never a copy of it, and has zod as its peer', () => {
    exportInto(exported);
    const written = filesUnder(exported).map((file) => file.slice(exported.length + 1));

    contractsClosure(PUBLISHED_SEED_FOLDERS).files.forEach((file) =>
      expect(existsSync(join(exported, file.slice(API_SOURCE.length)))).toBe(true),
    );
    const texts = written
      .filter((file) => file.endsWith('.ts'))
      .map((file) => readFileSync(join(exported, file), 'utf8'));
    const exportedPackage = exportedPackageSchema.parse(
      JSON.parse(readFileSync(join(exported, 'package.json'), 'utf8')),
    );

    expect(written.filter((file) => file.startsWith('protocol/'))).toEqual([]);
    expect(texts.filter((text) => text.includes(PROTOCOL_IMPORT))).toEqual([]);
    expect(texts.some((text) => text.includes(PROTOCOL_PACKAGE_IMPORT))).toBe(true);
    expect(exportedPackage.dependencies['@tillerly/protocol']).toBe(
      runnerPackageSchema.parse(JSON.parse(readFileSync(RUNNER_PACKAGE, 'utf8'))).version,
    );
  });

  test('Given what only the control panel reaches, when the contracts are exported, then the package holds the closure of the dashboard and the end-to-end tests alone, none of the panel’s', () => {
    const published = join(folder, 'published');
    exportInto(published);
    const written = filesUnder(published)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => `${API_SOURCE}${file.slice(published.length + 1)}`);
    const publishedFiles = contractsClosure(PUBLISHED_SEED_FOLDERS).files;
    const panelOnly = contractsClosure(CHECKED_SEED_FOLDERS).files.filter(
      (file) => !publishedFiles.includes(file),
    );

    expect(panelOnly).toContain(PLATFORM_CONTRACT);
    expect(new Set(written)).toEqual(new Set(publishedFiles));
    expect(written.filter((file) => panelOnly.includes(file))).toEqual([]);
  });

  test('Given the platform’s files, when they are read for the export, then each is refused by its name, by its text, or by both, and a public contract is not', () => {
    const refusals = platformRefusalsOf([
      PLATFORM_BLOCKS,
      PLATFORM_INVITATIONS,
      NAMES_THE_PLATFORM_PATH,
      NAMES_THE_PLATFORM_ROUTE,
      PUBLIC_BLOCKS,
    ]);

    expect(refusals.filter((refusal) => refusal.startsWith(PLATFORM_BLOCKS))).toHaveLength(2);
    expect(refusals.filter((refusal) => refusal.startsWith(PLATFORM_INVITATIONS))).toHaveLength(1);
    expect(refusals.filter((refusal) => refusal.startsWith(NAMES_THE_PLATFORM_PATH))).toHaveLength(
      1,
    );
    expect(refusals.filter((refusal) => refusal.startsWith(NAMES_THE_PLATFORM_ROUTE))).toHaveLength(
      1,
    );
    expect(refusals.filter((refusal) => refusal.startsWith(PUBLIC_BLOCKS))).toEqual([]);
  });

  test('Given this repository, when the export asks why it may not write, then nothing is refused: the platform’s files are checked, never published', () => {
    const checked = contractsClosure(CHECKED_SEED_FOLDERS);
    const published = contractsClosure(PUBLISHED_SEED_FOLDERS);

    expect(exportRefusalsOf(checked, published)).toEqual([]);
    expect(checked.files).toEqual(expect.arrayContaining([PLATFORM_BLOCKS, PLATFORM_INVITATIONS]));
    expect(published.files.filter((file) => file.includes('/platform'))).toEqual([]);
  });

  test('Given a file of the control panel reaching a service, when the export asks why it may not write, then it refuses though it would never write the panel’s files', () => {
    const published = contractsClosure(PUBLISHED_SEED_FOLDERS);

    expect(exportRefusalsOf(closureOf([PLATFORM_SERVICE_SEED]), published)).toEqual([
      `${API_SOURCE}platform/platform.service.ts, reached from ${PANEL_FILE}, is not a contract file (D177)`,
    ]);
  });

  test('Given a folder that is not empty, when the export is asked to write there, then it refuses and writes nothing', () => {
    const occupied = join(folder, 'occupied');
    mkdirSync(occupied);
    writeFileSync(join(occupied, 'notes.txt'), 'kept');

    expect(() => exportInto(occupied)).toThrow();
    expect(readdirSync(occupied)).toEqual(['notes.txt']);
  });
});
