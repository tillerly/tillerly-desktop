import { Inject, Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { ProcessUtils } from '../../common/utils/process.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import {
  DATA_DIR_VARIABLE,
  RUN_AS_NODE_VALUE,
  RUN_AS_NODE_VARIABLE,
  SERVICE_SCRIPTS,
} from '../../service/service.constants';
import { APP_ENVIRONMENT, APP_OPTIONS, CHILD_VARIABLES, SAID_LINES } from '../runner-app.constants';
import type { PairingRun, RunnerProgram } from '../runner-app.interface';
import type { AppEnvironment, AppOptions } from '../runner-app.types';
import { RunnerCli } from './runner-cli.port';

// The Runner's command run by the application's own binary as Node on the Runner's bundle — or the
// Runner the end-to-end tests stand in (TestRunnerUtils) —, never a shell: the arguments are an
// array. It gets an environment built from the application's
// (CHILD_VARIABLES) and its data directory; what it said when it ended is its last lines.
@Injectable()
export class NodeRunnerCli extends RunnerCli {
  private readonly program: RunnerProgram;

  constructor(
    private readonly processes: ProcessUtils,
    @Inject(APP_OPTIONS) options: AppOptions,
    @Inject(APP_ENVIRONMENT) private readonly appEnvironment: AppEnvironment,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    super();
    this.program = options.testRunner ?? {
      node: options.node,
      script: join(options.bundleDir, SERVICE_SCRIPTS.runner),
    };
  }

  pair(url: string): PairingRun {
    const child = this.processes.spawnGroup(
      this.program.node,
      [this.program.script, '--url', url, '--no-browser'],
      { env: this.environment() },
    );
    const output: string[] = [];
    const keep = (chunk: Buffer) => {
      output.push(chunk.toString('utf8'));
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    return {
      ended: this.processes
        .exitOf(child)
        .then((exit) => ({ ok: exit.code === 0, said: this.lastLines(output.join('')) })),
      stop: () => this.processes.stopGroup(child),
    };
  }

  // The variables of the app's environment the Runner gets, its data directory, and Electron's run as
  // Node: the Runner's binary is the application's own.
  private environment(): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(this.appEnvironment)
        .filter(([name]) => CHILD_VARIABLES.has(name))
        .concat([
          [DATA_DIR_VARIABLE, this.config.dataDir],
          [RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE],
        ]),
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
