import { useQuery } from '@tanstack/react-query';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import { useTenantKind } from '@/features/members';
import { READ_ON_OPEN, SLOW_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import {
  createTeam,
  deactivateMember,
  getMemberDeactivation,
  listMemberActivity,
  listTeams,
  removeTeamMember,
  renameTeam,
  setTeamMember,
} from './api';
import { teamsKeys } from '@/lib/query/keys/teams';

// The reads and writes of Settings › Teams: the teams and what the members are doing (D147), a team
// made, renamed or its members changed, and a member's deactivation with what keeps it (D74).
//
// The teams are an organization's: a person's own tenant has none, and the API refuses to list them
// there (NOT_AN_ORGANIZATION), so they are never asked for in it (D174).
const TEAMS_ASKED_IN: Record<TenantKind, boolean> = { organization: true, personal: false };

// The teams change when an admin changes them, from this or another member's dashboard.
export const useTeams = () => {
  const asked = TEAMS_ASKED_IN[useTenantKind()];
  return useQuery({
    queryKey: teamsKeys.teams,
    queryFn: listTeams,
    refetchInterval: SLOW_MS,
    enabled: asked,
  });
};

// What the members are doing (D147): their Runner comes and goes, their sessions finish.
export const useMemberActivity = () =>
  useQuery({
    queryKey: teamsKeys.activity,
    queryFn: listMemberActivity,
    refetchInterval: SLOW_MS,
  });

// A team, or who is in it: each changes the members' teams and, for the viewer's own, who they are.
export const useCreateTeam = () => useWrite(createTeam, ['people']);

export const useRenameTeam = () => useWrite(renameTeam, ['people']);

export const useSetTeamMember = () => useWrite(setTeamMember, ['people']);

export const useRemoveTeamMember = () => useWrite(removeTeamMember, ['people']);

// What keeps a member from being deactivated, read by its open dialog: the work moves while it is
// closed.
export const useMemberDeactivation = (memberId: string) =>
  useQuery({
    queryKey: teamsKeys.deactivation(memberId),
    queryFn: () => getMemberDeactivation(memberId),
    staleTime: READ_ON_OPEN.staleTime,
    gcTime: READ_ON_OPEN.gcTime,
  });

// A deactivation changes the people (the member listed deactivated, out of their teams); refused for
// work come since the dialog opened, it reads that work again.
export const useDeactivateMember = () =>
  useWrite(
    deactivateMember,
    ['people'],
    (memberId: string) => [teamsKeys.deactivation(memberId)],
    (memberId: string) => [teamsKeys.deactivation(memberId)],
  );
