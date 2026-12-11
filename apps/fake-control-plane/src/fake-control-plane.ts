import { HeadersUtils } from './common/utils/headers.utils';
import { ParamsUtils } from './common/utils/params.utils';
import { TokensUtils } from './common/utils/tokens.utils';
import { CasesUtils } from './common/utils/cases.utils';
import { FiltersUtils } from './common/utils/filters.utils';
import { ControlRoutes } from './control/control.routes';
import { ControlService } from './control/control.service';
import type { FakeControlPlane, FakeDependencies } from './fake-control-plane.interface';
import { FakeServer } from './http/fake-server';
import type { FakeRoute } from './http/http.interface';
import type { RouteGroup } from './http/http-routes.interface';
import { RouterService } from './http/router.service';
import { LocalAccessUtils } from './http/utils/local-access.utils';
import { RequestUtils } from './http/utils/request.utils';
import { ResponsesUtils } from './http/utils/responses.utils';
import { RouteDefinitionsUtils } from './http/utils/route-definitions.utils';
import { CallersService } from './identity/callers.service';
import { SignInRoutes } from './identity/sign-in.routes';
import { DesktopMinimumService } from './desktop-versions/desktop-minimum.service';
import { SignInsService } from './identity/sign-ins.service';
import { McpRelayService } from './mcp/mcp-relay.service';
import { McpRoutes } from './mcp/mcp.routes';
import { McpService } from './mcp/mcp.service';
import { peopleRouteGroups } from './people/people.composition';
import { plansRouteGroups } from './plans/plans.composition';
import { projectsRouteGroups } from './projects/projects.composition';
import { NotificationsRoutes } from './runner/notifications.routes';
import { NotificationsService } from './runner/notifications.service';
import { PairedRunnersStore } from './runner/paired-runners.store';
import { PairingRoutes } from './runner/pairing.routes';
import { PairingsService } from './runner/pairings.service';
import { RunnerStreamsService } from './runner/runner-streams.service';
import { RunnerHelloService } from './runner/runner-hello.service';
import { RunnerWireRoutes } from './runner/runner-wire.routes';
import { RunPagesService } from './runs/run-pages.service';
import { RunReportsService } from './runs/run-reports.service';
import { RunsBuilders } from './runs/runs.builders';
import { RunsRoutes } from './runs/runs.routes';
import { RunsService } from './runs/runs.service';
import { JobsBuilders } from './sessions/jobs.builders';
import { SessionsService } from './sessions/sessions.service';
import { AcmeWorld } from './world/acme-world';

// The composition root (D172): every collaborator built once, by hand — the fake has no Nest —, each
// domain's routes joined into one list, the router over them, the server on 127.0.0.1. A reset
// forgets every write, sign-in, pairing, stream — the Runner's and its app's — and mute: the example as
// it was at the start.
export const startFakeControlPlane = async (port: number): Promise<FakeControlPlane> => {
  const world = new AcmeWorld();
  const cases = new CasesUtils();
  const headers = new HeadersUtils();
  const tokens = new TokensUtils();
  const params = new ParamsUtils();
  const requests = new RequestUtils();
  const signIns = new SignInsService(world, headers, tokens, requests);
  const runners = new PairedRunnersStore();
  const define = new RouteDefinitionsUtils(
    new CallersService(world, signIns, runners, headers),
    requests,
  );
  const runsBuilders = new RunsBuilders(world);
  const runs = new RunsService(
    world,
    world.storeOf((seed) => runsBuilders.stateOf(seed)),
    new FiltersUtils(),
  );
  const streams = new RunnerStreamsService();
  const notifications = new NotificationsService(world);
  const sessions = new SessionsService(
    world,
    runs,
    runsBuilders,
    new JobsBuilders(),
    streams,
    tokens,
  );
  const deps: FakeDependencies = {
    define,
    world,
    signIns,
    sessions,
    runnerEvents: streams,
    tokens,
    runs,
  };
  const desktopMinimum = new DesktopMinimumService(headers);
  world.onReset(() => {
    desktopMinimum.reset();
    signIns.reset();
    runners.reset();
    streams.endAll();
    notifications.reset();
  });
  const groups = Array.of<RouteGroup>(
    new ControlRoutes(
      define,
      new ControlService(world, sessions),
      () => world.reset(),
      desktopMinimum,
    ),
    new SignInRoutes(define, signIns, world),
    new PairingRoutes(
      define,
      new PairingsService(world, runners, streams, runs, tokens),
      headers,
      params,
    ),
    new RunnerWireRoutes(
      define,
      streams,
      new RunnerHelloService(world, runners, streams, sessions),
      new RunReportsService(world, runs, runsBuilders, notifications, cases),
    ),
    new NotificationsRoutes(define, notifications),
    new RunsRoutes(define, new RunPagesService(world, runs, runsBuilders, streams)),
    new McpRoutes(define, new McpRelayService(runs, new McpService()), headers),
  ).concat(peopleRouteGroups(deps), projectsRouteGroups(deps), plansRouteGroups(deps));
  const routes: FakeRoute[] = groups.flatMap((group) => group.routes());
  const server = new FakeServer(
    new RouterService(routes),
    new ResponsesUtils(cases),
    new LocalAccessUtils(headers),
    desktopMinimum,
  );
  return { port: await server.listen(port), routes, world, close: () => server.close() };
};
