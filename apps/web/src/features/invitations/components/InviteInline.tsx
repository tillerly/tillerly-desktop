import type { CreateInvitationBody } from '@tillerly/contracts/invitations/invitations.types';
import type { OrganizationRole, MeView } from '@tillerly/contracts/members/members.types';
import { TEAM_ROLES } from '@tillerly/contracts/teams/teams.constants';
import type { TeamRole, TeamView } from '@tillerly/contracts/teams/teams.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ORGANIZATION_ROLE, TEAM_ROLE } from '@/features/members';
import { optionOf, soleOptionOf } from '@/lib/form/form';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import {
  choosesTeam,
  FIELD_ISSUES,
  invitationValuesOf,
  madeToastOf,
  mayInviteWithoutTeam,
  newInvitationOf,
  NO_TEAM,
  parseInvitation,
  type InvitationValues,
} from '../form';
import { invitableRolesOf, invitableTeamsOf } from '../roles';
import { useInviteAndCopy } from '../queries';

// A field of the row: it grows from its width, and wraps under the others on a narrow pane.
const FIELD = 'min-w-0 flex-[1_1_9rem]';

// The role in the organization, when the inviter has a choice: a team admin invites members only.
const OrganizationRoleField = ({
  roles,
  value,
  onChange,
}: {
  roles: readonly OrganizationRole[];
  value: OrganizationRole;
  onChange: (role: OrganizationRole) => void;
}) => {
  const { t } = useTranslation('invitations');
  const { t: roleWord } = useTranslation('members');
  if (soleOptionOf(roles) !== null) {
    return null;
  }
  return (
    <FormField label={t('invite.organizationRole')} className={FIELD}>
      {(id) => (
        <NativeSelect
          id={id}
          name="organizationRole"
          className="w-full"
          value={value}
          onChange={(event) => onChange(optionOf(roles, event.target.value, value))}
        >
          {roles.map((role) => (
            <NativeSelectOption key={role} value={role}>
              {roleWord(ORGANIZATION_ROLE[role])}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};

// The role in the team, once a team is chosen.
const TeamRoleField = ({
  values,
  onChange,
}: {
  values: InvitationValues;
  onChange: (role: TeamRole) => void;
}) => {
  const { t } = useTranslation('invitations');
  const { t: roleWord } = useTranslation('members');
  if (!choosesTeam(values)) {
    return null;
  }
  return (
    <FormField label={t('invite.teamRole')} className={FIELD}>
      {(id) => (
        <NativeSelect
          id={id}
          name="teamRole"
          className="w-full"
          value={values.teamRole}
          onChange={(event) => onChange(optionOf(TEAM_ROLES, event.target.value, values.teamRole))}
        >
          {TEAM_ROLES.map((role) => (
            <NativeSelectOption key={role} value={role}>
              {roleWord(TEAM_ROLE[role])}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};

// The organization only, offered to an organization admin alone (D42).
const NoTeamOption = ({ me }: { me: MeView }) => {
  const { t } = useTranslation('invitations');
  if (!mayInviteWithoutTeam(me)) {
    return null;
  }
  return <NativeSelectOption value={NO_TEAM}>{t('invite.noTeam')}</NativeSelectOption>;
};

interface InviteInlineProps {
  me: MeView;
  teams: readonly TeamView[];
}

// A person invited by their email, into the organization and one of the teams the inviter may invite
// into (D42, D50), in a row under the invitations. The contract's schema first, then the API,
// whose refusal is said here. Made, its link is copied at once and the form starts again empty.
export const InviteInline = ({ me, teams }: InviteInlineProps) => {
  const { t } = useTranslation('invitations');
  const invite = useInviteAndCopy();
  const [values, setValues] = useState(() => newInvitationOf(me, teams));
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<CreateInvitationBody, HTMLFormElement>(
    () => parseInvitation(values),
    (body) =>
      invite.mutate(body, {
        onSuccess: (made) => {
          toast.success(madeToastOf(made));
          setValues(newInvitationOf(me, teams));
        },
      }),
  );
  const set = (change: Partial<InvitationValues>) =>
    setValues((current) => invitationValuesOf(current, change));
  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words, not the
    // browser.
    <form
      ref={fieldsRef}
      onSubmit={onSubmit}
      noValidate
      aria-label={t('invite.label')}
      className="flex flex-col gap-2 px-2"
    >
      <div className="flex flex-wrap items-end gap-2">
        <FormField label={t('invite.email')} className="min-w-0 flex-[2_1_14rem]">
          {(id) => (
            <>
              <Input
                id={id}
                name="email"
                type="email"
                autoComplete="off"
                value={values.email}
                onChange={(event) => set({ email: event.target.value })}
                aria-invalid={invalid.has('email')}
              />
              <InvalidField field="email" invalid={invalid} issues={FIELD_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('invite.team')} className={FIELD}>
          {(id) => (
            <NativeSelect
              id={id}
              name="teamId"
              className="w-full"
              value={values.teamId}
              onChange={(event) => set({ teamId: event.target.value })}
            >
              <NoTeamOption me={me} />
              {invitableTeamsOf(me, teams).map((team) => (
                <NativeSelectOption key={team.id} value={team.id}>
                  {team.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <TeamRoleField values={values} onChange={(teamRole) => set({ teamRole })} />
        <OrganizationRoleField
          roles={invitableRolesOf(me)}
          value={values.organizationRole}
          onChange={(organizationRole) => set({ organizationRole })}
        />
        <BusyButton type="submit" busy={invite.isPending}>
          {t('invite.submit')}
        </BusyButton>
      </div>
      <ErrorNotice error={invite.error} />
    </form>
  );
};
