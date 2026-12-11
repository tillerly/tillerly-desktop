import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import { ErrorUtils } from '../common/utils/error.utils';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RunEventsService } from '../runs/dispatch/run-events.service';
import type { RunFinishedEvent } from '../runs/runs.interface';
import { RunsService } from '../runs/views/runs.service';
import { SessionStopsService } from '../work/stops/session-stops.service';

// A resolver's session that failed asks its member (D159): told by the dispatch once it
// recorded the end, so its Runner's failure and its kind are known; the kinds that do not ask — a
// cancel, an interruption — are the stops' table. The other actors keep what they do.
@Injectable()
export class SessionFailureListener implements OnModuleInit {
  private readonly logger = new Logger('SessionFailureListener');

  private readonly ended: Readonly<Record<ActorType, (event: RunFinishedEvent) => Promise<void>>> =
    {
      resolver: (event) => this.resolverEnded(event),
      triage: () => Promise.resolve(),
      planner: () => Promise.resolve(),
      publisher: () => Promise.resolve(),
    };

  constructor(
    private readonly events: RunEventsService,
    private readonly runs: RunsService,
    private readonly stops: SessionStopsService,
    private readonly optional: OptionalUtils,
    private readonly errors: ErrorUtils,
  ) {}

  onModuleInit(): void {
    this.events.onFinished((event) =>
      this.ended[event.actorType](event).catch((error: unknown) =>
        this.logger.error(
          `Run ${event.runId}: its member was not told why it failed: ${this.errors.messageOf(error)}`,
        ),
      ),
    );
  }

  // A failed session of a project, with its kind: its ticket is the one it worked on, else the one it
  // followed up, else the one it was started for.
  private async resolverEnded(event: RunFinishedEvent): Promise<void> {
    const failed = this.optional
      .itemsWhen(event.status === 'failed', [event])
      .flatMap((ended) =>
        this.optional
          .listOf(ended.projectId)
          .flatMap((projectId) =>
            this.optional
              .listOf(ended.failureKind)
              .map((failureKind) => ({ projectId, failureKind })),
          ),
      );
    for (const { projectId, failureKind } of failed) {
      await this.stops.failed({
        owner: event.owner,
        projectId,
        slot: event.slot,
        runId: event.runId,
        ticketKey: await this.ticketKeyOf(event),
        failureKind,
        error: event.error ?? '',
      });
    }
  }

  private async ticketKeyOf(event: RunFinishedEvent): Promise<string | null> {
    const run = await this.runs.get(event.owner, event.runId);
    return run.ticketKeys[0] ?? run.followUpTicketKey ?? run.targetTicketKey;
  }
}
