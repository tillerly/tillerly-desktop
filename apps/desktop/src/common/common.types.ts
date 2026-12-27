// What kind of refusal a domain error is. Only the exception filter knows what that is in HTTP.
export type DomainErrorKind =
  'not_found' | 'conflict' | 'rejected' | 'forbidden' | 'unauthenticated' | 'too_many';
