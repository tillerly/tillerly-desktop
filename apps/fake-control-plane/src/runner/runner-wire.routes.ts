import {
  RUN_REPORTS,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import {
  runnerHelloBodySchema,
  runnerInitBodySchema,
  runnerLogsBodySchema,
  runnerResultBodySchema,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { RUN_PARAM } from '../runs/runs.constants';
import { RUN_REPORT_PATH, RUNNER_BASE } from './runner.constants';
import type { RunReportsService } from '../runs/run-reports.service';
import type { RunnerHelloService } from './runner-hello.service';
import type { RunnerStreamsService } from './runner-streams.service';

// The Runner's own routes (D172): its stream of events, its hello — after which the jobs waiting for
// it are sent —, and its reports of a run: accepted, its log, its harness's start, how it ended. A
// report of a run its person does not hold is refused 404, which the Runner reads as a run to forget.
export class RunnerWireRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly streams: RunnerStreamsService,
    private readonly hello: RunnerHelloService,
    private readonly reports: RunReportsService,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.stream(`GET ${RUNNER_BASE}/${RUNNER_ROUTES.events}`, 'runner', (call, response) =>
        this.streams.open(call.runner().userId, response),
      ),
      this.define.empty(
        `POST ${RUNNER_BASE}/${RUNNER_ROUTES.hello}`,
        { caller: 'runner', body: runnerHelloBodySchema },
        (call) => this.hello.hello(call.runner(), call.body.version),
      ),
      this.define.empty(
        `POST ${RUN_REPORT_PATH}/${RUN_REPORTS.accepted}`,
        { caller: 'runner' },
        (call) => this.reports.accepted(call.runner().userId, call.param(RUN_PARAM)),
      ),
      this.define.empty(
        `POST ${RUN_REPORT_PATH}/${RUN_REPORTS.logs}`,
        { caller: 'runner', body: runnerLogsBodySchema },
        (call) => this.reports.logs(call.runner().userId, call.param(RUN_PARAM), call.body),
      ),
      this.define.empty(
        `POST ${RUN_REPORT_PATH}/${RUN_REPORTS.init}`,
        { caller: 'runner', body: runnerInitBodySchema },
        (call) => this.reports.init(call.runner().userId, call.param(RUN_PARAM), call.body),
      ),
      this.define.empty(
        `POST ${RUN_REPORT_PATH}/${RUN_REPORTS.result}`,
        { caller: 'runner', body: runnerResultBodySchema },
        (call) => this.reports.result(call.runner().userId, call.param(RUN_PARAM), call.body),
      ),
    ];
  }
}
