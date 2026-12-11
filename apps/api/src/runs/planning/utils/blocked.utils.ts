import { Injectable } from '@nestjs/common';
import { raise } from '../../../common/assert';
import type { RunnerWait } from '../../../runners/runners.interface';
import { RUNNER_WAIT_CODES } from '../planning.constants';
import type { Blocked } from '../planning.interface';

// A queued run that cannot start yet, with what the human must fix and its code (D150); cancelled
// when there is nothing left to do. And how a step of the preparation that answers either a value or
// a blocker is read.
@Injectable()
export class BlockedUtils {
  of(reason: string, cancel = false): Blocked {
    return { ok: false, reason, code: 'other', cancel };
  }

  // A reason to wait, or null when there is none.
  because(reason: string | null): Blocked | null {
    return reason === null ? null : this.of(reason);
  }

  // A wait for the owner's Runner, coded by where the Runner is; null when it is connected.
  runner(wait: RunnerWait | null): Blocked | null {
    return wait === null ? null : this.ofRunner(wait);
  }

  private ofRunner(wait: RunnerWait): Blocked {
    return { ok: false, reason: wait.reason, code: RUNNER_WAIT_CODES[wait.state], cancel: false };
  }

  // The blocker a step answered instead of its value; null when it answered its value.
  blockerIn<T extends object>(value: T | Blocked): Blocked | null {
    return this.isBlocked(value) ? value : null;
  }

  // The value a step answered, once the rows before it held: a blocker here is a row of the
  // preparation's table out of order — a bug, never a reason a human reads.
  readyOf<T extends object>(value: T | Blocked): T {
    return this.isBlocked(value)
      ? raise(new Error(`A run was prepared past what blocks it: ${value.reason}`))
      : value;
  }

  // A value a row of the table already found there (a harness's default model): missing here is the
  // same bug.
  presentOf<T>(value: T | null, what: string): T {
    return value ?? raise(new Error(`A run was prepared without its ${what}`));
  }

  private isBlocked<T extends object>(value: T | Blocked): value is Blocked {
    return 'reason' in value && 'ok' in value;
  }
}
