import { RejectedError } from '../common/domain-error';

// The Runner is not paired: it has no credentials in its data directory yet, or forgot them when
// it was revoked. It asks to be paired, and its member approves the code it prints (D75).
export class RunnerNotPairedHere extends RejectedError {
  readonly code = 'RUNNER_NOT_PAIRED_HERE';

  constructor(path: string) {
    super(`This machine is not paired (no ${path})`);
  }
}

// The API answered the Runner with a refusal: its code and message, never the body sent.
export class ApiRefused extends RejectedError {
  readonly code = 'API_REFUSED';

  constructor(
    status: number,
    readonly refusalCode: string | null,
    refusal: string,
  ) {
    super(`The API answered ${status}: ${refusal}`);
  }
}
