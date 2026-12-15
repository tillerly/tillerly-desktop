import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import {
  RUN_AS_NODE_VALUE,
  RUN_AS_NODE_VARIABLE,
  SERVICE_SCRIPTS,
} from '../../service/service.constants';
import type { ServiceIdentity } from '../../service/service.interface';
import type { AppStartFacts, RunnerProgram, ServiceChild } from '../runner-app.interface';

// What runs the Runner, as the application's main process sees it at its start (D200): its own
// binary, run as Node, on the Runner's bundle in the folder of its bundles — installed or started from
// the repository alike. On Linux the service runs the AppImage with --runner-service or
// --api-service, and its main process runs that service's script so, as its child, until it ends.
@Injectable()
export class AppRuntimeUtils {
  runnerOf(facts: AppStartFacts): RunnerProgram {
    return { node: facts.execPath, script: join(facts.bundleDir, SERVICE_SCRIPTS.runner) };
  }

  // A service's program: the Runner's (--service) or the API's supervisor (D184), in the variables the
  // service was started with — those its file records, and what systemd and the AppImage's own start
  // add —, Electron's set to run as Node.
  serviceChildOf(facts: AppStartFacts, identity: ServiceIdentity): ServiceChild {
    return {
      file: facts.execPath,
      args: [join(facts.bundleDir, identity.script)].concat(identity.arguments),
      env: Object.fromEntries(
        Object.entries(facts.environment)
          .filter((entry): entry is [string, string] => entry[1] !== undefined)
          .concat([[RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE]]),
      ),
    };
  }
}
