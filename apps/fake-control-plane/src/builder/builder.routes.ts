import { projectTicketsQuerySchema } from '@tillerly/contracts/builder/project-tickets/project-tickets.validators';
import {
  builderTicketsQuerySchema,
  startBuilderTicketBodySchema,
} from '@tillerly/contracts/builder/builder.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { BUILDER_PARAM } from './builder.constants';
import type { BuilderService } from './builder.service';

// The Builder (D132): its tickets, Start Workflow — which starts a session —, QA done, a cancel, and
// the tracker's tickets Start is made from.
export class BuilderRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly builder: BuilderService,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/builder-tickets',
        { caller: 'person', query: builderTicketsQuerySchema },
        (call) => this.builder.list(call.person(), call.query),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/builder-tickets',
        { caller: 'person', body: startBuilderTicketBodySchema },
        (call) => this.builder.start(call.person(), call.body),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/builder-tickets/:id',
        { caller: 'person' },
        (call) => this.builder.detail(call.person(), call.param(BUILDER_PARAM)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/builder-tickets/:id/qa-done',
        { caller: 'person' },
        (call) => this.builder.qaDone(call.person(), call.param(BUILDER_PARAM)),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/builder-tickets/:id',
        { caller: 'person' },
        (call) => this.builder.cancel(call.person(), call.param(BUILDER_PARAM)),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/project-tickets',
        { caller: 'person', query: projectTicketsQuerySchema },
        (call) => this.builder.projectTickets(call.person()),
      ),
    ];
  }
}
