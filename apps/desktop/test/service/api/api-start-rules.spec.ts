import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../../src/common/utils/error.utils';
import { EnvironmentUtils } from '../../../src/common/utils/environment.utils';
import { ProcessUtils } from '../../../src/common/utils/process.utils';
import { PauseUtils } from '../../../src/common/utils/pause.utils';
import {
  API_START_MOVES,
  KEYCHAIN_MISSING_MS,
  START_SAID,
} from '../../../src/service/api/api-service.constants';
import { ApiStartFailed } from '../../../src/service/api/api-service.errors';
import type {
  ApiStartFacts,
  SocketFolderFacts,
} from '../../../src/service/api/api-service.interface';
import type { ApiStartState } from '../../../src/service/api/api-service.types';
import { ApiEnvironmentUtils } from '../../../src/service/api/utils/api-environment.utils';
import { ApiPathsUtils } from '../../../src/service/api/utils/api-paths.utils';
import { ApiStartRulesUtils } from '../../../src/service/api/utils/api-start-rules.utils';
import { BackupsUtils } from '../../../src/service/api/utils/backups.utils';
import { MigrationsUtils } from '../../../src/service/api/utils/migrations.utils';
import { SocketFolderUtils } from '../../../src/service/api/utils/socket-folder.utils';
import { hostOf } from '../service-host';

// The API's service's decisions, each a table, and what it builds
// for its children: read without a PostgreSQL.

const rules = new ApiStartRulesUtils(new ErrorUtils());
const NO_FACTS: ApiStartFacts = {
  clusterExists: true,
  failure: null,
  applied: { migrations: ['a'] },
};
const factsWith = (changes: Partial<ApiStartFacts>): ApiStartFacts => ({
  clusterExists: changes.clusterExists ?? NO_FACTS.clusterExists,
  failure: changes.failure === undefined ? NO_FACTS.failure : changes.failure,
  applied: changes.applied === undefined ? NO_FACTS.applied : changes.applied,
});
const paths = new ApiPathsUtils().pathsOf(
  '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
  '/Users/bea/Library/Application Support/Tillerly',
  '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle',
);

describe("The start's state machine", () => {
  test('Given every state, when its moves are read, then a start always ends: every state but the ends may fail, and the ends go nowhere', () => {
    const states = Object.keys(API_START_MOVES) as ApiStartState[];
    for (const state of states.filter((name) => name !== 'ready' && name !== 'failed')) {
      expect(API_START_MOVES[state]).toContain('failed');
    }
    expect(API_START_MOVES.ready).toEqual([]);
    expect(API_START_MOVES.failed).toEqual([]);
  });

  test('Given a move the machine does not have, when it is asserted, then it is refused', () => {
    expect(() => rules.assertMove('checking', 'migrating')).toThrow(
      "The API's start cannot go from checking to migrating",
    );
    expect(() => rules.assertMove('checking', 'backing_up')).not.toThrow();
  });

  test.each<[string, Partial<ApiStartFacts>, ApiStartState]>([
    ['no cluster: made', { clusterExists: false }, 'initializing'],
    [
      'a first migration failed on a cluster never migrated: made again',
      { failure: { kind: 'migration', firstLine: 'x', backup: null }, applied: null },
      'initializing',
    ],
    [
      'a refused newer database (migrated before): checked again, never made again',
      { failure: { kind: 'migration', firstLine: 'x', backup: null } },
      'checking',
    ],
    ['a cluster: checked', {}, 'checking'],
  ])('Given %s, when preparing ends, then the start goes on as it must', (_case, changes, next) => {
    expect(rules.afterPreparing(factsWith(changes))).toBe(next);
  });

  test.each<[string, Partial<ApiStartFacts>, string[], ApiStartState]>([
    [
      'a migration that failed after a copy: the copy put back',
      { failure: { kind: 'migration', firstLine: 'x', backup: '/b/1' } },
      ['a', 'b'],
      'restoring',
    ],
    ['a migration pending on a migrated cluster: copied first', {}, ['a', 'b'], 'backing_up'],
    [
      'a migration pending on a cluster just made: no copy',
      { applied: null },
      ['a'],
      'postgres_starting',
    ],
    ['nothing pending: PostgreSQL started', {}, ['a'], 'postgres_starting'],
    [
      'a failed start of PostgreSQL before: no copy put back',
      { failure: { kind: 'postgres', firstLine: 'x', backup: null } },
      ['a'],
      'postgres_starting',
    ],
  ])(
    'Given %s, when checking ends, then the start goes on as it must',
    (_case, changes, bundled, next) => {
      const facts = factsWith(changes);
      const check = rules.checkOf(bundled, facts.applied?.migrations ?? []);
      expect(rules.afterChecking({ facts, check })).toBe(next);
    },
  );

  test('Given the migrations applied and bundled, when they are checked, then those pending and those unknown — a newer database — are told apart, and a newer one refused', () => {
    const check = rules.checkOf(['a', 'b', 'c'], ['a', 'z']);

    expect(check).toEqual({ bundled: ['a', 'b', 'c'], pending: ['b', 'c'], unknown: ['z'] });
    expect(rules.refusalOfCheck(check)?.message).toBe(START_SAID.newerDatabase);
    expect(rules.refusalOfCheck(rules.checkOf(['a'], ['a']))).toBeNull();
    expect(rules.afterPostgres(rules.checkOf(['a'], ['a']))).toBe('api_starting');
    expect(rules.afterPostgres(rules.checkOf(['a', 'b'], ['a']))).toBe('migrating');
  });

  test('Given a failure, when it is written, then what failed says its kind and line, else the state names the kind and the first line of the error is kept', () => {
    expect(rules.failureOf('checking', new ApiStartFailed('api', 'Port 1 is used'), '/b')).toEqual({
      kind: 'api',
      firstLine: 'Port 1 is used',
      backup: '/b',
    });
    expect(
      rules.failureOf('postgres_starting', new Error('first\nFATAL: lock file exists'), null),
    ).toEqual({ kind: 'postgres', firstLine: 'FATAL: lock file exists', backup: null });
  });

  test("Given a stack that quotes a minified bundle's code, when the first line is read, then it is the line that starts as an error, never the code, and never longer than a line", () => {
    const stack = [
      '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle/api/dist/app/main.js:1',
      `"use strict";var a=Object.create;${'var error=1;'.repeat(100)}`,
      '',
      "Error: Cannot find module 'x'",
      '    at Module._resolveFilename (node:internal/modules/cjs/loader:1571:15)',
    ].join('\n');

    expect(rules.firstLineOf(stack)).toBe("Error: Cannot find module 'x'");
    expect(rules.firstLineOf(`${'x'.repeat(400)} failed`)).toHaveLength(300);
  });

  test('Given the API’s logger’s coloured line, when the first line is read, then the terminal’s controls are taken out: the window shows the line as text', () => {
    const coloured =
      '\u001b[31m[Nest] 268  - \u001b[39m12/11/2026, 3:51:39 PM \u001b[31m  ERROR\u001b[39m \u001b[38;5;3m[ExceptionHandler] \u001b[39mError: Couldn’t access platform storage';

    const line = rules.firstLineOf(coloured);

    expect(line).not.toContain('\u001b');
    expect(line).toBe(
      '[Nest] 268  - 12/11/2026, 3:51:39 PM   ERROR [ExceptionHandler] Error: Couldn’t access platform storage',
    );
  });
});

