import { Injectable } from '@nestjs/common';
import type { PlanTicketType } from '../../../plans/plans.types';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { RunPlanWorkRepository } from '../../run-plan-work.repository';
import type { PlannableRun } from '../../runs.interface';
import type { TargetTicket } from '../../runs.types';
import type { ProjectSessionKind } from '../planning.interface';
import { ResolverTicketUtils } from '../utils/resolver-ticket.utils';

// A resolver's session on its project (D193): it implements its plan ticket, or follows up a ticket it
// holds — one with neither only follows its pull requests —, in its slot's worktrees beside the
// repository, and reads no errors.
@Injectable()
export class ResolverTargetStrategy implements ProjectSessionKind {
  readonly checkout = 'worktrees';

  constructor(
    private readonly planWork: RunPlanWorkRepository,
    private readonly resolverTickets: ResolverTicketUtils,
  ) {}

  ticket(run: PlannableRun): Promise<TargetTicket | null> {
    return this.resolverTickets.of({
      run,
      plannedTypeOf: (key) => this.typeOfHeld(run.owner, key),
    });
  }

  window(): Promise<string> {
    return Promise.resolve('');
  }

  // The kind of a ticket a resolver holds, for its branch: the one it was planned as. The others
  // (triaged bugs, tickets picked before the Builder was the only way) are bugs.
  private async typeOfHeld(tenant: OwnerRef, key: string): Promise<PlanTicketType> {
    return (await this.planWork.heldTicketKinds(tenant, key)).plannedType ?? 'bug';
  }
}
