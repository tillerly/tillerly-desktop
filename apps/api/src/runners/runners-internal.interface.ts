import type { RunnerCapability } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { PairedRunnerRef, RunnerStreamEvent } from './runners.interface';
import type { RunnerStreamPhase } from './runners.types';

// The stream of a person's Runner, from GET /api/runner/events until it closes (D194): it carries a
// timer of Node's, so it stays out of runners.interface.ts, which the contracts export (D177).
export interface RunnerStream {
  runner: PairedRunnerRef;
  push: (event: RunnerStreamEvent) => void;
  // Closes it from this side: its Runner was revoked.
  end: () => void;
  // Where it is (RUNNER_STREAM_MOVES): opened, greeted, arrived.
  phase: RunnerStreamPhase;
  // What its hello said it has (D137): none until then.
  capabilities: readonly RunnerCapability[];
  // Writes when its Runner was last seen, every RUNNER_SEEN_EVERY_MS once arrived; none until then.
  seen: NodeJS.Timeout | null;
}
