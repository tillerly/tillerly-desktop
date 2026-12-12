import { ORGANIZATION_ROLE, TEAM_ROLE } from '@/features/members';
import { i18n } from '@/lib/i18n/i18n';
import type {
  InvitationOfferView,
  InvitationView,
} from '@tillerly/contracts/invitations/invitations.types';

// What an invitation lets its person into, in words: its row's line, and the title and the sentence
// of the page its link opens, on the dashboard or handed to Tillerly Desktop (D115, D180).
//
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

// The title of a link's page: the organization it invites into, once the invitation is read (D115).
export const offerTitleOf = (offer: InvitationOfferView | undefined): string => {
  if (offer === undefined) {
    return i18n.t('invitations:join.title');
  }
  return i18n.t('invitations:join.titleOf', { organization: offer.organizationName });
};

// The title of a link's page handed to Tillerly Desktop (D180): the organization it invites into.
export const handOffTitleOf = (offer: InvitationOfferView | undefined): string => {
  if (offer === undefined) {
    return i18n.t('invitations:join.title');
  }
  return i18n.t('invitations:join.handOff.title', { organization: offer.organizationName });
};

// What a link's invitation offers, for the email it was sent to: the organization's role, and the
// team's when it names one; what any invitation says while it is read.
export const offerSentenceOf = (offer: InvitationOfferView | undefined): string => {
  if (offer === undefined) {
    return i18n.t('invitations:join.invited');
  }
  const role = i18n.t(`members:${ORGANIZATION_ROLE[offer.organizationRole]}`);
  if (offer.teamName === null || offer.teamRole === null) {
    return i18n.t('invitations:join.offerOrganization', { email: offer.email, role });
  }
  return i18n.t('invitations:join.offerTeam', {
    email: offer.email,
    role,
    team: offer.teamName,
    teamRole: i18n.t(`members:${TEAM_ROLE[offer.teamRole]}`),
  });
};
