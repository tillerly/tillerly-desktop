import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { RunnerConnectionService } from './runner-connection.service';
import { RunnerHarnessesService } from '../harnesses/runner-harnesses.service';
import { RUNNER_REPORT_EVERY_MS } from './connection.constants';

// Every RUNNER_REPORT_EVERY_MS, while the API holds this Runner's stream: a report of the harnesses
// on its machine and the plan usage. It replaces the API's harness-usage loop,
// which read the CLI of the API's machine.
@Injectable()
export class RunnerReportsService {
  private running = false;

  constructor(
    private readonly connection: RunnerConnectionService,
    private readonly harnesses: RunnerHarnessesService,
  ) {}

  @Interval('runner-reports', RUNNER_REPORT_EVERY_MS)
  async report(): Promise<void> {
    if (this.running || !this.connection.isConnected()) {
      return;
    }
    this.running = true;
    try {
      await this.harnesses.sendReport();
      await this.harnesses.sendUsage();
    } finally {
      this.running = false;
    }
  }
}
