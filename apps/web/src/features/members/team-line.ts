import type { MemberView } from '@tillerly/contracts/members/members.types';
import { list } from '@tillerly/ui/lib/format/format';

// The teams of a member, as one line: their names, in order; none when they are in no team (D51).
export const teamsLineOf = (member: MemberView): string | null =>
  member.teams.length > 0 ? list(member.teams.map((team) => team.name)) : null;
