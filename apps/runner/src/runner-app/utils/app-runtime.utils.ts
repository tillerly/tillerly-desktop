import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { RUN_AS_NODE_VALUE, RUN_AS_NODE_VARIABLE } from '../../service/service.constants';
import { APP_VARIABLES, PACKAGED_RUNNER } from '../runner-app.constants';
import type { AppStartFacts, RunnerProgram, ServiceChild } from '../runner-app.interface';

// What runs the Runner, as the application's main process sees it at its start.
// Started by tillerly-runner app, the Node and the path that command gave it; Tillerly Desktop
// installed, its own binary — run as Node, Electron's variable given to each Runner's command — on the
// Runner its asar holds. On Linux the service runs the AppImage with --runner-service, and its main
// process runs the Runner so, as its child, until it ends.
@Injectable()
export class AppRuntimeUtils {
  private readonly runners: Readonly<
    Record<`${boolean}`, (facts: AppStartFacts) => RunnerProgram>
  > = {
    true: (facts) => ({
      node: facts.execPath,
      script: join(facts.resourcesPath, PACKAGED_RUNNER.join('/')),
    }),
    false: (facts) => ({
      node: facts.environment[APP_VARIABLES.node] ?? '',
      script: facts.environment[APP_VARIABLES.script] ?? '',
    }),
  };

  runnerOf(facts: AppStartFacts): RunnerProgram {
    return this.runners[`${facts.packaged}`](facts);
  }

  // A service's program: the Runner's (--service) or the API's (api --service, D184), in the
  // variables the service was started with — those its file records, and what systemd and the
  // AppImage's own start add —, Electron's set to run as Node.
  serviceChildOf(facts: AppStartFacts, serviceArguments: readonly string[]): ServiceChild {
    const runner = this.runnerOf(facts);
    return {
      file: runner.node,
      args: [runner.script].concat(serviceArguments),
      env: Object.fromEntries(
        Object.entries(facts.environment)
          .filter((entry): entry is [string, string] => entry[1] !== undefined)
          .concat([[RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE]]),
      ),
    };
  }
}
