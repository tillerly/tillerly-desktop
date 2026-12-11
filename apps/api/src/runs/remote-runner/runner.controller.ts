import { Body, Controller, Get, HttpCode, Param, Post, Sse, UseGuards } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SignedInByToken } from '../../members/signed-in-by-token.decorator';
import { CurrentRunnerOf } from '../../runners/current-runner.decorator';
import { RunnerTokenGuard } from '../../runners/runner-token.guard';
import type { PairedRunnerRef } from '../../runners/runners.interface';
import { HarnessUsageService } from '../../harnesses/harness-usage.service';
import { HarnessesService } from '../../harnesses/harnesses.service';
import { ProjectScansService } from '../../projects/project-scans.service';
import { RemoteRunner } from './remote-runner.adapter';
import { RunFollowersService } from './run-followers.service';
import { RunnerConfigurationService } from './runner-configuration.service';
import type { RunnerStreamEvent } from './remote-runner.interface';
import type {
  RunnerConfiguration,
  RunnerHarnessesBody,
  RunnerHelloBody,
  RunnerInitBody,
  RunnerLogsBody,
  RunnerResultBody,
  RunnerScanBody,
  RunnerUsageBody,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import {
  runnerHarnessesBodySchema,
  runnerHelloBodySchema,
  runnerInitBodySchema,
  runnerLogsBodySchema,
  runnerResultBodySchema,
  runnerScanBodySchema,
  runnerUsageBodySchema,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import {
  RUNNER_PATH,
  RUNNER_ROUTES,
  RUN_REPORTS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';

// A Runner's side of the API, under /api/runner. The local access policy admits only a request with a
// Bearer here (common/local-access.ts), and RunnerTokenGuard the token of a paired Runner not revoked,
// whose person every route acts for (D175): a run's reports for the member whose run it is, a scan for
// the member in the tenant that asked it, the harnesses and the usage for the person. The GET of the stream writes nothing: taking a job, and every
// report, is a POST. Pairing, the one route without a token, is RunnerPairingController's. A run's
// reports go to the runs this process follows (RunFollowersService); a scan, the harnesses and the
// usage the Runner read go to the modules that record them.
@Controller(RUNNER_PATH)
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
export class RunnerController {
  constructor(
    private readonly runner: RemoteRunner,
    private readonly followers: RunFollowersService,
    private readonly configurations: RunnerConfigurationService,
    private readonly scans: ProjectScansService,
    private readonly harnessReports: HarnessesService,
    private readonly usageReadings: HarnessUsageService,
  ) {}

  @Sse(RUNNER_ROUTES.events)
  events(@CurrentRunnerOf() runner: PairedRunnerRef): Observable<RunnerStreamEvent> {
    return this.runner.open(runner);
  }

  @Get(RUNNER_ROUTES.configuration)
  configuration(@CurrentRunnerOf() runner: PairedRunnerRef): Promise<RunnerConfiguration> {
    return this.configurations.of(runner);
  }

  @Post(RUNNER_ROUTES.hello)
  @HttpCode(204)
  hello(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Body(new ZodValidationPipe(runnerHelloBodySchema)) body: RunnerHelloBody,
  ): Promise<void> {
    return this.runner.hello(runner, body);
  }

  @Post(RUNNER_ROUTES.harnesses)
  @HttpCode(204)
  harnesses(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Body(new ZodValidationPipe(runnerHarnessesBodySchema)) body: RunnerHarnessesBody,
  ): Promise<void> {
    return this.harnessReports.recordReports(runner.userId, {
      reports: body.harnesses,
      askedAt: body.askedAt,
      machine: runner.name,
    });
  }

  @Post(RUNNER_ROUTES.scan)
  @HttpCode(204)
  scan(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Body(new ZodValidationPipe(runnerScanBodySchema)) body: RunnerScanBody,
  ): Promise<void> {
    return this.scans.reported(runner, body);
  }

  @Post(RUNNER_ROUTES.usage)
  @HttpCode(204)
  usage(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Body(new ZodValidationPipe(runnerUsageBodySchema)) body: RunnerUsageBody,
  ): Promise<void> {
    return this.usageReadings.record(runner.userId, body);
  }

  @Post(`${RUNNER_ROUTES.runs}/:id/${RUN_REPORTS.accepted}`)
  @HttpCode(204)
  accepted(@CurrentRunnerOf() runner: PairedRunnerRef, @Param('id') id: string): void {
    this.followers.accepted(runner, id);
  }

  @Post(`${RUNNER_ROUTES.runs}/:id/${RUN_REPORTS.logs}`)
  @HttpCode(204)
  logs(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(runnerLogsBodySchema)) body: RunnerLogsBody,
  ): Promise<void> {
    return this.followers.logs(runner, id, body);
  }

  @Post(`${RUNNER_ROUTES.runs}/:id/${RUN_REPORTS.init}`)
  @HttpCode(204)
  init(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(runnerInitBodySchema)) body: RunnerInitBody,
  ): void {
    this.followers.init(runner, id, body);
  }

  @Post(`${RUNNER_ROUTES.runs}/:id/${RUN_REPORTS.result}`)
  @HttpCode(204)
  result(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(runnerResultBodySchema)) body: RunnerResultBody,
  ): void {
    this.followers.result(runner, id, body);
  }
}
