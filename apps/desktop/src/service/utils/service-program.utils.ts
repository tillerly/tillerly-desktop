import { Inject, Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunnerHost } from '../../config/config.interface';
import {
  APPIMAGE_VARIABLE,
  NO_DISPLAY_FLAG,
  RUN_AS_NODE_VARIABLE,
  SERVICE_IDENTITY,
} from '../service.constants';
import type { ServiceIdentity, ServiceRuntime } from '../service.interface';

// What a service runs, by the application that writes it (D200): its own binary as Node on the
// service's script in its bundles — the Runner's, given --service, or the API's supervisor —,
// Electron's variable recorded with it; or, from an AppImage, the AppImage itself with the service's
// flag (--runner-service, --api-service): its mount, where the binary and the bundles are, moves at
// each of its starts.
@Injectable()
export class ServiceProgramUtils {
  // The variables the runtime writes itself: never kept from an earlier file, never changed by env.
  readonly owned: readonly string[] = [RUN_AS_NODE_VARIABLE];

  private readonly runtimes: Readonly<Record<`${boolean}`, (host: RunnerHost) => ServiceRuntime>> =
    {
      true: (host) => ({
        program: [
          host.environment[APPIMAGE_VARIABLE] ?? '',
          this.identity.appImageFlag,
          NO_DISPLAY_FLAG,
        ],
        environment: [],
      }),
      false: (host) => ({
        program: [host.node, join(host.bundleDir, this.identity.script)].concat(
          this.identity.arguments,
        ),
        environment: this.optional
          .listOf(host.environment[RUN_AS_NODE_VARIABLE])
          .map((value): [string, string] => [RUN_AS_NODE_VARIABLE, value]),
      }),
    };

  constructor(
    private readonly optional: OptionalUtils,
    @Inject(SERVICE_IDENTITY) private readonly identity: ServiceIdentity,
  ) {}

  runtimeOf(host: RunnerHost): ServiceRuntime {
    return this.runtimes[`${(host.environment[APPIMAGE_VARIABLE] ?? '') !== ''}`](host);
  }
}
