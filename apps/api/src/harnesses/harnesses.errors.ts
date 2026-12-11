import { NotFoundError, RejectedError } from '../common/domain-error';

export class HarnessAdapterMissing extends NotFoundError {
  readonly code = 'HARNESS_ADAPTER_MISSING';

  constructor(key: string) {
    super(`No adapter for the harness ${key}`);
  }
}

export class HarnessNotFound extends NotFoundError {
  readonly code = 'HARNESS_NOT_FOUND';

  constructor(id: string) {
    super(`Harness ${id} not found`);
  }
}

export class NoHarnessSelected extends NotFoundError {
  readonly code = 'NO_HARNESS_SELECTED';

  constructor() {
    super('No harness is selected: choose one on the Harness page');
  }
}

export class HarnessNotAvailable extends RejectedError {
  readonly code = 'HARNESS_NOT_AVAILABLE';

  constructor(name: string) {
    super(`${name} is not available yet`);
  }
}

export class DefaultModelNotOfHarness extends RejectedError {
  readonly code = 'DEFAULT_MODEL_NOT_OF_HARNESS';

  constructor() {
    super('The default model must be one of this harness');
  }
}

export class ModelNotFound extends NotFoundError {
  readonly code = 'MODEL_NOT_FOUND';

  constructor(id: string) {
    super(`Model ${id} not found`);
  }
}
