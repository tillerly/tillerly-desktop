import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ErrorUtils } from '../common/utils/error.utils';
import { LocalRunner } from '../sessions/local-runner.service';
import { RunnerConnectionService } from './runner-connection.service';
import { RUN_FILES_SWEEP_MS } from './connection.constants';

// Removes, every RUN_FILES_SWEEP_MS, the files of the runs this Runner does not hold: the settings
// and the MCP config a job writes under <dataDir>/runs/<id>, with its credentials and run token, which
// a Runner killed with kill -9 left behind. Only while the API holds this Runner's stream: a second
// Runner on the same data directory, refused, never removes the files of the sessions the first one
// runs.
@Injectable()
export class RunFilesSweepService {
  private readonly logger = new Logger('Runner');
  private running = false;

  constructor(
    private readonly connection: RunnerConnectionService,
    private readonly runner: LocalRunner,
    private readonly errors: ErrorUtils,
  ) {}

  @Interval('run-files-sweep', RUN_FILES_SWEEP_MS)
  async sweep(): Promise<void> {
    if (this.running || !this.connection.isConnected()) {
      return;
    }
    this.running = true;
    try {
      const removed = await this.runner.removeFilesNotHeld();
      removed.forEach((runId) => this.logger.log(`Removed the files run ${runId} left behind`));
    } catch (error) {
      this.logger.warn(`run-files-sweep: ${this.errors.messageOf(error)}`);
    } finally {
      this.running = false;
    }
  }
}
