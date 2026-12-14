import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router';
import { InvitationsSection } from '@/features/invitations';
import { organizationNameOf } from '@/features/members';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { isUnlisted } from '@/lib/pages/selection';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { chosenMemberOf } from '../member-detail';
import { TEAM_PARAM, TEAMS_PATH } from '@/lib/pages/paths/teams';
import { useMemberActivity, useTeams } from '../queries';
import { teamsSummaryOf } from '../summary';
import { filteredParamsOf, filterTeamOf, membersShownOf } from '../team-filter';
import { MemberDetail } from './MemberDetail';
import { MemberList } from './MemberList';
import { TeamBar } from './TeamBar';
import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The sizes the member gave the panes of Teams, kept in the browser (D143).
const PANES_ID = 'teams';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('teams');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

interface ChosenProps {
  me: MeView;
  member: MemberView | null;
  teams: ReturnType<typeof useTeams>;
  activity: ReturnType<typeof useMemberActivity>;
}

// The detail pane: the member chosen, else what a team with no one in it says.
const Chosen = ({ me, member, teams, activity }: ChosenProps) => {
  const { t } = useTranslation('teams');
  if (member === null) {
    return <EmptyState>{t('list.empty')}</EmptyState>;
  }
  return <MemberDetail key={member.id} me={me} member={member} teams={teams} activity={activity} />;
};

interface TeamsPanesProps {
  me: MeView;
  members: readonly MemberView[];
  // The member of the URL, if one was chosen.
  memberId: string | null;
}

// The members — everyone, or one team's, the team in the URL — and the invitations in the main pane,
// the member chosen beside them, a sheet on a narrow window. A member the URL names who is not
// of the organization sends back to the page.
export const TeamsPanes = ({ me, members, memberId }: TeamsPanesProps) => {
  const { t } = useTranslation('teams');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const teams = useTeams();
  const activity = useMemberActivity();
  const team = filterTeamOf(params.get(TEAM_PARAM), teams.data);
  const shown = membersShownOf(members, team);
  const chosen = chosenMemberOf(memberId, members, shown);
  // Choosing a row opens its sheet on a narrow window only: a wide one made narrow later opens it
  // from Details.
  const choose = () => setDetailsOpen(!wide);
  const filter = (value: string) =>
    setParams((current) => filteredParamsOf(current, value), { replace: true });
  if (isUnlisted(memberId, members)) {
    return <Navigate to={inShownTenant(TEAMS_PATH)} replace />;
  }
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('detail.label')}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={<Chosen me={me} member={chosen} teams={teams} activity={activity} />}
      main={
        <div className="h-full overflow-y-auto">
          <Page
            title={t('page.title')}
            actions={
              <>
                <span className="text-sm text-text-3">
                  {teamsSummaryOf(organizationNameOf(me), members, teams.data)}
                </span>
                {!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
              </>
            }
          >
            <Async query={teams}>
              {(list) => (
                <TeamBar me={me} teams={list} members={members} team={team} onFilter={filter} />
              )}
            </Async>
            <MemberList
              members={shown}
              me={me}
              team={team}
              activity={activity.data}
              chosenId={chosen?.id ?? null}
              onChoose={choose}
            />
            <InvitationsSection me={me} teams={teams} />
          </Page>
        </div>
      }
    />
  );
};
