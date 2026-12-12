import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { RunFilesSweepService } from '../../src/connection/run-files-sweep.service';
import type { RunnerConnectionService } from '../../src/connection/runner-connection.service';
import { localRunnerOver, ScriptHarnessAdapter } from '../sessions/local-runner-fixtures';

// RunFilesSweepService.sweep over real folders: a Runner whose stream the API holds removes the
// files of a run it does not hold; one the API does not hold — another Runner may run those
// sessions — removes nothing.

let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-run-files-sweep-'));
  // what a Runner killed with kill -9 left behind
  await mkdir(join(base, 'data', 'runs', 'run-left'), { recursive: true });
});

afterEach(() => rm(base, { recursive: true, force: true }));

// The sweep over a LocalRunner holding no job, its connection to the API as the test says.
const sweepWith = (connected: boolean) =>
  new RunFilesSweepService(
    { isConnected: () => connected } as unknown as RunnerConnectionService,
    localRunnerOver({
      adapter: new ScriptHarnessAdapter(''),
      reposRoot: join(base, 'repos'),
      dataDir: join(base, 'data'),
    }),
    new ErrorUtils(),
  );

describe('RunFilesSweepService.sweep: the files the jobs left behind', () => {
  test('Given a Runner whose stream the API holds, when the sweep ticks, then the files of a run it does not hold are removed', async () => {
    await sweepWith(true).sweep();

    expect(existsSync(join(base, 'data', 'runs', 'run-left'))).toBe(false);
  });

  test('Given a Runner the API does not hold (another Runner may run those sessions), when the sweep ticks, then nothing is removed', async () => {
    await sweepWith(false).sweep();

    expect(existsSync(join(base, 'data', 'runs', 'run-left'))).toBe(true);
  });
});
