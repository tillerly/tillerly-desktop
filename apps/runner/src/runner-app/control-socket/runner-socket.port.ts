import type { Observable } from 'rxjs';
import type { ConfirmationAnswer } from '../../confirmations/confirmations.types';
import type { RunnerStatus } from '../../control/control.types';

// The Runner's control socket as the app reads it (D157): GET /watch, every change of the
// Runner's state; null while no Runner listens on it — stopped, not started yet, or ended. And its two
// writes (D160): the member's answer to a job waiting for its machine's confirmation, and a line
// of Confirmed on this machine removed — each true once the Runner took it.
export abstract class RunnerSocket {
  abstract readonly status: Observable<RunnerStatus | null>;

  abstract answer(answer: ConfirmationAnswer): Promise<boolean>;

  abstract forget(id: string): Promise<boolean>;
}
