// A background loop of the API (background-work): one tick at a time, and a tick that never throws
// out of itself. A tick still running when the next fires is skipped, never run twice in parallel;
// a failure is the job's to log (onTickFailed), in one line with the loop's name, and the next tick
// tries again. A job is a service of the module whose state it advances: its @Interval method — the
// one public method a test calls — only runs runTick(), at its interval, a named constant of its
// module. The guard lives here, once: a job writes its step and how it logs a failure, nothing else.
export abstract class PeriodicJob {
  private running = false;

  // One tick: the step, unless the previous tick still runs.
  protected async runTick(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.runStep();
    } catch (error) {
      this.onTickFailed(error);
    } finally {
      this.running = false;
    }
  }

  // What one tick does; idempotent, every write conditional on the state it read.
  protected abstract runStep(): Promise<void>;

  // How the loop logs a tick that failed: the caught value, as the catch clause has it.
  protected abstract onTickFailed(error: unknown): void;
}
