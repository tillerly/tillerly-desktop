import { Injectable, Logger } from '@nestjs/common';
import { catchError, EMPTY, filter, from, mergeMap, type Observable } from 'rxjs';
import { ErrorUtils } from '../../common/utils/error.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RunnerOwnersService } from '../../runners/runner-owners.service';
import type { PairedRunnerRef } from '../../runners/runners.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { RunnerCapability } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { RunnerStreamEvent } from './remote-runner.interface';
import { RunFollowersService } from './run-followers.service';
import { RunnerStreamsService } from './runner-streams.service';

// What another module may ask of the people's Runners' channel, and nothing more (D154): whether a
// run is one a Runner holds, the runs the Runner of a member's person holds, an event written on that
// person's stream when its hello said a capability, and the members whose person's Runner's hello was
// handled with one. The streams and the runs followed stay RemoteRunner's.
@Injectable()
export class RunnerChannelService {
  private readonly logger = new Logger('RunnerChannel');

  constructor(
    private readonly followers: RunFollowersService,
    private readonly streams: RunnerStreamsService,
    private readonly owners: RunnerOwnersService,
    private readonly optional: OptionalUtils,
    private readonly errors: ErrorUtils,
  ) {}

  // A run its person's Runner holds, followed here: any other is refused as one the API does not
  // follow (RUNNER_RUN_UNKNOWN).
  assertHeldBy(runner: PairedRunnerRef, runId: string): void {
    this.followers.assertHeldBy(runner, runId);
  }

  // The runs the Runner of the member's person holds that this process follows — of every tenant of
  // the person's: a caller reads its own among them.
  async heldOf(owner: OwnerRef): Promise<string[]> {
    return this.followers.followedOf(await this.owners.userOf(owner));
  }

  // Written on the stream of the member's person once its hello is handled and said the capability; a
  // Runner away, or older than the capability, hears nothing (D137).
  async pushWith(
    owner: OwnerRef,
    capability: RunnerCapability,
    events: readonly RunnerStreamEvent[],
  ): Promise<void> {
    this.optional
      .listOf(this.streams.greetedStreamOf(await this.owners.userOf(owner)))
      .filter((stream) => stream.capabilities.includes(capability))
      .forEach((stream) => events.forEach((event) => stream.push(event)));
  }

  // The members of each person whose Runner's hello was handled, with the capability said, as each
  // arrives: the runs it holds are followed again by then. A person's members not read (a database
  // away) is a warning, and that arrival tells nothing: the arrivals go on.
  arrivalsWith(capability: RunnerCapability): Observable<OwnerRef> {
    return this.streams.arrivals.pipe(
      filter((stream) => stream.capabilities.includes(capability)),
      mergeMap((stream) =>
        from(this.owners.ownersOf(stream.runner.userId)).pipe(
          catchError((error: unknown) => {
            this.logger.warn(
              `Could not read the members of person ${stream.runner.userId}: ${this.errors.messageOf(error)}`,
            );
            return EMPTY;
          }),
        ),
      ),
      mergeMap((owners) => from(owners)),
    );
  }
}
