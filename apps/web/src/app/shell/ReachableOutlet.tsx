import { Outlet } from 'react-router';
import { NoTeamNotice, type Access } from '@/features/members';
import { TEAMS_PATH } from '@/lib/pages/paths/teams';
import { REACHES } from './nav';

// The page of the URL, when the member reaches it, told what they reach; else what they are
// missing (D51).
export const ReachableOutlet = ({ access, pathname }: { access: Access; pathname: string }) => {
  if (!REACHES[access](pathname)) {
    return <NoTeamNotice teamsPath={TEAMS_PATH} />;
  }
  return <Outlet context={access} />;
};
