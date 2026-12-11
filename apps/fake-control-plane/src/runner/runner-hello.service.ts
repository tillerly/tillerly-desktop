import type { SessionsService } from '../sessions/sessions.service';
import type { AcmeWorld } from '../world/acme-world';
import type { PairedRunnersStore } from './paired-runners.store';
import type { PairedRunner } from './runner.interface';
import type { RunnerStreamsService } from './runner-streams.service';

// A Runner's hello (D172), once per stream: it is seen now with the version of its package, its stream
// greeted — jobs go to it from now on —, and the jobs of its person waiting for it are sent.
export class RunnerHelloService {
  constructor(
    private readonly world: AcmeWorld,
    private readonly runners: PairedRunnersStore,
    private readonly streams: RunnerStreamsService,
    private readonly sessions: SessionsService,
  ) {}

  hello(runner: PairedRunner, version: string | null): void {
    this.runners.seen(runner.token, this.world.now(), version);
    this.streams.greet(runner.userId);
    this.sessions.dispatchTo(runner.userId);
  }
}
