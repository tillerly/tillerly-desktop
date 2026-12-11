import { answerQuestionsBodySchema } from '@tillerly/contracts/work/stops/stops.validators';
import { humanActionsQuerySchema } from '@tillerly/contracts/work/human-actions/human-actions.validators';
import { userTicketPatchBodySchema } from '@tillerly/contracts/work/work.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { WORK_PARAM } from './work.constants';
import type { WorkService } from './work.service';

// Work (D13, D159): the resolvers' tickets — read, changed, removed, resumed; no client lists them —
// and the human actions — listed, done, reopened, a stopped session's questions answered. A list is
// one page: the example's lists are short.
export class WorkRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly work: WorkService,
  ) {}

  routes(): readonly FakeRoute[] {
    return this.ticketRoutes().concat(this.humanActionRoutes());
  }

  private ticketRoutes(): FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/tickets/:id', { caller: 'person' }, (call) =>
        this.work.ticket(call.person(), call.param(WORK_PARAM)),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/tickets/:id',
        { caller: 'person', body: userTicketPatchBodySchema },
        (call) => this.work.patchTicket(call.person(), call.param(WORK_PARAM), call.body),
      ),
      this.define.empty('DELETE /api/tenants/:tenantId/tickets/:id', { caller: 'person' }, (call) =>
        this.work.removeTicket(call.person(), call.param(WORK_PARAM)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/tickets/:id/resume',
        { caller: 'person' },
        (call) => this.work.resume(call.person(), call.param(WORK_PARAM)),
      ),
    ];
  }

  private humanActionRoutes(): FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/human-actions',
        { caller: 'person', query: humanActionsQuerySchema },
        (call) => ({ items: this.work.humanActions(call.person(), call.query), next: null }),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/human-actions/:id/done',
        { caller: 'person' },
        (call) => this.work.markDone(call.person(), call.param(WORK_PARAM), true),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/human-actions/:id/reopen',
        { caller: 'person' },
        (call) => this.work.markDone(call.person(), call.param(WORK_PARAM), false),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/human-actions/:id/answers',
        { caller: 'person', body: answerQuestionsBodySchema },
        (call) => this.work.answer(call.person(), call.param(WORK_PARAM), call.body),
      ),
    ];
  }
}
