import { describe, expect, test } from 'vitest';
import { PeriodicJob } from '../../src/common/periodic-job';

// A background loop of the API (PeriodicJob): a tick still running skips the next, never runs its
// step twice at once; one that ended lets the next run; a step that fails is logged by its job,
// never thrown out of the tick, and the next tick tries again.

// A job whose step waits until the test lets it end, or fails when told to: what each tick ran and
// what each failure logged are kept.
class HeldJob extends PeriodicJob {
  steps = 0;
  readonly failures: unknown[] = [];
  failWith: Error | null = null;
  private release: () => void = () => undefined;

  tick(): Promise<void> {
    return this.runTick();
  }

  finish(): void {
    this.release();
  }

  protected runStep(): Promise<void> {
    this.steps += 1;
    const failure = this.failWith;
    return failure
      ? Promise.reject(failure)
      : new Promise((resolve) => {
          this.release = resolve;
        });
  }

  protected onTickFailed(error: unknown): void {
    this.failures.push(error);
  }
}

describe('PeriodicJob: a background loop of the API', () => {
  test('Given a tick still running, when the next one fires, then it is skipped: the step never runs twice at once', async () => {
    const job = new HeldJob();

    const first = job.tick();
    const overlapping = await Promise.allSettled([job.tick(), job.tick(), job.tick()]);

    expect(overlapping.map((outcome) => outcome.status)).toEqual([
      'fulfilled',
      'fulfilled',
      'fulfilled',
    ]);
    expect(job.steps).toBe(1);
    job.finish();
    await first;
  });

  test('Given a tick that ended, when the next one fires, then it runs', async () => {
    const job = new HeldJob();
    const first = job.tick();
    job.finish();
    await first;

    const second = job.tick();
    job.finish();
    await second;

    expect(job.steps).toBe(2);
  });

  test('Given a step that fails, when it ticks, then the tick does not throw, the job logs it, and the next tick runs again', async () => {
    const job = new HeldJob();
    const cause = new Error('tracker not reachable');
    job.failWith = cause;

    await expect(job.tick()).resolves.toBeUndefined();
    expect(job.failures).toEqual([cause]);

    job.failWith = null;
    const next = job.tick();
    job.finish();
    await next;
    expect(job.steps).toBe(2);
  });
});
