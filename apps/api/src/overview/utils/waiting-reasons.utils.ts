import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunBlockedCode } from '../../runs/runs.types';
import type { WaitingReason } from '../../runs/views/views.interface';
import type { RunnerWait } from '../../runners/runners.interface';
import type { ReasonNow } from '../overview.types';

// What a waiting session says in the alert, by its code: a wait for the person's Runner by the
// Runner's state now — none once it is connected —, so that the alert and the sidebar change together;
// any other wait by the sentence stored when the session was prepared.

@Injectable()
export class WaitingReasonsUtils {
  private readonly byCode: Record<RunBlockedCode, ReasonNow> = {
    runner_offline: (_, live) => this.liveOf(live),
    runner_connecting: (_, live) => this.liveOf(live),
    runner_not_paired: (_, live) => this.liveOf(live),
    other: (waiting) => [waiting.reason],
  };

  constructor(private readonly optional: OptionalUtils) {}

  // One reason per waiting session, as the alert counts them; a session stored before its code was
  // (null) says its sentence.
  reasonsOf(waiting: readonly WaitingReason[], live: RunnerWait | null): string[] {
    return waiting.flatMap((one) => this.byCode[one.code ?? 'other'](one, live));
  }

  private liveOf(live: RunnerWait | null): string[] {
    return this.optional.listOf(live).map((wait) => wait.reason);
  }
}
