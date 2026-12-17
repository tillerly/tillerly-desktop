import { Injectable } from '@nestjs/common';
import type { TicketStatus } from '../../work.types';
import type { FailedTicketFacts } from '../stops.interface';

// What a session leaves a ticket it did not finish, the likeliest first: under work, or waiting for its
// member. One it finished moves on by itself — its pull request followed — after the session left it.
const LEFT_UNFINISHED: readonly TicketStatus[] = ['in_progress', 'needs_human'];

// The ticket a failed resolver session asks its member about. A session may have worked on several,
// one after the other: the one it left in progress, else waiting for its member, else the last one
// changed; with none it claimed, the one it was started for.
@Injectable()
export class FailedTicketUtils {
  keyOf({ worked, startedFor }: FailedTicketFacts): string | null {
    const lastFirst = worked.toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    const left = LEFT_UNFINISHED.map((status) =>
      lastFirst.find((ticket) => ticket.status === status),
    ).find((ticket) => ticket !== undefined);
    return (left ?? lastFirst.at(0))?.key ?? startedFor;
  }
}
