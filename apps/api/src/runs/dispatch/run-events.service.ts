import { Injectable, Logger } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import type { RunFinishedEvent, RunStartedEvent } from '../runs.interface';
import type { RunFinishedListener, RunStartedListener } from '../runs.types';

// Lets other modules react to the start and the end of a run (the plans record what a planner's
// conversation started with, and the planner's answer) without the runs module depending on them. A
// listener that fails does not fail the run.
@Injectable()
export class RunEventsService {
  private readonly logger = new Logger('RunEventsService');
  private readonly startedListeners: RunStartedListener[] = [];
  private readonly listeners: RunFinishedListener[] = [];

  constructor(private readonly errors: ErrorUtils) {}

  onStarted(listener: RunStartedListener): void {
    this.startedListeners.push(listener);
  }

  onFinished(listener: RunFinishedListener): void {
    this.listeners.push(listener);
  }

  async emitStarted(event: RunStartedEvent): Promise<void> {
    for (const listener of this.startedListeners) {
      await listener(event).catch((error: unknown) =>
        this.logFailure(event.runId, this.errors.messageOf(error)),
      );
    }
  }

  async emitFinished(event: RunFinishedEvent): Promise<void> {
    for (const listener of this.listeners) {
      await listener(event).catch((error: unknown) =>
        this.logFailure(event.runId, this.errors.messageOf(error)),
      );
    }
  }

  private logFailure(runId: string, message: string): void {
    this.logger.error(`A listener failed on run ${runId}: ${message}`);
  }
}
