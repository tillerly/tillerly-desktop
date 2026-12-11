import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';

export class ActorNotFound extends NotFoundError {
  readonly code = 'ACTOR_NOT_FOUND';

  constructor(idOrType: string) {
    super(`Actor ${idOrType} not found`);
  }
}

export class SingleInstanceActor extends RejectedError {
  readonly code = 'SINGLE_INSTANCE_ACTOR';

  constructor(name: string) {
    super(`The ${name.toLowerCase()} runs as a single instance`);
  }
}

// A member lowering their resolvers would turn off one with a session of theirs queued or running
// (D72): it is lowered once they end. The resolvers are read after the refusal, and the sessions may
// have ended meanwhile: none is named then, and lowering again passes.
export class ResolversBusy extends ConflictError {
  readonly code = 'RESOLVERS_BUSY';

  constructor(slots: readonly number[]) {
    const sentences = [
      'A session of yours on a resolver this turns off just ended: lower your resolvers again',
      `Your resolver ${slots.join('')} still has a session queued or running: lower your resolvers once it ends`,
      `Your resolvers ${slots.join(', ')} still have sessions queued or running: lower your resolvers once they end`,
    ] as const;
    super(sentences[Math.min(slots.length, sentences.length - 1)] ?? sentences[0]);
  }
}

// More resolvers than the organization allows a member (D72).
export class ResolversAboveMaximum extends RejectedError {
  readonly code = 'RESOLVERS_ABOVE_MAXIMUM';

  constructor(maximum: number) {
    super(`The organization allows ${maximum} at most: ask an admin of it to raise it`);
  }
}
