import { Inject, Injectable } from '@nestjs/common';
import { ProcessUtils } from '../../common/utils/process.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import {
  DATA_DIR_VARIABLE,
  RUN_AS_NODE_VALUE,
  RUN_AS_NODE_VARIABLE,
} from '../../service/service.constants';
import { APP_ENVIRONMENT, APP_OPTIONS, CHILD_VARIABLES, SAID_LINES } from '../runner-app.constants';
import type { CommandResult, PairingRun } from '../runner-app.interface';
import type { AppEnvironment, AppOptions } from '../runner-app.types';
import { RunnerCli } from './runner-cli.port';

// The Runner's command run by the Node that ran tillerly-runner app, or the application's own binary as
// Node, never a shell: the arguments are
// an array. Every command gets an environment built from the app's (CHILD_VARIABLES) and its data
// directory; env --set's values are
// given only to the command that records them, and never said back: what a command said is its last
// lines, which name variables, never a value (ServiceReportUtils).
@Injectable()
export class NodeRunnerCli extends RunnerCli {
  constructor(
    private readonly processes: ProcessUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
    @Inject(APP_ENVIRONMENT) private readonly appEnvironment: AppEnvironment,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    super();
  }

  async run(
    args: readonly string[],
    given: Readonly<Record<string, string>>,
    timeoutMs: number,
  ): Promise<CommandResult> {
    const result = await this.processes.execFile({
      file: this.options.node,
      args: [this.options.script].concat(args),
      env: this.environment(given),
      timeoutMs,
    });
    return { ok: result.code === 0, said: this.lastLines(`${result.stdout}\n${result.stderr}`) };
  }

  async printed(args: readonly string[], timeoutMs: number): Promise<string> {
    const result = await this.processes.execFile({
      file: this.options.node,
      args: [this.options.script].concat(args),
      env: this.environment({}),
      timeoutMs,
    });
    return result.stdout;
  }

  pair(url: string): PairingRun {
    const child = this.processes.spawnGroup(
      this.options.node,
      [this.options.script, '--url', url, '--no-browser'],
      { env: this.environment({}) },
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

  // The variables of the app's environment its commands get, its data directory, Electron's run as
  // Node — installed, the Runner's binary is the application's own; npm's Node ignores it —, and
  // those given.
  private environment(given: Readonly<Record<string, string>>): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(this.appEnvironment)
        .filter(([name]) => CHILD_VARIABLES.has(name))
        .concat([
          [DATA_DIR_VARIABLE, this.config.dataDir],
          [RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE],
        ])
        .concat(Object.entries(given)),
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
