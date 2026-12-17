import type { DomainError } from './domain-error';

// The guards that refuse: the language's throw, made into expressions. With the early return of a
// method that has nothing to do (D208), they are the whole branching budget of a service. Plain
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

export function assertAffected(count: number, refusal: () => DomainError): void {
  if (count === 0) throw refusal();
}

// When saying why a write matched nothing costs a query: the atomic statement already decided, the
// diagnosis runs on the failure path only.
export async function assertAffectedOr(
  count: number,
  diagnose: () => Promise<DomainError>,
): Promise<void> {
  if (count === 0) throw await diagnose();
}

// The same, for a write that answers what it wrote, or null when it matched nothing.
export async function assertFoundOr<T>(
  value: T | null,
  diagnose: () => Promise<DomainError>,
): Promise<T> {
  return value ?? raise(await diagnose());
}
