import type { RunnersByMember } from '../runners/runners.types';
import type { MemberFigure } from '../tenancy/tenancy.interface';
import type { MemberView } from '../members/members.types';

// What the activity of an organization's members is built from, each read once for all of them.
export interface MemberActivityFacts {
  members: readonly MemberView[];
  runners: RunnersByMember;
  enabledProjects: readonly MemberFigure[];
  activeBuilderTickets: readonly MemberFigure[];
  costsLast7Days: readonly MemberFigure[];
}
