import { NotFoundError, RejectedError } from '../common/domain-error';

export class HarnessAdapterMissing extends NotFoundError {
  readonly code = 'HARNESS_ADAPTER_MISSING';

  constructor(key: string) {
    super(`No adapter for the harness ${key}`);
  }
}

// A harness whose adapter cannot read the usage of its plan, asked for it.
export class HarnessUsageNotTold extends RejectedError {
  readonly code = 'HARNESS_USAGE_NOT_TOLD';

  constructor(key: string) {
    super(`The harness ${key} does not tell the usage of its plan`);
  }
}

// The Runner found no CLI of the harness of a job on its machine.
export class HarnessBinaryNotFound extends RejectedError {
  readonly code = 'HARNESS_BINARY_NOT_FOUND';

  constructor(key: string) {
    super(
      `The harness ${key} is not found on this machine: install it, or set its path on the Harness page`,
    );
  }
}