describe('The wait for the keychain (D211)', () => {
  const locked = { kind: 'locked', said: 'unlock prompt was dismissed' } as const;
  const missing = { kind: 'missing', said: 'The name is not activatable' } as const;

  test('Given a keychain locked for an hour, when it goes missing, then the wait starts again, and is over only once it was missing as long as a desktop may take to bring one', () => {
    const anHour = 3_600_000;
    const whileLocked = rules.keychainWaitOf({ refusal: locked, since: 0 }, locked, anHour);
    expect(whileLocked).toEqual({ refusal: locked, since: 0 });
    expect(rules.keychainWaitIsOver(whileLocked, anHour)).toBe(false);

    const gone = rules.keychainWaitOf(whileLocked, missing, anHour);
    expect(gone).toEqual({ refusal: missing, since: anHour });
    expect(rules.keychainWaitIsOver(gone, anHour + KEYCHAIN_MISSING_MS - 1)).toBe(false);

    const later = rules.keychainWaitOf(gone, missing, anHour + KEYCHAIN_MISSING_MS);
    expect(rules.keychainWaitIsOver(later, anHour + KEYCHAIN_MISSING_MS)).toBe(true);
  });

  test('Given a first read, when it can be read, then the wait is over; when it is refused, then it starts now', () => {
    expect(rules.keychainWaitIsOver(rules.keychainWaitOf(null, null, 5), 5)).toBe(true);
    expect(rules.keychainWaitOf(null, missing, 5)).toEqual({ refusal: missing, since: 5 });
  });
});

