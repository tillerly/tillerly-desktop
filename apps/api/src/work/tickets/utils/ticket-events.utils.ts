import { Injectable } from '@nestjs/common';
import type { TicketStatus } from '../../work.types';

// How many tickets a write announces as `TicketStatusChanged`.
@Injectable()
export class TicketEventsUtils {
  // How many tickets a write announces as TicketStatusChanged: the ones it changed, when it set a
  // status; none when it changed something else.
  statusAnnounced(changed: number, status: TicketStatus | undefined): number {
    return status === undefined ? 0 : changed;
  }
}
