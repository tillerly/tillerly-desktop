import { describe, expect, test } from 'vitest';
import {
  CHECKED_SEED_FOLDERS,
  CONTRACT_FILE,
  PUBLISHED_SEED_FOLDERS,
  closureOf,
  contractRefusalsOf,
  contractsClosure,
  platformRefusalsOf,
} from '../../../../scripts/contracts.mjs';

// The contracts' closure (D177): what the dashboard, the end-to-end tests and the control panel
// import holds contract files of the API only, a service reached through the contracts' alias
// refused (D178); the published closure — the dashboard's and the end-to-end tests', which every
// person's Tillerly Desktop carries — holds none of the control panel's, and a file naming the
// platform's routes, path or prefix is refused in it. Its fixture is under `fixtures/`.
const API_SOURCE = 'apps/api/src/';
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

// The contracts are what the dashboard and the control panel reach (D177); the published closure is the
// dashboard's alone.
describe('The contracts and their closures (D177)', () => {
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

  test('Given what only the control panel reaches, when the published closure is read, then it holds the dashboard’s and the end-to-end tests’ contracts alone, none of the panel’s', () => {
    const publishedFiles = contractsClosure(PUBLISHED_SEED_FOLDERS).files;
    const panelOnly = contractsClosure(CHECKED_SEED_FOLDERS).files.filter(
      (file) => !publishedFiles.includes(file),
    );

    expect(panelOnly).toContain(PLATFORM_CONTRACT);
    expect(publishedFiles).not.toContain(PLATFORM_CONTRACT);
    expect(publishedFiles).toContain(`${API_SOURCE}answers.constants.ts`);
  });

  test('Given the platform’s files, when they are read for the published closure, then each is refused by its name, by its text, or by both, and a public contract is not', () => {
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

  test('Given this repository, when the contracts’ refusals are read, then nothing is refused: the platform’s files are checked, never published', () => {
    const checked = contractsClosure(CHECKED_SEED_FOLDERS);
    const published = contractsClosure(PUBLISHED_SEED_FOLDERS);

    expect(contractRefusalsOf(checked, published)).toEqual([]);
    expect(checked.files).toEqual(expect.arrayContaining([PLATFORM_BLOCKS, PLATFORM_INVITATIONS]));
    expect(published.files.filter((file) => file.includes('/platform'))).toEqual([]);
  });

  test('Given a file of the control panel reaching a service, when the contracts’ refusals are read, then it is refused though no person’s application carries the panel’s files', () => {
    const published = contractsClosure(PUBLISHED_SEED_FOLDERS);

    expect(contractRefusalsOf(closureOf([PLATFORM_SERVICE_SEED]), published)).toEqual([
      `${API_SOURCE}platform/platform.service.ts, reached from ${PANEL_FILE}, is not a contract file (D177)`,
    ]);
  });
});
