import type { MutationStatus } from '@tanstack/react-query';
import type { PasswordLinkView } from '@tillerly/contracts/password-links/password-links.types';

// What the password link's dialog reads of the making of a link: an organization admin's for a
// member (useMakePasswordLink). Not an API shape: the part of a mutation's state the dialog shows.
export interface PasswordLinkMaking {
  status: MutationStatus;
  data: PasswordLinkView | undefined;
  error: Error | null;
}
