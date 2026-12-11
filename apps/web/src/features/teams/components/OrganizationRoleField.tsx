import { ORGANIZATION_ROLES } from '@tillerly/contracts/members/members.constants';
import { useTranslation } from 'react-i18next';
import { demotedOf, managesMember, ORGANIZATION_ROLE, useSetMemberRole } from '@/features/members';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { PendingConfirmDialog } from '@tillerly/ui/molecules/PendingConfirmDialog';
import { ORGANIZATION_DEMOTION } from '../labels';
import { useRoleChoice } from '../use-role-choice';
import { RoleSelect } from './RoleSelect';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';

interface OrganizationRoleFieldProps {
  me: MeView;
  member: MemberView;
}

// The member's role in the organization, chosen by an organization admin (D50): made admin at once,
// a member again once asked; the last admin refused by the API (LAST_ORGANIZATION_ADMIN), said under
// it.
const RoleChoice = ({ me, member }: OrganizationRoleFieldProps) => {
  const { t } = useTranslation('teams');
  const setRole = useSetMemberRole();
  const choice = useRoleChoice(member.role, (role) =>
    setRole.mutate({ id: member.id, body: { role } }),
  );
  return (
    <FormField label={t('member.organizationRole')}>
      {(id) => (
        <>
          <RoleSelect
            id={id}
            roles={ORGANIZATION_ROLES}
            value={member.role}
            disabled={setRole.isPending}
            onChoose={choice.choose}
          />
          <ErrorNotice error={setRole.error} />
          <PendingConfirmDialog
            words={
              choice.asking
                ? {
                    title: t('members.demoteTitle', { name: member.name }),
                    description: t(ORGANIZATION_DEMOTION[demotedOf(me, member.id)], {
                      name: member.name,
                    }),
                    confirmLabel: t('members.demoteConfirm'),
                  }
                : null
            }
            onConfirm={choice.confirm}
            onCancel={choice.cancel}
          />
        </>
      )}
    </FormField>
  );
};

// The role in the organization: chosen by an organization admin, of a member still there; read by
// anyone else.
export const OrganizationRoleField = ({ me, member }: OrganizationRoleFieldProps) => {
  const { t } = useTranslation('teams');
  const { t: roleWord } = useTranslation('members');
  if (!managesMember(me, member)) {
    return (
      <div className="flex flex-col gap-1 text-sm">
        <span className="text-text-3">{t('member.organizationRole')}</span>
        <span>{roleWord(ORGANIZATION_ROLE[member.role])}</span>
      </div>
    );
  }
  return <RoleChoice me={me} member={member} />;
};
