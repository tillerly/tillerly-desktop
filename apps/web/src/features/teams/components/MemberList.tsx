import { useTranslation } from 'react-i18next';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { MEMBER_HEADS_GRID } from '../labels';
import { activityOf } from '../member-rows';
import { MemberListRow } from './MemberListRow';
import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// The heads of the columns, for the eye: each row's cells say what they are to a screen reader.
const Heads = () => {
  const { t } = useTranslation('teams');
  return (
    <div aria-hidden className={MEMBER_HEADS_GRID}>
      <span>{t('list.member')}</span>
      <span>{t('list.teams')}</span>
      <span>{t('list.role')}</span>
      <span>{t('list.runner')}</span>
    </div>
  );
};

interface MemberListProps {
  members: readonly MemberView[];
  me: MeView;
  team: TeamView | null;
  // What the members are doing, once read.
  activity: readonly MemberActivityView[] | undefined;
  chosenId: string | null;
  onChoose: () => void;
}

// The members shown, in the API's order — the deactivated last —, the one chosen marked. A team
// with no one in it says so; the organization has at least its admin.
export const MemberList = ({
  members,
  me,
  team,
  activity,
  chosenId,
  onChoose,
}: MemberListProps) => {
  const { t } = useTranslation('teams');
  if (members.length === 0) {
    return <EmptyState>{t('list.empty')}</EmptyState>;
  }
  return (
    <section aria-label={t('list.label')} className="@container">
      <Heads />
      <ul className="flex flex-col border-t border-row-border">
        {members.map((member) => (
          <MemberListRow
            key={member.id}
            member={member}
            me={me}
            team={team}
            activity={activityOf(activity, member.id)}
            chosen={member.id === chosenId}
            onChoose={onChoose}
          />
        ))}
      </ul>
    </section>
  );
};
