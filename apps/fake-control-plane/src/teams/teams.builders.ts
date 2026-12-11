import type { TeamView } from '@tillerly/contracts/teams/teams.types';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeTeam } from '../world/world.interface';

// A team as Settings › Teams lists it: its members by name, each with their role in it.
export class TeamsBuilders {
  constructor(private readonly world: AcmeWorld) {}

  teamOf(team: FakeTeam): TeamView {
    return {
      id: team.id,
      name: team.name,
      members: team.members.map((seat) => {
        const user = this.world.userOfMember(seat.memberId);
        return {
          memberId: seat.memberId,
          name: user?.name ?? '',
          email: user?.email ?? '',
          role: seat.role,
        };
      }),
    };
  }
}
