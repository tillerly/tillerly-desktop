import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { i18n } from '@/lib/i18n/i18n';

// Who made an invitation, as its row says it: the member who invited, or a super admin for one the
// platform made, which has no inviter (D114).
export const inviterOf = ({ invitedBy }: InvitationView): string =>
  invitedBy?.name ?? i18n.t('invitations:invitations.bySuperAdmin');
