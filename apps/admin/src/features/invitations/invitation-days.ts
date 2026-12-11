import { INVITATION_TTL_MS } from '@tillerly/contracts/invitations/invitations.constants';
import { DAY_MS } from '@tillerly/contracts/common/common.constants';

// How long an invitation's link works, in days, as the API keeps it: said when one is made.
export const INVITATION_DAYS = Math.round(INVITATION_TTL_MS / DAY_MS);
