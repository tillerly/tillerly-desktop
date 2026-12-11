import { Injectable } from '@nestjs/common';

// How many of an actor's instances run for a member (D58, D72): read by the dashboard's view of the
// actors and by the queue, so that the two never disagree.
@Injectable()
export class ResolverSlotsUtils {
  // The member's own number, as many as the organization allows when they set none, never more.
  slotsOf(maximum: number, own: number | null): number {
    return Math.min(own ?? maximum, maximum);
  }
}
