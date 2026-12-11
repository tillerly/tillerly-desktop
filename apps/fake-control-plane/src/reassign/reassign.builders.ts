import type { AssigneeView, PlanAssigneesView } from '@tillerly/contracts/reassign/reassign.types';
import type { FakePlan } from '../plans/plans.interface';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeMember } from '../world/world.interface';

// What Reassign's dialog reads: the plan, what moves with it, and who can take it — every other
// member of the tenant, offline since the fake follows no Runner of theirs, none missing a repository.
export class ReassignBuilders {
  constructor(private readonly world: AcmeWorld) {}

  assigneesOf(plan: FakePlan, tenantId: string): PlanAssigneesView {
    return {
      title: plan.title,
      moves: {
        builderTickets: plan.builderTicket === null ? 0 : 1,
        deliveryTickets: 0,
        humanActions: 0,
        queuedSessions: 0,
      },
      running: false,
      assignees: this.world
        .membersOf(tenantId)
        .filter((member) => member.id !== plan.owner.id)
        .map((member) => this.assigneeOf(member)),
    };
  }

  private assigneeOf(member: FakeMember): AssigneeView {
    return {
      id: member.id,
      name: this.world.nameOf(member.userId),
      teams: this.world
        .teamsOf(member.tenantId)
        .filter((team) => team.members.some((seat) => seat.memberId === member.id))
        .map((team) => team.name),
      runnerOnline: false,
      missingRepositories: [],
    };
  }
}
