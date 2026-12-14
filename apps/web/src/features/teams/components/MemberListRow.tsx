import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { isViewer, teamsLineOf } from '@/features/members';
import { cn } from '@tillerly/ui/lib/utils';
import { StatusBadge } from '@tillerly/ui/molecules/StatusBadge';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import {
  MEMBER_CELL,
  MEMBER_NAME_CELL,
  MEMBER_ROLE_WORD,
  MEMBER_ROW_GRID,
  MEMBER_RUNNER,
} from '../labels';
import { roleWordOf, runnerStateOf } from '../member-rows';
import { teamMemberPath } from '@/lib/pages/paths/teams';
import { MemberAvatar } from './MemberAvatar';
import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Their Runner, once what the members are doing is read.
const RunnerCell = ({ activity }: { activity: MemberActivityView | null }) => {
  const { t } = useTranslation('teams');
  if (activity === null) {
    return null;
  }
  const runner = MEMBER_RUNNER[runnerStateOf(activity)];
  return (
    <span className={cn(MEMBER_CELL, 'text-text-2')}>
      <span className="sr-only">{t('list.runner')}</span>
      <StatusGlyph state={runner.glyph} />
      {t(runner.label)}
    </span>
  );
};

interface MemberListRowProps {
  member: MemberView;
  me: MeView;
  // The team the list is filtered by: the role a row says is in it.
  team: TeamView | null;
  activity: MemberActivityView | null;
  chosen: boolean;
  // The row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// One member: their initials, name — the viewer's said so, one deactivated badged — and email,
// a link that shows them in the detail pane; their teams, the role the row says and their Runner.
export const MemberListRow = ({
  member,
  me,
  team,
  activity,
  chosen,
  onChoose,
}: MemberListRowProps) => {
  const { t } = useTranslation('teams');
  const name = isViewer(me, member.id) ? t('members.you', { name: member.name }) : member.name;
  return (
    <li
      aria-label={member.name}
      className={cn(MEMBER_ROW_GRID, chosen && SELECTED_ROW, member.deactivated && 'text-text-3')}
    >
      <Link
        to={inShownTenant(teamMemberPath(member.id, team?.id ?? null))}
        onClick={onChoose}
        aria-current={chosen ? 'page' : undefined}
        className={MEMBER_NAME_CELL}
      >
        <MemberAvatar name={member.name} chosen={chosen} />
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2 font-medium">
            <span className="truncate">{name}</span>
            {member.deactivated && <StatusBadge>{t('members.deactivated')}</StatusBadge>}
          </span>
          <span className="truncate text-xs text-text-3">{member.email}</span>
        </span>
      </Link>
      <span className={MEMBER_CELL}>
        <span className="sr-only">{t('list.teams')}</span>
        <span className="truncate">{teamsLineOf(member) ?? t('members.noTeam')}</span>
      </span>
      <span className={MEMBER_CELL}>
        <span className="sr-only">{t('list.role')}</span>
        {t(MEMBER_ROLE_WORD[roleWordOf(member, team)])}
      </span>
      <RunnerCell activity={activity} />
    </li>
  );
};
