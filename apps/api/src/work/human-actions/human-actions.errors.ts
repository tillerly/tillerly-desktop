import { NotFoundError, ForbiddenError } from '../../common/domain-error';

export class HumanActionNotFound extends NotFoundError {
  readonly code = 'HUMAN_ACTION_NOT_FOUND';

  constructor(id: string) {
    super(`Human action ${id} not found`);
  }
}

// A human action of another member: only its member ticks or reopens it.
export class HumanActionNotYours extends ForbiddenError {
  readonly code = 'HUMAN_ACTION_NOT_YOURS';

  constructor(id: string) {
    super(`Human action ${id} is another member's: only they tick or reopen it`);
  }
}
