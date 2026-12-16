import { NotFoundError } from '../common/domain-error';

// A permission prompt of a session this Runner does not run now: never asked of anybody.
export class PermissionSessionNotHeld extends NotFoundError {
  readonly code = 'PERMISSION_SESSION_NOT_HELD';

  constructor(runId: string) {
    super(`No session of run ${runId} asks for permissions on this machine now`);
  }
}
