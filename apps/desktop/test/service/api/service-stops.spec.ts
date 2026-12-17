import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { type ApiServiceBench, benchOf, POSTGRES_HERE } from './api-service-fixtures';

// The API's service stopped by its system (SIGTERM) once ready: the API ends first, with its database
// still there for what it was writing, then PostgreSQL — though the end of the run it watches and the
// shutdown each ask both to stop.
const START_MS = 90_000;
const givenSchema = z.object({ pid: z.number() });

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe.runIf(POSTGRES_HERE)("The API's service stopped by its system", () => {
  let bench: ApiServiceBench;

  beforeAll(async () => {
    bench = await benchOf();
    await bench.bundle(['init']);
  });

  afterAll(() => bench.remove());

  test(
    'Given the API and PostgreSQL running and watched, when the service is stopped, then PostgreSQL is told to stop only once the API ended',
    async () => {
      // given
      const supervisor = bench.supervisor();
      expect(await supervisor.start()).toBe('ready');
      const watching = supervisor.watch();
      const given = await readFile(join(bench.paths.apiDir, 'given.json'), 'utf8');
      const api = givenSchema.parse(JSON.parse(given)).pid;
      const postmaster = join(bench.paths.cluster, 'postmaster.pid');
      const postgres = Number((await readFile(postmaster, 'utf8')).split('\n')[0]);

      // when: the API stopped, as one that closes slowly, so that who does not wait for it is seen
      process.kill(api, 'SIGSTOP');
      const stopped = supervisor.onApplicationShutdown();
      await vi.waitFor(() => expect(alive(api)).toBe(true));
      await new Promise((resolve) => setTimeout(resolve, 1_000));

      // then
      expect(alive(postgres)).toBe(true);
      expect(await readFile(postmaster, 'utf8')).toMatch(/ready\s*$/);
      process.kill(api, 'SIGCONT');
      await stopped;
      expect(await watching).toBe('stopped');
      expect(existsSync(postmaster)).toBe(false);
    },
    START_MS,
  );
});
