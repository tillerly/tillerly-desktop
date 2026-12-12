import { Injectable } from '@nestjs/common';
import type { StoredDomainEvent } from '../../domain-events/domain-events.interface';
import type { DomainEventName } from '../../domain-events/domain-events.types';
import { TIMELINE_EVENTS } from '../builder.constants';
import type { TimelineEvent } from '../builder.types';

// `BuilderTimelineUtils`: whether a Builder ticket's timeline shows an event (`shown`, which types
// it a `TimelineEvent`), and the state it names — the member it was reassigned to for
// `OwnerChanged`.
@Injectable()
export class BuilderTimelineUtils {
  // Whether the timeline shows an event: its name is one TIMELINE_EVENTS lists, which the outbox's
  // read already asked for — the check is what types the event as one of them.
  shown(stored: StoredDomainEvent): stored is StoredDomainEvent<TimelineEvent> {
    const names: readonly DomainEventName[] = TIMELINE_EVENTS;
    return names.includes(stored.event.name);
  }

  // The state an event names, for a line of the timeline: a run's or a ticket's status, a build's
  // folded state, the member a ticket was reassigned to; none for the events of a plan or a commit.
  stateOf(event: TimelineEvent): string | null {
    switch (event.name) {
      case 'RunQueued':
      case 'RunStarted':
      case 'RunFinished':
      case 'TicketStatusChanged':
        return event.payload.status;
      case 'BuildChanged':
        return event.payload.state;
      case 'OwnerChanged':
        return event.payload.to.name;
      case 'ImplementationRequested':
      case 'PlanPublished':
      case 'PlanPublishFailed':
      case 'HeadCommitChanged':
        return null;
      default: {
        const unknown: never = event;
        return unknown;
      }
    }
  }
}
