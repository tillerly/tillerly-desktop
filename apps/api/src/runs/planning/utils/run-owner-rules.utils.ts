import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import { OWNER_IN_NO_TEAM } from '../planning.constants';
import type { Blocked, RunOwnerFacts } from '../planning.interface';
import { BlockedUtils } from './blocked.utils';

// Whose a session is, before anything of it is prepared, in the order it is told: a session of a plan
// no longer its member's — queued by its former owner as a Reassign moved the plan — has nothing
// left to do, and is dropped, whether or not its member is in a team; a member of an organization
// in no team runs nothing (D51), and their session waits — a person in their own tenant, which has no
// team, runs theirs.
@Injectable()
export class RunOwnerRulesUtils {
  constructor(private readonly blocked: BlockedUtils) {}

  private readonly rules: readonly Rule<RunOwnerFacts, Blocked>[] = [
    {
      holds: ({ run }) => run.planOwnerId === null || run.planOwnerId === run.owner.memberId,
      refusal: ({ run }) =>
        this.blocked.of(
          `"${run.plan?.title ?? run.planTicket?.planTitle}" was reassigned to another member: this session of ${run.ownerName}'s has nothing left to do`,
          true,
        ),
    },
    {
      holds: ({ teamRuleHolds }) => teamRuleHolds,
      refusal: () => this.blocked.of(OWNER_IN_NO_TEAM),
    },
  ];

  blockerOf(facts: RunOwnerFacts): Blocked | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
