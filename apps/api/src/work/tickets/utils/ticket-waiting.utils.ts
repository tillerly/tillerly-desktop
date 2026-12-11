import { Injectable } from '@nestjs/common';
import { WAITS_FOR_AN_ANSWER } from '../../work.constants';
import type { TicketWaiting } from '../../work.interface';
import type { TicketStatus } from '../../work.types';

// What a write that sets a ticket's status writes beside it: since when the ticket waits for an
// answer on its ticket. Every statement that writes a status goes through it, so the answer listener
// reads the moment the question was asked, not the end of the session that asked it.
@Injectable()
export class TicketWaitingUtils {
  waitingOf(status: TicketStatus, now = new Date()): TicketWaiting {
    return { waitingSince: WAITS_FOR_AN_ANSWER[status] ? now : null };
  }

  // A patch that sets no status leaves it as it is.
  patchOf(status: TicketStatus | undefined): Partial<TicketWaiting> {
    return status === undefined ? {} : this.waitingOf(status);
  }
}
