import { Injectable } from '@nestjs/common';
import type { TrackerSprint } from '../trackers.types';

// The sprints of a ticket, whichever tracker plans them.
@Injectable()
export class TrackerSprintsUtils {
  // The sprint a ticket is in now: its active sprint, else the next one it is planned in, else the
  // last one it was in (a done ticket, or one back in the backlog).
  currentSprintOf(sprints: TrackerSprint[]): TrackerSprint | null {
    const byId = [...sprints].sort((a, b) => a.id - b.id);
    return (
      byId.find((sprint) => sprint.state === 'active') ??
      byId.find((sprint) => sprint.state === 'future') ??
      byId.at(-1) ??
      null
    );
  }
}
