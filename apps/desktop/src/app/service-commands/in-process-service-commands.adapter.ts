import { Inject, Injectable } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import { RUNNER_CONFIG, RUNNER_HOST } from '../../config/config.constants';
import type { RunnerConfig, RunnerHost } from '../../config/config.interface';
import { ApiCommandsService } from '../../service/api/api-commands.service';
import type { ApiServiceReport, ApiStep } from '../../service/api/api-service.types';
import {
  DATA_DIR_VARIABLE,
  RUN_AS_NODE_VALUE,
  RUN_AS_NODE_VARIABLE,
} from '../../service/service.constants';
import { ServiceCommandsService } from '../../service/service-commands.service';
import type { ServiceReport } from '../../service/service.types';
import { APP_ENVIRONMENT, CHILD_VARIABLES, SAID_LINES } from '../runner-app.constants';
import type {
  CommandResult,
  EnvironmentVariable,
  RunnerServiceRequest,
} from '../runner-app.interface';
import type { AppEnvironment } from '../runner-app.types';
import { ServiceCommands } from './service-commands.port';

// The services' commands run in the main process (D200). A command writes a service from the
// variables it is given, never from the whole of the application's environment: a few of the
// application's own (CHILD_VARIABLES), its data directory, Electron's run as Node — which the
// service records, its program being this binary —, and the values of the variables it sets. What
// a command said is its last lines, a refusal its message: they name variables, never a value.
@Injectable()
export class InProcessServiceCommands extends ServiceCommands {
  // What a command answered: its lines when it did it, its refusal's words when it was refused.
  private readonly answers: Readonly<Record<`${boolean}`, (said: string) => CommandResult>> = {
    true: (said) => ({ ok: true, said }),
    false: (said) => ({ ok: false, said }),
  };

  constructor(
    private readonly services: ServiceCommandsService,
    private readonly apis: ApiCommandsService,
    private readonly errors: ErrorUtils,
    @Inject(APP_ENVIRONMENT) private readonly appEnvironment: AppEnvironment,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
  ) {
    super();
  }

  runner(request: RunnerServiceRequest): Promise<CommandResult> {
    return this.answered(() =>
      this.services.run({
        command: request.command,
        set: request.set.map((variable) => variable.name),
        unset: request.unset,
        host: this.hostWith(request.set),
      }),
    );
  }

  runnerReport(): Promise<ServiceReport> {
    return this.services.report();
  }

  api(step: ApiStep): Promise<CommandResult> {
    return this.answered(() => this.apis.run(step, this.hostWith([])));
  }

  apiReport(): Promise<ApiServiceReport> {
    return this.apis.report();
  }

  private answered(command: () => Promise<string[]>): Promise<CommandResult> {
    return command().then(
      (lines) => this.answers.true(this.lastLines(lines)),
      (error: unknown) => this.answers.false(this.errors.messageOf(error)),
    );
  }

  // The host a command writes its service from: this process, with the variables it sets.
  private hostWith(set: readonly EnvironmentVariable[]): RunnerHost {
    return {
      platform: this.host.platform,
      homeDir: this.host.homeDir,
      uid: this.host.uid,
      user: this.host.user,
      node: this.host.node,
      bundleDir: this.host.bundleDir,
      environment: this.environmentOf(set),
    };
  }

  private environmentOf(set: readonly EnvironmentVariable[]): Record<string, string> {
    return Object.fromEntries(
      Object.entries(this.appEnvironment)
        .filter(
          (entry): entry is [string, string] =>
            CHILD_VARIABLES.has(entry[0]) && entry[1] !== undefined,
        )
        .concat([
          [DATA_DIR_VARIABLE, this.config.dataDir],
          [RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE],
        ])
        .concat(set.map((variable): [string, string] => [variable.name, variable.value])),
    );
  }

  private lastLines(lines: readonly string[]): string {
    return lines
      .map((line) => line.trimEnd())
      .filter((line) => line !== '')
      .slice(-SAID_LINES)
      .join('\n');
  }
}