describe("The start's helpers", () => {
  test('Given the installed application, when its paths are laid out, then the programs are its Resources’ — PostgreSQL and the schema engine outside the archive, Prisma’s folder unpacked — and the files its folder’s', () => {
    expect(paths).toMatchObject({
      apiDir: '/Users/bea/Library/Application Support/Tillerly/api',
      cluster: '/Users/bea/Library/Application Support/Tillerly/api/postgres',
      endpointFile: '/Users/bea/Library/Application Support/Tillerly/api/endpoint.json',
      failureFile: '/Users/bea/Library/Application Support/Tillerly/api/start-failure.json',
      backupsDir: '/Users/bea/Library/Application Support/Tillerly/backups',
      postgresBin: '/Applications/Tillerly.app/Contents/Resources/postgres/bin',
      schemaEngine: '/Applications/Tillerly.app/Contents/Resources/prisma/schema-engine',
      apiMain: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle/api/dist/app/main.js',
      prismaDir:
        '/Applications/Tillerly.app/Contents/Resources/app.asar.unpacked/bundle/api/prisma',
    });
  });

  test('Given a terminal holding secrets and the end-to-end tests’ keychain, when the API and the migration are given their environment, then they get the interface’s variables and the system’s, never the secrets nor the test keychain', () => {
    const environments = new ApiEnvironmentUtils(new EnvironmentUtils());
    const host = hostOf({
      environment: {
        PATH: '/usr/bin',
        HOME: '/Users/bea',
        GITHUB_TOKEN: 'ghp_secret',
        DATABASE_URL: 'postgresql://x:secret@h/d',
        TILLERLY_TOKEN_KEY: 'secret',
        TILLERLY_TEST_KEYCHAIN: '/tmp/acme-keychain.json',
      },
    });

    expect(environments.apiOf(host, paths, 4242, '/s/tillerly')).toEqual({
      PATH: '/usr/bin',
      HOME: '/Users/bea',
      ELECTRON_RUN_AS_NODE: '1',
      TILLERLY_ENV: 'production',
      TILLERLY_SECRETS: 'keychain',
      TILLERLY_PORT: '4242',
      TILLERLY_DATA_DIR: paths.apiDir,
      TILLERLY_DATABASE_SOCKET: '/s/tillerly',
    });
    expect(environments.migrationOf(host, paths, '/s/tillerly')).toEqual({
      PATH: '/usr/bin',
      HOME: '/Users/bea',
      ELECTRON_RUN_AS_NODE: '1',
      PRISMA_SCHEMA_ENGINE_BINARY: paths.schemaEngine,
      TILLERLY_DATABASE_SOCKET: '/s/tillerly',
      CHECKPOINT_DISABLE: '1',
      PRISMA_HIDE_UPDATE_MESSAGE: '1',
    });
    expect(environments.postgres()).toEqual({});
  });

  test("Given the socket's folder, when it is checked, then one of another user, readable by others, a link, or too long a path for a socket is refused", () => {
    const sockets = new SocketFolderUtils(new ProcessUtils(new PauseUtils()));
    const good: SocketFolderFacts = {
      folder: '/run/user/1000/tillerly',
      directory: true,
      owner: 1000,
      uid: 1000,
      mode: 0o700,
      socketPath: '/run/user/1000/tillerly/.s.PGSQL.5432',
    };
    const variant = (changes: Partial<SocketFolderFacts>): SocketFolderFacts => ({
      folder: good.folder,
      directory: changes.directory ?? good.directory,
      owner: changes.owner ?? good.owner,
      uid: good.uid,
      mode: changes.mode ?? good.mode,
      socketPath: changes.socketPath ?? good.socketPath,
    });

    expect(sockets.refusalOf(good)).toBeNull();
    expect(sockets.refusalOf(variant({ owner: 0 }))).toBeInstanceOf(ApiStartFailed);
    expect(sockets.refusalOf(variant({ mode: 0o755 }))).toBeInstanceOf(ApiStartFailed);
    expect(sockets.refusalOf(variant({ directory: false }))).toBeInstanceOf(ApiStartFailed);
    expect(sockets.refusalOf(variant({ socketPath: `/${'x'.repeat(103)}` }))?.message).toContain(
      'longer than a Unix socket',
    );
    expect(sockets.refusalOf(variant({ socketPath: `/${'x'.repeat(102)}` }))).toBeNull();
  });

  test('Given copies taken one after the other, when a new one is taken, then they are named by when to the millisecond — two in one second apart, in the order taken —, and all but the last three are removed', () => {
    const backups = new BackupsUtils();

    expect(backups.nameOf(new Date(2026, 11, 5, 10, 12, 3, 42))).toBe('2026-12-05-101203-042');
    const first = backups.nameOf(new Date(2026, 11, 5, 10, 12, 3, 998));
    const second = backups.nameOf(new Date(2026, 11, 5, 10, 12, 3, 999));
    expect(first).not.toBe(second);
    expect([second, first].sort()).toEqual([first, second]);
    expect(
      backups.beyondKept(['2026-12-04-1', '2026-12-01-1', '2026-12-03-1', '2026-12-02-1']),
    ).toEqual(['2026-12-01-1']);
    expect(backups.beyondKept(['2026-12-01-1', '2026-12-02-1'])).toEqual([]);
  });

  test("Given what Prisma said of a migration that failed, when its first line is written, then it names the migration and the database's error", () => {
    const migrations = new MigrationsUtils(new ProcessUtils(new PauseUtils()), rules);
    const said = [
      'Error: P3018',
      '',
      'A migration failed to apply. New migrations cannot be applied before the error is recovered from.',
      '',
      'Migration name: 20261205101203_runs_more',
      '',
      'Database error code: 42P01',
      '',
      'Database error:',
      'ERROR: relation "runs" does not exist',
    ].join('\n');

    expect(migrations.firstLineOf(said)).toBe(
      'Migration 20261205101203_runs_more failed: ERROR: relation "runs" does not exist',
    );
    expect(migrations.firstLineOf('Error: P1001 cannot reach the database')).toBe(
      'Error: P1001 cannot reach the database',
    );
    expect(migrations.firstLineOf('')).toBe(START_SAID.migrationFailed);
  });
});
