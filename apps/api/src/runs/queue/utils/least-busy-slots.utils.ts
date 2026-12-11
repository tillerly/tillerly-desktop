import { Injectable } from '@nestjs/common';
import type { SlotLoad } from '../queue.interface';

// The resolvers of a member new work goes to (D58): each the least busy at its turn — by its
// sessions queued or running, and the work given before it — resolver 1 first on a tie.
@Injectable()
export class LeastBusySlotsUtils {
  pick(slots: readonly number[], load: readonly SlotLoad[], count: number): number[] {
    const busy = new Map(load.map((entry) => [entry.slot, entry.count]));
    const countOf = (slot: number): number => busy.get(slot) ?? 0;
    return Array.from({ length: count }, () => {
      const slot = slots.reduce(
        (best, candidate) => (countOf(candidate) < countOf(best) ? candidate : best),
        1,
      );
      busy.set(slot, countOf(slot) + 1);
      return slot;
    });
  }
}
