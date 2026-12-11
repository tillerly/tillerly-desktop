import { Inject, Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { DATA_DIR_VARIABLE, SERVICE_ENVIRONMENT } from '../service/service.constants';
import { LoginItemsRegistry } from './login/login-items.registry';
import { APP_BUNDLE, APP_ENVIRONMENT, APP_OPTIONS } from './runner-app.constants';
import type { LoginProgram } from './runner-app.interface';
import type { AppEnvironment, AppOptions } from './runner-app.types';

// The Runner app at its member's login and found again after Quit: its login agent and
// launchers, written at each of its starts and after an update, so that they follow the Node that runs it. They run
// tillerly-runner app with the Node and the path that ran it, and the variables a service records
// of the terminal it is installed from: where Node and the harness are found, the language, the
// data directory.
@Injectable()
export class AppLoginService {
  constructor(
    private readonly items: LoginItemsRegistry,
    private readonly optional: OptionalUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
    @Inject(APP_ENVIRONMENT) private readonly environment: AppEnvironment,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  write(): Promise<void> {
    return this.items.of(this.config.platform, this.options.packaged).write(this.program());
  }

  private program(): LoginProgram {
    const recorded = SERVICE_ENVIRONMENT.flatMap((name) =>
      this.optional.listOf(this.environment[name]).map((value): [string, string] => [name, value]),
    ).concat([[DATA_DIR_VARIABLE, this.config.dataDir]]);
    return {
      node: this.options.node,
      script: this.options.script,
      environment: Object.fromEntries(recorded),
      assetsDir: join(__dirname, APP_BUNDLE.assets),
    };
  }
}
