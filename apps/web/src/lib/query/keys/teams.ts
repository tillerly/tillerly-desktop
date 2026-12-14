import { inTenant } from '@/lib/query/tenant-key';

// The teams, among the organization's people in the tenant shown: a write of one changes the
// others.
export const teamsKeys = {
  get teams() {
    return inTenant(['people', 'teams']);
  },
  // What the members are doing (D147): under the people, as a write of them changes it.
  get activity() {
    return inTenant(['people', 'activity']);
  },
  // What keeps a member from being deactivated, read each time its dialog opens.
  deactivation: (memberId: string) => inTenant(['people', 'deactivation', memberId]),
};
