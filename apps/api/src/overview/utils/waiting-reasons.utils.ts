import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunBlockedCode } from '../../runs/runs.types';
import type { WaitingReason } from '../../runs/views/views.interface';
import type { RunnerWait } from '../../runners/runners.interface';
import type { RunnerWaitState } from '../../runners/runners.types';
import { WAIT_LINKS } from '../overview.constants';
import type { WaitingAlertReason } from '../overview.interface';
import type { ReasonNow } from '../overview.types';

// Whether the person's sessions wait for their pause to end, by what they wait for now: an alert of its
// own says it, with Resume (D204).
const HELD_BY_THE_PAUSE: Record<RunnerWaitState, boolean> = {
  paused: true,
  not_paired: false,
  connecting: false,
  offline: false,
};

// The codes of the waits the Runner's state, or the pause, says now; any other says its sentence.
const SAID_LIVE: Record<RunBlockedCode, boolean> = {
  paused: true,
  runner_offline: true,
  runner_connecting: true,
  runner_not_paired: true,
  other: false,
};

// What a waiting session says in the alert, by its code: a wait for the person's Runner by the
// Runner's state now — none once it is connected —, so that the alert and the sidebar change
// together; any other wait by the sentence stored when the session was prepared. The sessions the
// person's pause holds are counted apart, and say no reason here.
@Injectable()
export class WaitingReasonsUtils {
  private readonly bySaying: Record<`${boolean}`, ReasonNow> = {
    true: (_, live) => this.liveOf(live),
    false: (waiting) => [{ reason: waiting.reason, link: WAIT_LINKS.false }],
  };

  constructor(private readonly optional: OptionalUtils) {}

  // One reason per waiting session, as the alert counts them; a session stored before its code was
  // (null) says its sentence.
  reasonsOf(waiting: readonly WaitingReason[], live: RunnerWait | null): WaitingAlertReason[] {
    return waiting.flatMap((one) => this.bySaying[`${this.isSaidLive(one)}`](one, live));
  }

  // How many of the sessions wait for the person's pause to end, now: none once they resumed.
  pausedCountOf(waiting: readonly WaitingReason[], live: RunnerWait | null): number {
    return this.optional
      .listOf(live)
      .filter(({ state }) => HELD_BY_THE_PAUSE[state])
      .flatMap(() => waiting.filter((one) => this.isSaidLive(one))).length;
  }

  private isSaidLive({ code }: WaitingReason): boolean {
    return SAID_LIVE[code ?? 'other'];
  }

  private liveOf(live: RunnerWait | null): WaitingAlertReason[] {
    return this.optional
      .listOf(live)
      .filter(({ state }) => !HELD_BY_THE_PAUSE[state])
      .map((wait) => ({ reason: wait.reason, link: WAIT_LINKS.true }));
  }
}
