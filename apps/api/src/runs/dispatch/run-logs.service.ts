import { Injectable } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import { RunLogRepository } from '../run-log.repository';
import { RunLogWriter } from './run-log.writer';

// Opens the log of a run: the writer keeps its order while the harness prints.
@Injectable()
export class RunLogsService {
  constructor(
    private readonly logs: RunLogRepository,
    private readonly errors: ErrorUtils,
  ) {}

  open(runId: string): RunLogWriter {
    return new RunLogWriter(this.logs, this.errors, runId);
  }

  // The log of a run an earlier process of the service started: its next lines follow the last one
  // stored.
  reopen(runId: string): RunLogWriter {
    return new RunLogWriter(this.logs, this.errors, runId, this.logs.lastSeq(runId));
  }
}
