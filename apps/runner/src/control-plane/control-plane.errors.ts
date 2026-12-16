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

// A Runner paired with one control plane, started with a --url naming another: it would
// connect to the first and drop the second without a word. It refuses to start instead.
export class RunnerPairedElsewhere extends RejectedError {
  readonly code = 'RUNNER_PAIRED_ELSEWHERE';

  constructor(paired: string, requested: string, credentialsPath: string) {
    super(
      `This machine is paired with ${paired}. To pair it with ${requested}, start it with another TILLERLY_DATA_DIR, or remove ${credentialsPath} (and revoke it on ${paired})`,
    );
  }
}
