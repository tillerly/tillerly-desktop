import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { ORGANIZATION_ROLE, TEAM_ROLE } from '@/features/members';
import { i18n } from '@/lib/i18n/i18n';

// What an invitation lets its person into, as its row says it: a team with the role in it, or the
// organization only, with the role there.
export const intoOf = ({ team, organizationRole }: InvitationView): string => {
  if (team === null) {
    return i18n.t('invitations:invitations.organizationOnly', {
      role: i18n.t(`members:${ORGANIZATION_ROLE[organizationRole]}`),
    });
  }
  return i18n.t('invitations:invitations.intoTeam', {
    team: team.name,
    role: i18n.t(`members:${TEAM_ROLE[team.role]}`),
  });
};
