import { Injectable } from '@nestjs/common';
import { RUN_DESTINATIONS_MAX } from '../../protocol/sandbox/sandbox.constants';
import type {
  Destination,
  DestinationRefusal,
  SandboxMode,
  SandboxReport,
} from '../../protocol/sandbox/sandbox.types';
import { DESTINATIONS_HELD_MAX, OTHER_DESTINATIONS_COUNTED_MAX } from '../egress.constants';
import type { DestinationBook, DestinationTally, DestinationVisit } from '../egress.interface';

// The destinations of a session (D133): counted while it runs, never what was sent; reported at
// its end, the refused first, then by connections, at most RUN_DESTINATIONS_MAX, the others counted.
@Injectable()
export class DestinationsUtils {
  bookOf(): DestinationBook {
    return { held: new Map(), others: new Set() };
  }

  // A connection asked for: added to its destination, or a new one while the book holds fewer than
  // DESTINATIONS_HELD_MAX, else only counted. A destination once refused stays refused.
  record(book: DestinationBook, visit: DestinationVisit): void {
    const key = `${visit.host}:${visit.port}`;
    const tally = book.held.get(key);
    if (tally) {
      tally.connections += 1;
      tally.lastAt = visit.at;
      tally.refused = tally.refused ?? visit.refused;
      return;
    }
    if (book.held.size < DESTINATIONS_HELD_MAX) {
      book.held.set(key, this.tallyOf(visit));
      return;
    }
    if (book.others.size < OTHER_DESTINATIONS_COUNTED_MAX) {
      book.others.add(key);
    }
  }

  reportOf(book: DestinationBook, mode: SandboxMode): SandboxReport {
    const ranked = Array.from(book.held.values()).sort((a, b) => this.rank(a, b));
    return {
      mode,
      destinations: ranked.slice(0, RUN_DESTINATIONS_MAX).map((tally) => this.destinationOf(tally)),
      otherDestinations: Math.max(0, ranked.length - RUN_DESTINATIONS_MAX) + book.others.size,
    };
  }

  private tallyOf(visit: DestinationVisit): DestinationTally {
    return {
      host: visit.host,
      port: visit.port,
      connections: 1,
      firstAt: visit.at,
      lastAt: visit.at,
      refused: visit.refused,
    };
  }

  private destinationOf(tally: DestinationTally): Destination {
    return {
      host: tally.host,
      port: tally.port,
      connections: tally.connections,
      firstAt: tally.firstAt.toISOString(),
      lastAt: tally.lastAt.toISOString(),
      refused: tally.refused,
    };
  }

  // The refused first, then the most connected, then by host and port.
  private rank(a: DestinationTally, b: DestinationTally): number {
    return (
      this.refusedFirst(a.refused) - this.refusedFirst(b.refused) ||
      b.connections - a.connections ||
      a.host.localeCompare(b.host) ||
      a.port - b.port
    );
  }

  private refusedFirst(refused: DestinationRefusal | null): number {
    return refused === null ? 1 : 0;
  }
}
