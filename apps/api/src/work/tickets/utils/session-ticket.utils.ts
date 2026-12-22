import { Injectable } from '@nestjs/common';
import type { SessionTicketFacts } from '../../work.interface';
import type { TicketStatus } from '../../work.types';

// What a session leaves a ticket it has not finished, the likeliest first: under work, or waiting for
// its member. One it finished moves on by itself — its pull request followed — once the session left it.
const LEFT_UNFINISHED: readonly TicketStatus[] = ['in_progress', 'needs_human'];

// The ticket a resolver's session is on: of those it worked on, the one it left in progress, else
// waiting for its member, else the last one changed; with none it claimed, the one it was started for.
// A failed session's help request (SessionStopsService) and a Permission request both name it.
@Injectable()
export class SessionTicketUtils {
  keyOf({ worked, startedFor }: SessionTicketFacts): string | null {
    const lastFirst = worked.toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    const left = LEFT_UNFINISHED.map((status) =>
      lastFirst.find((ticket) => ticket.status === status),
    ).find((ticket) => ticket !== undefined);
    return (left ?? lastFirst.at(0))?.key ?? startedFor;
  }
}
