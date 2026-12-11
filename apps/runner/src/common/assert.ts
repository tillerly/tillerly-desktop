import type { DomainError } from './domain-error';

// The whole branching budget of a service: the language's throw, made into expressions. Plain
// functions rather than an injected util, because each one is a keyword, not a collaborator. A
// refusal is given as a function, built only when it is thrown (D122): an error and its stack built on
// every call that passes cost the API 2 to 3 % of its CPU.

export function raise(error: Error): never {
  throw error;
}

export function assertFound<T>(value: T | null | undefined, refusal: () => DomainError): T {
  return value ?? raise(refusal());
}

// The refusal a rule table found, if any.
export function assertNoRefusal(refusal: DomainError | null): void {
  if (refusal) throw refusal;
}
