import { describe, expect, test } from 'vitest';
import { JSON_BODY_MAX_BYTES } from '@tillerly/runner/protocol/common/common.constants';
import {
  RUNNER_LOG_BATCH_BYTES,
  RUNNER_RECONNECT_TOLERANCE_MS,
  RUNNER_SILENCE_MS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import {
  PAIRING_ASK_EVERY_MS,
  PAIRING_IDLE_MS,
} from '@tillerly/runner/protocol/runners/runners.constants';
import { RECONNECT_DELAYS_MS } from '@runner/src/connection/connection.constants';
import { WORKTREES_LISTING_MAX_BYTES } from '@runner/src/worktrees/worktrees.constants';

// The rules between the two processes' timings and sizes, which each states in a comment: one
// side changed alone breaks the other, and this says so before a member does.
describe('The timings and sizes the API and the Runner agree on', () => {
  test('Given a Runner whose stream dropped, when the API waits for it, then it waits longer than the Runner takes to notice and to try again', () => {
    const longestDelay = Math.max(...RECONNECT_DELAYS_MS);

    expect(RUNNER_RECONNECT_TOLERANCE_MS).toBeGreaterThan(RUNNER_SILENCE_MS + longestDelay);
  });

  test('Given a Runner waiting to be paired, when it asks again, then it asks well within the time its pairing stays valid', () => {
    expect(PAIRING_ASK_EVERY_MS * 2).toBeLessThan(PAIRING_IDLE_MS);
  });

  test('Given what a Runner sends in one body, when it is sent, then it is well under the bodies the API reads', () => {
    expect(RUNNER_LOG_BATCH_BYTES * 2).toBeLessThan(JSON_BODY_MAX_BYTES);
    expect(WORKTREES_LISTING_MAX_BYTES).toBeLessThan(JSON_BODY_MAX_BYTES);
  });
});
