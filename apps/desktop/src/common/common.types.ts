// What kind of refusal a domain error is. Only the exception filter knows what that is in HTTP.
export type DomainErrorKind =
  'not_found' | 'conflict' | 'rejected' | 'forbidden' | 'unauthenticated' | 'too_many';

// An object less its fields that are null or undefined (OptionalUtils.presentFields).
export type PresentFields<T> = { [K in keyof T]?: NonNullable<T[K]> };
