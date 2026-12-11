import { inTenant } from '@/lib/query/tenant-key';

// The invitations, among the organization's people in the tenant shown: a write of one
// changes the others.
export const invitationsKeys = {
  get invitations() {
    return inTenant(['people', 'invitations']);
  },
  // What one link's invitation offers, read by its token (D115) before any tenant — an invitation's
  // link is no tenant's —: kept in memory only, as the token.
  offer: (token: string) => ['invitation-offer', token],
};
