import {
  adrDraftBodySchema,
  domainTermBodySchema,
  ticketDraftBodySchema,
} from '@tillerly/contracts/plans/drafts/drafts.validators';
import {
  createPlanBodySchema,
  listPlansQuerySchema,
  messageBodySchema,
  planEpicsQuerySchema,
  updatePlanBodySchema,
} from '@tillerly/contracts/plans/plans.validators';
import { publishPlanBodySchema } from '@tillerly/contracts/plans/publishing/publishing.validators';
import { reassignBodySchema } from '@tillerly/contracts/reassign/reassign.validators';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { DRAFT_PARAMS, PLAN_PARAM } from './plans.constants';
import type { DraftIds } from './plans.interface';
import type { PlansService } from './plans.service';

// Plans (D80, D103): the list and a plan, its conversation, its drafts, Publish, Implement and
// Reassign — every row of the table of answers under /api/tenants/:tenantId/plans, and the writes
// that answer nothing. The epics a plan chooses are the example tracker's.
export class PlansRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly plans: PlansService,
  ) {}

  routes(): readonly FakeRoute[] {
    return this.planRoutes().concat(this.draftRoutes(), this.actionRoutes());
  }

  private planRoutes(): FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/plans',
        { caller: 'person', query: listPlansQuerySchema },
        (call) => ({ items: this.plans.list(call.person()), next: null }),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/plans',
        { caller: 'person', body: createPlanBodySchema },
        (call) => this.plans.create(call.person(), call.body),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/plans/epics',
        { caller: 'person', query: planEpicsQuerySchema },
        (call) => this.plans.epics(call.query.search),
      ),
      this.define.answered('GET /api/tenants/:tenantId/plans/:id', { caller: 'person' }, (call) =>
        this.plans.detail(call.person(), call.param(PLAN_PARAM)),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/plans/:id',
        { caller: 'person', body: updatePlanBodySchema },
        (call) => this.plans.update(call.person(), call.param(PLAN_PARAM), call.body),
      ),
      this.define.empty('DELETE /api/tenants/:tenantId/plans/:id', { caller: 'person' }, (call) =>
        this.plans.remove(call.person(), call.param(PLAN_PARAM)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/plans/:id/messages',
        { caller: 'person', body: messageBodySchema },
        (call) => this.plans.message(call.person(), call.param(PLAN_PARAM), call.body),
      ),
    ];
  }

  private draftRoutes(): FakeRoute[] {
    return [
      this.define.answered(
        'POST /api/tenants/:tenantId/plans/:id/tickets',
        { caller: 'person', body: ticketDraftBodySchema },
        (call) => this.plans.addTicket(call.person(), call.param(PLAN_PARAM), call.body),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
        { caller: 'person', body: ticketDraftBodySchema },
        (call) =>
          this.plans.updateTicket(call.person(), this.idsOf(call, DRAFT_PARAMS.ticket), call.body),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/plans/:id/tickets/:ticketId',
        { caller: 'person' },
        (call) => this.plans.removeTicket(call.person(), this.idsOf(call, DRAFT_PARAMS.ticket)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/plans/:id/adrs',
        { caller: 'person', body: adrDraftBodySchema },
        (call) => this.plans.addAdr(call.person(), call.param(PLAN_PARAM), call.body),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/plans/:id/adrs/:adrId',
        { caller: 'person', body: adrDraftBodySchema },
        (call) =>
          this.plans.updateAdr(call.person(), this.idsOf(call, DRAFT_PARAMS.adr), call.body),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/plans/:id/adrs/:adrId',
        { caller: 'person' },
        (call) => this.plans.removeAdr(call.person(), this.idsOf(call, DRAFT_PARAMS.adr)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/plans/:id/domain-terms',
        { caller: 'person', body: domainTermBodySchema },
        (call) => this.plans.addTerm(call.person(), call.param(PLAN_PARAM), call.body),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/plans/:id/domain-terms/:termId',
        { caller: 'person', body: domainTermBodySchema },
        (call) =>
          this.plans.updateTerm(call.person(), this.idsOf(call, DRAFT_PARAMS.term), call.body),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/plans/:id/domain-terms/:termId',
        { caller: 'person' },
        (call) => this.plans.removeTerm(call.person(), this.idsOf(call, DRAFT_PARAMS.term)),
      ),
    ];
  }

  private actionRoutes(): FakeRoute[] {
    return [
      this.define.empty(
        'POST /api/tenants/:tenantId/plans/:id/publish',
        { caller: 'person', body: publishPlanBodySchema },
        (call) => this.plans.publish(call.person(), call.param(PLAN_PARAM)),
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/plans/:id/implement',
        { caller: 'person' },
        (call) => this.plans.implement(call.person(), call.param(PLAN_PARAM), null),
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/plans/:id/tickets/:ticketId/implement',
        { caller: 'person' },
        (call) =>
          this.plans.implement(
            call.person(),
            call.param(PLAN_PARAM),
            call.param(DRAFT_PARAMS.ticket),
          ),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/plans/:id/assignees',
        { caller: 'person' },
        (call) => this.plans.assignees(call.person(), call.param(PLAN_PARAM)),
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/plans/:id/reassign',
        { caller: 'person', body: reassignBodySchema },
        (call) => this.plans.reassign(call.person(), call.param(PLAN_PARAM), call.body.memberId),
      ),
    ];
  }

  private idsOf(call: Pick<FakeCall<object, object>, 'param'>, draftParam: string): DraftIds {
    return { planId: call.param(PLAN_PARAM), id: call.param(draftParam) };
  }
}
