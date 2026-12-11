import {
  listRunsQuerySchema,
  listTriagesQuerySchema,
  logsQuerySchema,
} from '@tillerly/contracts/runs/views/views.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { RUN_PARAM } from './runs.constants';
import type { RunPagesService } from './run-pages.service';

// The runs' pages (D172): the list, a run's page and its log — where a job's log and result show —, the
// costs, the Triage page, and a session stopped or a triage removed.
export class RunsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly pages: RunPagesService,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/runs',
        { caller: 'person', query: listRunsQuerySchema },
        (call) => this.pages.page(call.person(), call.query),
      ),
      this.define.answered('GET /api/tenants/:tenantId/runs/costs', { caller: 'person' }, (call) =>
        this.pages.costs(call.person()),
      ),
      this.define.answered('GET /api/tenants/:tenantId/runs/:id', { caller: 'person' }, (call) =>
        this.pages.detail(call.person(), call.param(RUN_PARAM)),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/runs/:id/logs',
        { caller: 'person', query: logsQuerySchema },
        (call) => this.pages.logs(call.person(), call.param(RUN_PARAM), call.query),
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/runs/:id/cancel',
        { caller: 'person' },
        (call) => this.pages.cancel(call.person(), call.param(RUN_PARAM)),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/triages',
        { caller: 'person', query: listTriagesQuerySchema },
        (call) => this.pages.triages(call.person(), call.query),
      ),
      this.define.empty('DELETE /api/tenants/:tenantId/triages/:id', { caller: 'person' }, (call) =>
        this.pages.removeTriage(call.person(), call.param(RUN_PARAM)),
      ),
    ];
  }
}
