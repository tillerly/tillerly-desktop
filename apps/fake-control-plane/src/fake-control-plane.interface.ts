import type { TokensUtils } from './common/utils/tokens.utils';
import type { FakeRoute } from './http/http.interface';
import type { RouteDefinitionsUtils } from './http/utils/route-definitions.utils';
import type { SignInsService } from './identity/sign-ins.service';
import type { RunsService } from './runs/runs.service';
import type { RunnerEvents } from './runner/runner-events.port';
import type { SessionStarter } from './sessions/session-starter.port';
import type { AcmeWorld } from './world/acme-world';

// What every domain's composition (`<domain>/<domain>.composition.ts`) is given to build its routes:
// how a route is written, the world, the sign-ins (the routes that begin one), what starts a session,
// what asks a person's Runner now, the secrets' issuer, and the runs (what a Runner's report names).
export interface FakeDependencies {
  define: RouteDefinitionsUtils;
  world: AcmeWorld;
  signIns: SignInsService;
  sessions: SessionStarter;
  runnerEvents: RunnerEvents;
  tokens: TokensUtils;
  runs: RunsService;
}

// The fake started: the port it listens on, its routes (its inventory reads them), its world, and
// how it stops.
export interface FakeControlPlane {
  port: number;
  routes: readonly FakeRoute[];
  world: AcmeWorld;
  close(): Promise<void>;
}
