import type { PasswordLinkView } from '@tillerly/contracts/password-links/password-links.types';
import type { MutationStatus } from '@tanstack/react-query';

// What the password link's dialog reads of the making of a link: a super admin's, for anyone
// of an organization still there. Not an API shape: the part of a mutation's state the dialog shows.
export interface PasswordLinkMaking {
  status: MutationStatus;
  data: PasswordLinkView | undefined;
  error: Error | null;
}
