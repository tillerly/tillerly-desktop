import { Injectable } from '@nestjs/common';
import type { PlanRecord } from '../../plans/plans.interface';
import type { TicketRecord } from '../../work/work.interface';
import type { PlanOpenWork } from '../reassign.interface';
import type { ReassignMovesView } from '../reassign.types';

// What of a plan's open work a Reassign reads: the keys it is found by, what moves, and whether a
// session of it is running, which refuses the Reassign.
@Injectable()
export class OpenWorkUtils {
  // Its published tickets' keys: its Builder tickets', its resolvers' tickets', its human actions'.
  keysOf(plan: PlanRecord): string[] {
    return plan.tickets.flatMap((ticket) => (ticket.ticketKey ? [ticket.ticketKey] : []));
  }

  // The keys of its resolvers' tickets that move: their sessions move with them.
  movingKeysOf(tickets: readonly TicketRecord[]): string[] {
    return tickets.map((ticket) => ticket.key);
  }

  movesOf(work: PlanOpenWork): ReassignMovesView {
    return {
      builderTickets: work.builderTickets.length,
      deliveryTickets: work.deliveryTickets.length,
      humanActions: work.humanActions.length,
      queuedSessions: work.runs.filter((run) => run.status === 'queued').length,
    };
  }

  running(work: PlanOpenWork): boolean {
    return work.runs.some((run) => run.status === 'running');
  }
}
