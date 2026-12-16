import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonFileService } from '../../src/common/json-file.service';
import type { RunnerConfig } from '../../src/config/config.interface';
import { RunnerJournalService } from '../../src/control-plane/outbox/runner-journal.service';
import type { RunnerJournal } from '../../src/control-plane/control-plane.interface';

// RunnerJournalService, what a Runner process keeps across its restarts in a real file: only a run
// with its result restored, with its reports; no journal, or one not of its shape, restoring
// nothing; a closed journal writing nothing more; reports written once within the interval, the
// last of them; a Permission request of a finished run restored as it was, to be posted (D154).

const TOKEN = 'a'.repeat(43);

let base: string;
let config: RunnerConfig;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-runner-journal-'));
  config = { journalPath: join(base, 'runner', 'journal.json') } as RunnerConfig;
});

afterEach(async () => {
  vi.useRealTimers();
  await rm(base, { recursive: true, force: true });
});

const journalOver = () => new RunnerJournalService(new JsonFileService(), new ErrorUtils(), config);

const finished: RunnerJournal = {
  held: [
    { runId: 'run-done', runToken: TOKEN },
    { runId: 'run-cut', runToken: TOKEN },
  ],
  items: [
    { runId: 'run-cut', message: { kind: 'log', line: { seq: 1, kind: 'stderr', message: 'a' } } },
    { runId: 'run-done', message: { kind: 'log', line: { seq: 2, kind: 'stderr', message: 'b' } } },
    {
      runId: 'run-done',
      message: {
        kind: 'result',
        body: { ended: 'not_started', reason: 'No binary', refusedFolders: [] },
      },
    },
  ],
};

describe('RunnerJournalService: what a Runner process keeps across its restarts', () => {
  test('Given a journal with a run that has its result and one that does not, when it is restored, then only the finished run comes back, with its reports', async () => {
    // given
    await journalOver().close(finished);

    // when
    const restored = journalOver().restore();

    // then
    expect(restored).toEqual({
      held: [{ runId: 'run-done', runToken: TOKEN }],
      items: finished.items.slice(1),
    });
    expect((await stat(config.journalPath)).mode & 0o777).toBe(0o600);
  });

  test('Given no journal, or one that is not JSON of its shape, when it is restored, then nothing comes back', async () => {
    expect(journalOver().restore()).toEqual({ held: [], items: [] });
    mkdirSync(dirname(config.journalPath), { recursive: true });
    await writeFile(config.journalPath, '{"held": "nope"}');
    expect(journalOver().restore()).toEqual({ held: [], items: [] });
  });

  test('Given a closed journal, when the sessions its stop killed report afterwards, then nothing more is written', async () => {
    // given
    const journal = journalOver();
    await journal.close({ held: [], items: [] });

    // when
    journal.save(finished);
    await new Promise((resolve) => setTimeout(resolve, 700));

    // then
    expect(journalOver().restore()).toEqual({ held: [], items: [] });
  });

  test('Given reports coming in, when they are saved, then the journal is written once within the interval, with the last of them', async () => {
    // given
    vi.useFakeTimers();
    const journal = journalOver();
    const write = vi.spyOn(JsonFileService.prototype, 'write');

    // when
    journal.save({ held: [], items: [] });
    journal.save(finished);
    await vi.advanceTimersByTimeAsync(600);
    await write.mock.results[0]?.value;

    // then
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(config.journalPath, finished);
  });
});

describe('RunnerJournalService: a Permission request waiting for the API (D154)', () => {
  test('Given a Permission request of a finished run not taken yet, when the journal is restored, then it comes back as it was, to be posted', async () => {
    const asked: RunnerJournal = {
      held: [{ runId: 'run-done', runToken: TOKEN }],
      items: [
        {
          runId: 'run-done',
          message: {
            kind: 'permission',
            asked: {
              id: '0f8e8a52-4b6e-4d0e-9a51-8a2f9d1c7b31',
              kind: 'command',
              target: 'gcloud auth print-access-token',
              detail: null,
            },
          },
        },
        {
          runId: 'run-done',
          message: {
            kind: 'result',
            body: { ended: 'not_started', reason: 'Stopped', refusedFolders: [] },
          },
        },
      ],
    };
    await journalOver().close(asked);

    expect(journalOver().restore()).toEqual(asked);
  });
});
