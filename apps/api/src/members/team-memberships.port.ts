import type { MemberTeamsOf } from './members.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// The teams of the members, as Teams keeps them (team_members): the port the members declare and
// TeamMembershipsModule provides, so that the members never read the teams' table. TeamsModule
// imports MembersModule (its guard, its roles), so the members cannot ask TeamsService.
export abstract class TeamMemberships {
  // Each member's teams with their role in it, by the team's name; a member of no team has none.
  abstract ofMembers(tenant: TenantRef, memberIds: readonly string[]): Promise<MemberTeamsOf>;

  // Whether the team rule lets the member run sessions (D51): in an organization, once they are in a
  // team; in their own tenant, where there is no team, always.
  abstract teamRuleHolds(owner: OwnerRef): Promise<boolean>;
}
