import { Inject, Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { ProcessUtils } from '../../common/utils/process.utils';
import { JsonUtils } from '../../common/utils/json.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import type { ApiServiceReport, ApiStep } from '../../service/api/api-service.types';
import { apiServiceReportSchema } from '../../service/api/api-service.validators';
import { DATA_DIR_VARIABLE } from '../../service/service.constants';
import type { ServiceReport } from '../../service/service.types';
import { serviceReportSchema } from '../../service/service.validators';
import { ServiceCommandsNotRead, TestRunnerNotNamed } from '../runner-app.errors';
import {
  APP_ENVIRONMENT,
  APP_OPTIONS,
  CHILD_VARIABLES,
  SAID_LINES,
  TEST_RUNNER_COMMANDS,
} from '../runner-app.constants';
import type { CommandResult, RunnerProgram, RunnerServiceRequest } from '../runner-app.interface';
import type { AppEnvironment, AppOptions } from '../runner-app.types';
import { ServiceCommands } from './service-commands.port';

// The services of the Runner the end-to-end tests stand in (TestRunnerUtils, D200): its own commands —
// `service …` and `api …`, their reports a line of JSON — run by its Node, never a shell, so that a
// test touches neither launchd nor systemd. Chosen only when the application is not installed and the
// tests name that Runner (the module's factory); the values set are given to the command in its
// environment, never in its arguments.
@Injectable()
export class CommandServiceCommands extends ServiceCommands {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly json: JsonUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
    @Inject(APP_ENVIRONMENT) private readonly appEnvironment: AppEnvironment,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    super();
  }

  runner(request: RunnerServiceRequest): Promise<CommandResult> {
    const args = Array.of<string>(TEST_RUNNER_COMMANDS.service, request.command)
      .concat(request.set.flatMap((variable) => [TEST_RUNNER_COMMANDS.set, variable.name]))
      .concat(request.unset.flatMap((name) => [TEST_RUNNER_COMMANDS.unset, name]));
    const given = request.set.map((variable): [string, string] => [variable.name, variable.value]);
    return this.ran(args, given);
  }

  runnerReport(): Promise<ServiceReport> {
    return this.reportOf(
      [TEST_RUNNER_COMMANDS.service, TEST_RUNNER_COMMANDS.status, TEST_RUNNER_COMMANDS.json],
      (text) => this.json.parseText({ text, schema: serviceReportSchema }),
    );
  }

  api(step: ApiStep): Promise<CommandResult> {
    return this.ran([TEST_RUNNER_COMMANDS.api, step], []);
  }

  apiReport(): Promise<ApiServiceReport> {
    return this.reportOf(
      [TEST_RUNNER_COMMANDS.api, TEST_RUNNER_COMMANDS.status, TEST_RUNNER_COMMANDS.json],
      (text) => this.json.parseText({ text, schema: apiServiceReportSchema }),
    );
  }

  private async ran(
    args: readonly string[],
    given: readonly [string, string][],
  ): Promise<CommandResult> {
    const program = this.program();
    const result = await this.processes.execFile({
      file: program.node,
      args: [program.script].concat(args),
      env: this.environment(given),
    });
    return { ok: result.code === 0, said: this.lastLines(`${result.stdout}\n${result.stderr}`) };
  }

  // A report: the last line of what the command printed on its standard output, read by its schema.
  private async reportOf<Report>(
    args: readonly string[],
    read: (text: string | null) => Report | null,
  ): Promise<Report> {
    const program = this.program();
    const result = await this.processes.execFile({
      file: program.node,
      args: [program.script].concat(args),
      env: this.environment([]),
    });
    const report = read(result.stdout.trim().split('\n').at(-1) ?? null);
    return report ?? Promise.reject(new ServiceCommandsNotRead(args.join(' ')));
  }

  // The test Runner's program: the module chooses this adapter only when the tests name one.
  private program(): RunnerProgram {
    return assertFound(this.options.testRunner, () => new TestRunnerNotNamed());
  }

  private environment(given: readonly [string, string][]): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(this.appEnvironment)
        .filter(
          (entry): entry is [string, string] =>
            CHILD_VARIABLES.has(entry[0]) && entry[1] !== undefined,
        )
        .concat([[DATA_DIR_VARIABLE, this.config.dataDir]])
        .concat(given),
    );
  }

  private lastLines(text: string): string {
    return text
      .split('\n')
      .map((line) => line.trimEnd())
      .filter((line) => line !== '')
      .slice(-SAID_LINES)
      .join('\n');
  }
}
