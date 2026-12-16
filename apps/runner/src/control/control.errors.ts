import { RejectedError } from '../common/domain-error';

// Another Runner answers on the control socket (D157): two on one data directory. The first keeps
// it — its Runner app reads that one —, and this one runs without it.
export class ControlSocketTaken extends RejectedError {
  readonly code = 'CONTROL_SOCKET_TAKEN';
  constructor(path: string) {
    super(`another process answers on ${path}: two of them on one data directory`);
  }
}

// A write's body the socket could not read: too large, or not JSON.
export class ControlBodyRefused extends RejectedError {
  readonly code = 'CONTROL_BODY_REFUSED';
  constructor() {
    super('Not an answer: { id, confirmed } in JSON');
  }
}
