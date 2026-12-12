import { Injectable } from '@nestjs/common';
import type { PlanRecord } from '../plans/plans.interface';
import type { EligibleAssignee } from './reassign.interface';
import type { AssigneeView, PlanAssigneesView, ReassignMovesView } from './reassign.types';

// What the dialog of Reassign reads (D59): the plan's title, what moves, whether a session of it
// runs, and each member who can take it.
@Injectable()
export class ReassignMapper {
  // What the dialog reads: the plan's title, what moves, whether a session of it runs, and who can
  // take it.
  toPlanAssignees(
    plan: PlanRecord,
    moves: ReassignMovesView,
    running: boolean,
    assignees: AssigneeView[],
  ): PlanAssigneesView {
    return { title: plan.title, moves, running, assignees };
  }

  toAssignee(
    { member, teams }: EligibleAssignee,
    runnerOnline: boolean,
    missingRepositories: string[],
  ): AssigneeView {
    return {
      id: member.id,
      name: member.name,
      teams: teams.map((team) => team.name),
      runnerOnline,
      missingRepositories,
    };
  }
}
