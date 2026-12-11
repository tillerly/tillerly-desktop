import { outcomesQuerySchema } from '@tillerly/contracts/outcomes/outcomes.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { OutcomesBuilders } from './outcomes.builders';

// Outcomes (D149): the figures of a scope over any period, the query parsed by its contract.
export class OutcomesRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly builders: OutcomesBuilders,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/outcomes',
        { caller: 'person', query: outcomesQuerySchema },
        (call) => this.builders.outcomesOf({ query: call.query, person: call.person() }),
      ),
    ];
  }
}
