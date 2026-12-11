import { ConflictError, NotFoundError, RejectedError } from '../../common/domain-error';
import { RUNNER_UPDATE } from '@tillerly/runner/protocol/runners/runners.constants';
import { RUNNER_NOT_RUNNING } from './remote-runner.constants';

// One Runner at a time: a second one waits until the first one's stream closes.
export class RunnerAlreadyConnected extends ConflictError {
  readonly code = 'RUNNER_ALREADY_CONNECTED';

  constructor() {
    super('Another Runner is connected');
  }
}

// A hello needs the stream it greets on, and comes once per stream.
export class RunnerNotConnected extends ConflictError {
  readonly code = 'RUNNER_NOT_CONNECTED';

  constructor() {
    super('Open GET /api/runner/events before saying hello');
  }
}

export class RunnerAlreadyGreeted extends ConflictError {
  readonly code = 'RUNNER_ALREADY_GREETED';

  constructor() {
    super('This stream already said hello');
  }
}

// A report of a run the API does not follow: it ended, was never handed over, or belongs to an
// earlier process of the API that the hello did not keep. The Runner stops it and forgets it.
export class RunnerRunUnknown extends NotFoundError {
  readonly code = 'RUNNER_RUN_UNKNOWN';

  constructor(runId: string) {
    super(`The API follows no run ${runId}`);
  }
}

// No Runner said hello: the job cannot be handed over.
export class RunnerNotRunning extends RejectedError {
  readonly code = 'RUNNER_NOT_RUNNING';

  constructor() {
    super(RUNNER_NOT_RUNNING);
  }
}

// The Runner did not take the job in time: the stream it was written on was gone.
export class JobNotTaken extends RejectedError {
  readonly code = 'JOB_NOT_TAKEN';

  constructor() {
    super('The Runner did not take the job');
  }
}

// The Runner could not start the job, and says why.
export class JobNotStarted extends RejectedError {
  readonly code = 'JOB_NOT_STARTED';

  constructor(reason: string) {
    super(reason);
  }
}

// The job needs a capability its owner's Runner did not say it has (D137): that Runner is older
// than the feature, and is to be updated.
export class RunnerLacksCapability extends RejectedError {
  readonly code = 'RUNNER_LACKS_CAPABILITY';

  constructor(capability: string) {
    super(`The Runner of this session's owner cannot run it (${capability}): ${RUNNER_UPDATE}`);
  }
}
