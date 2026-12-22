import {
  ConflictError,
  NotFoundError,
  RejectedError,
  ForbiddenError,
} from '../common/domain-error';
import { TRIGGER_WORDS } from './runs.constants';
import type { RunTrigger } from './runs.types';

export class RunNotFound extends NotFoundError {
  readonly code = 'RUN_NOT_FOUND';

  constructor(id: string) {
    super(`Run ${id} not found`);
  }
}

// A session, or a past triage, of another member: only its owner stops, cancels or removes it.
export class RunNotYours extends ForbiddenError {
  readonly code = 'RUN_NOT_YOURS';

  constructor(id: string) {
    super(`Session ${id} is another member's: only they stop, cancel or remove it`);
  }
}

export class PlanAlreadyPublishing extends RejectedError {
  readonly code = 'PLAN_ALREADY_PUBLISHING';

  constructor() {
    super('The plan is already being published');
  }
}

export class ActorNotConfigured extends NotFoundError {
  readonly code = 'ACTOR_NOT_CONFIGURED';

  constructor(type: string) {
    super(`Actor ${type} not configured`);
  }
}

// A run this side of the Runner port does not hold: nothing to follow.
export class RunNotHeld extends NotFoundError {
  readonly code = 'RUN_NOT_HELD';

  constructor(id: string) {
    super(`No machine holds run ${id}`);
  }
}

// Run triage on a project the agents may not work on.
export class TriageProjectOff extends RejectedError {
  readonly code = 'TRIAGE_PROJECT_OFF';

  constructor(name: string) {
    super(`${name} is turned off: turn it on before running its triage`);
  }
}

// Run triage on a project whose errors no connector reads.
export class TriageWithoutLogs extends RejectedError {
  readonly code = 'TRIAGE_WITHOUT_LOGS';

  constructor(name: string) {
    super(`${name} has no Logs connector: choose one before running its triage`);
  }
}

// One triage at a time per project: the one queued or running, who started it and when.
export class TriageAlreadyActive extends ConflictError {
  readonly code = 'TRIAGE_ALREADY_ACTIVE';

  // ago: how long ago it started ("5 minutes ago", DateFormatUtils.agoOf), in no time zone.
  constructor(name: string, trigger: RunTrigger, ago: string) {
    super(
      `A triage of ${name} is already queued or running, started ${TRIGGER_WORDS[trigger]} ${ago}`,
    );
  }
}

// A triage the Triage page no longer has: deleted, or never one.
export class TriageNotFound extends NotFoundError {
  readonly code = 'TRIAGE_NOT_FOUND';

  constructor(id: string) {
    super(`Triage ${id} not found`);
  }
}

// Delete on a triage still queued or running: it is stopped first, on its session.
export class TriageStillActive extends ConflictError {
  readonly code = 'TRIAGE_STILL_ACTIVE';

  constructor() {
    super('This triage is still queued or running: stop it on its session first');
  }
}

// A guide an integration declares that the API's sources do not hold: the API does not start,
// rather than the first session that reads it failing.
export class GuideMissing extends NotFoundError {
  readonly code = 'GUIDE_MISSING';

  constructor(file: string) {
    super(`The guide ${file} of an integration is not in the providers' prompts`);
  }
}
