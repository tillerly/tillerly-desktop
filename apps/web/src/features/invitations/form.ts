import type {
  CreateInvitationBody,
  CreatedInvitationView,
  InvitationView,
} from '@tillerly/contracts/invitations/invitations.types';
import { INVITATION_TTL_MS } from '@tillerly/contracts/invitations/invitations.constants';
import { createInvitationBodySchema } from '@tillerly/contracts/invitations/invitations.validators';
import { DAY_MS } from '@tillerly/contracts/common/common.constants';
import type { OrganizationRole, MeView } from '@tillerly/contracts/members/members.types';
import type { TeamRole, TeamView } from '@tillerly/contracts/teams/teams.types';
import { isOrganizationAdmin } from '@/features/members';
import { relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';
import { intoOf } from './invitation-into';
import { inviterOf } from './inviter';
import { invitableTeamsOf } from './roles';

// What the invitation form sends, accepted by the contract's own request schema first; and what
// Settings › Teams says of an invitation: the toast once one is made, an open one's line.
export interface InvitationValues {
  email: string;
  organizationRole: OrganizationRole;
  // '' is no team: the organization only, which an organization admin alone may choose.
  teamId: string;
  teamRole: TeamRole;
}

export const NO_TEAM = '';

// The values with what changed, every field written.
export const invitationValuesOf = (
  current: InvitationValues,
  change: Partial<InvitationValues>,
): InvitationValues => ({
  email: change.email ?? current.email,
  organizationRole: change.organizationRole ?? current.organizationRole,
  teamId: change.teamId ?? current.teamId,
  teamRole: change.teamRole ?? current.teamRole,
});

// Whether the invitation names a team, and so a role in it.
export const choosesTeam = ({ teamId }: Pick<InvitationValues, 'teamId'>): boolean =>
  teamId !== NO_TEAM;

// A new invitation: as a member, into the first team the member may invite into.
export const newInvitationOf = (me: MeView, teams: readonly TeamView[]): InvitationValues => ({
  email: '',
  organizationRole: 'member',
  teamId: invitableTeamsOf(me, teams)[0]?.id ?? NO_TEAM,
  teamRole: 'member',
});

// Whether the invitation may name no team: an organization admin's only (D42).
export const mayInviteWithoutTeam = isOrganizationAdmin;

// A team named with its role, or neither: the organization only.
const NAMED_TEAM: Record<'team' | 'none', (values: InvitationValues) => Partial<InvitationValues>> =
  {
    team: (values) => ({ teamId: values.teamId, teamRole: values.teamRole }),
    none: () => ({ teamId: undefined, teamRole: undefined }),
  };

export const parseInvitation = (values: InvitationValues): FormResult<CreateInvitationBody> => {
  const team = NAMED_TEAM[choosesTeam(values) ? 'team' : 'none'](values);
  return parseWith(createInvitationBodySchema, {
    email: values.email,
    organizationRole: values.organizationRole,
    teamId: team.teamId,
    teamRole: team.teamRole,
  });
};

// How long the link works, in days, as the API keeps it.
export const INVITATION_DAYS = Math.round(INVITATION_TTL_MS / DAY_MS);

export const FIELD_ISSUES: Record<'email', FieldIssue> = {
  email: { key: 'invitations:invalid.email' },
};

// An invitation made from Settings › Teams, and whether its link reached the clipboard.
export interface InvitationMade {
  created: CreatedInvitationView;
  copied: boolean;
}

// What the toast says once it is made: its link copied, or to copy from its row.
export const madeToastOf = ({ created, copied }: InvitationMade): string => {
  const email = created.invitation.email;
  if (!copied) {
    return i18n.t('invitations:invite.notCopied', { email });
  }
  return i18n.t('invitations:invite.copied', { email, count: INVITATION_DAYS });
};

// An open invitation's line under its email: into what, by whom, until when.
export const invitationMetaOf = (invitation: InvitationView, now = Date.now()): string =>
  i18n.t('invitations:invitations.meta', {
    into: intoOf(invitation),
    inviter: inviterOf(invitation),
    expires: relative(invitation.expiresAt, now),
  });
