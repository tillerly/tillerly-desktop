import type { OrganizationRole } from '@tillerly/contracts/members/members.types';
import type { FakeTeam, FakeTeamSeat } from '../../world/world.interface';

// Who sits in a team: a member seated with a role — in place of their seat before, if any —, or a
// member's seat taken away.
export class SeatsUtils {
  seated(team: FakeTeam, memberId: string, role: OrganizationRole): FakeTeam {
    const seat: FakeTeamSeat = { memberId, role };
    return this.withSeats(team, this.othersThan(team, memberId).concat(seat));
  }

  unseated(team: FakeTeam, memberId: string): FakeTeam {
    return this.withSeats(team, this.othersThan(team, memberId));
  }

  isSeated(team: FakeTeam, memberId: string): boolean {
    return team.members.some((seat) => seat.memberId === memberId);
  }

  private othersThan(team: FakeTeam, memberId: string): FakeTeamSeat[] {
    return team.members.filter((seat) => seat.memberId !== memberId);
  }

  private withSeats(team: FakeTeam, members: FakeTeamSeat[]): FakeTeam {
    return { id: team.id, tenantId: team.tenantId, name: team.name, members };
  }
}
