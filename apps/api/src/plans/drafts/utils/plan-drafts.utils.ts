import { Injectable } from '@nestjs/common';
import { TRACKER_FIELDS } from '../drafts.constants';
import type { DependencyFacts, PublishedChange } from '../drafts.interface';

// The rules of a ticket draft: whether its blockers break the blocking chain
// (`dependencyProblem`) and whether a save changed a published ticket (`publishedTicketChanged`).
@Injectable()
export class PlanDraftsUtils {
  // A ticket can only wait for tickets worked before it, so the T<N> order is the blocking chain.
  dependencyProblem({ ticketId, position, blockers }: DependencyFacts): string | null {
    if (ticketId && blockers.some((blocker) => blocker.id === ticketId)) {
      return 'a ticket cannot block itself';
    }
    return blockers.some((blocker) => blocker.position >= position)
      ? 'a ticket can only be blocked by tickets before it: keep its blockers earlier in the order'
      : null;
  }

  // Whether an edit changes what Jira shows of a published ticket: its summary (which holds T<N>), its
  // description, points, priority or blocking links.
  publishedTicketChanged({ before, after }: PublishedChange): boolean {
    const sameBlockers =
      before.blockedBy.length === after.blockedBy.length &&
      before.blockedBy.every((id) => after.blockedBy.includes(id));
    return !sameBlockers || TRACKER_FIELDS.some((field) => before[field] !== after[field]);
  }
}
