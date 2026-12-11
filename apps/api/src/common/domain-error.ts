import type { DomainErrorKind, ErrorAnswer } from './common.types';

// What the domain refuses, in its own words: a stable code the dashboard translates, an English
// message for the logs and the agents, and the kind of refusal. Never a status: the exception
// filter maps a kind to one, and the MCP server answers the same code to an agent.
export abstract class DomainError extends Error {
  abstract readonly code: string;
  abstract readonly kind: DomainErrorKind;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }

  // What its refusal answers over HTTP (the domain exception filter): its code and its message; a
  // refusal that says more writes its own, every field named (REQUEST_REJECTED's issues,
  // RUNNER_ON_ANOTHER_MACHINE's machine).
  answer(): ErrorAnswer {
    return { code: this.code, message: this.message };
  }
}

export abstract class NotFoundError extends DomainError {
  readonly kind = 'not_found';
}

export abstract class ConflictError extends DomainError {
  readonly kind = 'conflict';
}

export abstract class RejectedError extends DomainError {
  readonly kind = 'rejected';
}

export abstract class ForbiddenError extends DomainError {
  readonly kind = 'forbidden';
}

export abstract class UnauthenticatedError extends DomainError {
  readonly kind = 'unauthenticated';
}

// A caller refused for how often it asked, or failed, rather than for what it asked (D97).
export abstract class TooManyError extends DomainError {
  readonly kind = 'too_many';
}

// A caller refused for how often it asked, until a moment it knows: it says when to ask again
// (Retry-After) — the codes sent to an email.
export abstract class TooManyUntilError extends TooManyError {
  abstract readonly retryAfterSeconds: number;
}

// A request the service could not serve now, for the work of others at the same instant: the same
// request passes when asked again, after the seconds it says (D122).
export abstract class BusyError extends DomainError {
  readonly kind = 'busy';
  abstract readonly retryAfterSeconds: number;
}
