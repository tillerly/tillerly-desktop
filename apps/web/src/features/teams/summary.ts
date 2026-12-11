import { i18n } from '@/lib/i18n/i18n';
import { membersStillThereOf } from './member-detail';
import type { MemberView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// The header's line: the organization, its members still there and its teams — those once
// read.
export const teamsSummaryOf = (
  organization: string,
  members: readonly MemberView[],
  teams: readonly TeamView[] | undefined,
): string => {
  const membersWord = i18n.t('teams:page.members', { count: membersStillThereOf(members) });
  if (teams === undefined) {
    return i18n.t('teams:page.summaryOfMembers', { organization, members: membersWord });
  }
  return i18n.t('teams:page.summary', {
    organization,
    members: membersWord,
    teams: i18n.t('teams:page.teams', { count: teams.length }),
  });
};
