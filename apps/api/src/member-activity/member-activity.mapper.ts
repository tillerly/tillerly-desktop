import { Injectable } from '@nestjs/common';
import type { MemberFigure } from '../tenancy/tenancy.interface';
import type { MemberActivityFacts } from './member-activity.interface';
import type { MemberActivityView } from './member-activity.types';

@Injectable()
export class MemberActivityMapper {
  // One per member, in the members' order; a figure a read did not find for a member is 0.
  toViews(facts: MemberActivityFacts): MemberActivityView[] {
    return facts.members.map(({ id }) => ({
      memberId: id,
      runner: facts.runners.get(id) ?? null,
      enabledProjects: this.figureOf(facts.enabledProjects, id),
      activeBuilderTickets: this.figureOf(facts.activeBuilderTickets, id),
      costLast7DaysUsd: this.figureOf(facts.costsLast7Days, id),
    }));
  }

  private figureOf(figures: readonly MemberFigure[], memberId: string): number {
    return figures
      .filter((figure) => figure.memberId === memberId)
      .reduce((sum, figure) => sum + figure.value, 0);
  }
}
