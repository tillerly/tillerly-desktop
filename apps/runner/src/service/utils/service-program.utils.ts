import { Inject, Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunnerHost } from '../../config/config.interface';
import {
  APPIMAGE_VARIABLE,
  NO_DISPLAY_FLAG,
  RUN_AS_NODE_VARIABLE,
  SERVICE_IDENTITY,
} from '../service.constants';
import type { ServiceIdentity, ServiceRuntime } from '../service.interface';

// What a service runs, by what ran the command that writes it: the Node and
// the Runner that ran it, given the service's arguments — the Runner's --service, the API's api
// --service —, npm's Node, or Tillerly Desktop's own binary on the asar's Runner, Electron's
// variable recorded with it; or, from an AppImage, the AppImage itself with the service's flag
// (--runner-service, --api-service): its mount, where the Node and the Runner are, moves at each of
// its starts.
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
        program: [host.node, host.script].concat(this.identity.arguments),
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
