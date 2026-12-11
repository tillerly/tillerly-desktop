import type { DomainErrorKind } from './common.types';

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
