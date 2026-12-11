import { TEAM_ROLES } from '@tillerly/contracts/teams/teams.constants';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { demotedOf, TEAM_ROLE } from '@/features/members';
import { Button } from '@tillerly/ui/atoms/button';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { PendingConfirmDialog } from '@tillerly/ui/molecules/PendingConfirmDialog';
import { TEAM_DEMOTION } from '../labels';
import { managesMemberIn } from '../member-detail';
import { useRemoveTeamMember, useSetTeamMember } from '../queries';
import { useRoleChoice } from '../use-role-choice';
import { RoleSelect } from './RoleSelect';
import type { MeView, MemberTeamView, MemberView } from '@tillerly/contracts/members/members.types';

interface MemberTeamRowProps {
  me: MeView;
  member: MemberView;
  team: MemberTeamView;
}

// The member's role in the team, chosen by its manager (D50) — made admin at once, a member again once
// asked —, and their removal from it, asked first. The row owns its writes and says their refusals.
const ManagedTeamRow = ({ me, member, team }: MemberTeamRowProps) => {
  const { t } = useTranslation('teams');
  const setRole = useSetTeamMember();
  const remove = useRemoveTeamMember();
  const [removing, setRemoving] = useState(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const ref = { teamId: team.id, memberId: member.id };
  const words = { name: member.name, team: team.name };
  const choice = useRoleChoice(team.role, (role) =>
    setRole.mutate({ teamId: ref.teamId, memberId: ref.memberId, body: { role } }),
  );
  return (
    <li className="flex flex-col gap-1.5">
      {/* The name keeps its width: on a narrow pane the role and Remove go under it. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="min-w-24 flex-1 truncate text-sm font-medium">{team.name}</span>
        <div className="w-32">
          <RoleSelect
            label={t('member.teamRole', { team: team.name })}
            roles={TEAM_ROLES}
            value={team.role}
            disabled={setRole.isPending}
            onChoose={choice.choose}
          />
        </div>
        <Button
          ref={removeButton}
          variant="ghost"
          size="sm"
          aria-label={t('team.removeLabel', words)}
          onClick={() => setRemoving(true)}
        >
          {t('team.remove')}
        </Button>
      </div>
      <ErrorNotice error={setRole.error} />
      <ErrorNotice error={remove.error} />
      <PendingConfirmDialog
        words={
          choice.asking
            ? {
                title: t('team.demoteTitle', words),
                description: t(TEAM_DEMOTION[demotedOf(me, member.id)], words),
                confirmLabel: t('team.demoteConfirm'),
              }
            : null
        }
        onConfirm={choice.confirm}
        onCancel={choice.cancel}
      />
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        returnFocusTo={removeButton}
        title={t('team.removeTitle', words)}
        description={t('team.removeDescription')}
        confirmLabel={t('team.removeConfirm')}
        destructive
        onConfirm={() =>
          remove.mutate(ref, { onSuccess: () => toast.success(t('team.removed', words)) })
        }
      />
    </li>
  );
};

// A team of the member's, with their role in it: changed by its manager, read by anyone else.
export const MemberTeamRow = ({ me, member, team }: MemberTeamRowProps) => {
  const { t } = useTranslation('members');
  if (!managesMemberIn(me, member, team.id)) {
    return (
      <li className="flex items-center gap-3 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{team.name}</span>
        <span className="text-text-2">{t(TEAM_ROLE[team.role])}</span>
      </li>
    );
  }
  return <ManagedTeamRow me={me} member={member} team={team} />;
};
