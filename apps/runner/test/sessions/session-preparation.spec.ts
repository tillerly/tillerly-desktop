import { existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FolderNotPrivate, FolderNotUnderRoot } from '../../src/common/common.errors';
import { Checkout } from '../../src/projects/checkout.port';
import type { CheckoutRequest } from '../../src/protocol/projects/projects.types';
import type { WorkingArea } from '../../src/projects/projects.interface';
import type { RunJob } from '../../src/protocol/runs/runs.interface';
import { RUN_TMP_PREFIX } from '../../src/sessions/sessions.constants';
import type { PreparedSession } from '../../src/sessions/sessions.interface';
import { RunningSessionsService } from '../../src/ticket-tools/running-sessions.service';
import { OutsideImportsApproved } from '../../src/harnesses/claude/claude.errors';
import {
  activeJobOf,
  cloneAt,
  CHECKOUT_REMOTE,
  jobOutputOf,
  resolverJobOf,
  ScriptHarnessAdapter,
  sessionPartsOver,
  sessionPreparationOf,
} from './local-runner-fixtures';

// A session's preparation on this machine (D193): what its harness starts with, or why it does not —
// a harness it does not know, a run's folder out of its root or open to others, a project not in the
// repositories folder, each before anything starts —, and what it opened released whatever happens:
// its session for the tools, its working area and its files.

let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-session-preparation-'));
  cloneAt(join(base, 'repos', 'checkout'), CHECKOUT_REMOTE);
});

afterEach(() => rm(base, { recursive: true, force: true }));

// The working area a checkout resolved, kept with what the preparation released of it.
class KeptCheckout extends Checkout {
  readonly released: WorkingArea[] = [];

  constructor(private readonly inner: Checkout) {
    super();
  }

  resolve(request: CheckoutRequest, signal: AbortSignal): Promise<WorkingArea> {
    return this.inner.resolve(request, signal);
  }

  release(area: WorkingArea): void {
    this.released.push(area);
    this.inner.release(area);
  }
}

// The preparation of the sessions' tests over the checkout of their repositories folder, the sessions
// its tools would answer kept, and a start that keeps what it was handed.
const preparing = (adapter: ScriptHarnessAdapter) => {
  const sessions = new RunningSessionsService();
  const parts = sessionPartsOver({
    adapter,
    reposRoot: join(base, 'repos'),
    dataDir: join(base, 'data'),
    sessions,
  });
  const checkout = new KeptCheckout(parts.checkout);
  parts.checkout = checkout;
  const started: PreparedSession[] = [];
  const told: string[] = [];
  const within = (job: RunJob) =>
    sessionPreparationOf(parts).within(
      {
        job,
        active: activeJobOf(),
        output: jobOutputOf(job.logSeq),
        tell: (message) => told.push(message),
        redact: (text) => text,
      },
      // As a harness's spec does: its settings written in its private folder.
      async (prepared) => {
        started.push(prepared);
        await mkdir(prepared.filesDir, { recursive: true });
        await writeFile(join(prepared.filesDir, 'mcp.json'), '{"token":"secret"}');
        return null;
      },
    );
  return { within, started, told, checkout, sessions };
};

const runsDir = (): string => join(base, 'data', 'runs');

describe('SessionPreparationService.within: what a harness starts with (D193)', () => {
  test('Given a job of a project in the repositories folder, when it is prepared, then its harness starts in its slot with its private folders, and once it is over its area, its session for the tools and its files are released', async () => {
    const { within, started, checkout, sessions } = preparing(
      new ScriptHarnessAdapter("console.log('result')"),
    );
    const outcome = await within(resolverJobOf());

    expect(outcome.failure).toBeNull();
    expect(outcome.sandbox.mode).toBe('none');
    expect(started).toHaveLength(1);
    expect(started[0]?.area.repoPath).toBe(join(base, 'repos', 'checkout'));
    expect(started[0]?.filesDir).toBe(join(runsDir(), 'run-1'));
    expect(started[0]?.tmpDir).toBe(join(`${join(base, 'data')}-tmp`, `${RUN_TMP_PREFIX}run-1`));
    expect(started[0]?.sandbox).toBeNull();
    expect(checkout.released).toHaveLength(1);
    expect(sessions.of('run-token')).toBeNull();
    expect(existsSync(join(runsDir(), 'run-1'))).toBe(false);
  });

  test('Given a job its confinement refuses, when it is prepared, then its harness never starts, and its area, its session for the tools and its files are released all the same', async () => {
    const adapter = new ScriptHarnessAdapter("console.log('result')");
    adapter.startRefusal = new OutsideImportsApproved(
      join(base, 'repos', 'checkout'),
      '/home/acme/.claude.json',
    );
    const { within, started, checkout, sessions } = preparing(adapter);

    await expect(within(resolverJobOf())).rejects.toThrow(OutsideImportsApproved);

    expect(started).toStrictEqual([]);
    expect(checkout.released).toHaveLength(1);
    expect(sessions.of('run-token')).toBeNull();
    expect(existsSync(join(`${join(base, 'data')}-tmp`, `${RUN_TMP_PREFIX}run-1`))).toBe(false);
  });

  test('Given a job of a harness the Runner does not know, when it is prepared, then it is refused by the harness’s name and nothing starts', async () => {
    const { within, started } = preparing(new ScriptHarnessAdapter(''));

    await expect(within(resolverJobOf({ harnessKey: 'codex' }))).rejects.toThrow('codex');
    expect(started).toStrictEqual([]);
  });

  test('Given a job whose run id the protocol did not hold, when it climbs out of the runs, then it is refused before anything starts, and the folder above the runs is left whole (D176)', async () => {
    const { within, started } = preparing(new ScriptHarnessAdapter(''));
    await mkdir(runsDir(), { recursive: true });

    await expect(within(resolverJobOf({ runId: '..' }))).rejects.toThrow(FolderNotUnderRoot);
    expect(started).toStrictEqual([]);
    expect(existsSync(runsDir())).toBe(true);
  });

  test("Given a job whose project cannot be checked out on this machine, when it is prepared, then it is refused by the project's name and nothing starts", async () => {
    const { within, started } = preparing(new ScriptHarnessAdapter("console.log('result')"));

    await expect(
      within(resolverJobOf({ remoteUrl: 'git@bitbucket.org:acme/x.git' })),
    ).rejects.toThrow(
      'checkout cannot be checked out on this machine: it is not in the repositories folder',
    );
    expect(started).toStrictEqual([]);
  });

  test("Given a run's TMPDIR made first, open to others, when its job is prepared, then it is refused before anything starts", async () => {
    const { within, started } = preparing(new ScriptHarnessAdapter("console.log('result')"));
    const tmp = join(`${join(base, 'data')}-tmp`, `${RUN_TMP_PREFIX}run-1`);
    await mkdir(tmp, { recursive: true });
    await chmod(tmp, 0o777);

    await expect(within(resolverJobOf())).rejects.toThrow(FolderNotPrivate);
    expect(started).toStrictEqual([]);
  });
});
