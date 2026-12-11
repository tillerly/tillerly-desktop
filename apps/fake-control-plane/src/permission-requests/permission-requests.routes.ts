import {
  answerPermissionRequestBodySchema,
  permissionRequestsQuerySchema,
} from '@tillerly/contracts/permission-requests/permission-requests.validators';
import { permissionAskedSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import { STATUS } from '../http/http.constants';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { PERMISSION_PARAM } from './permission-requests.constants';
import type { PermissionRequestsService } from './permission-requests.service';

// Permission requests (D154): the dashboard's list and answer, and the Runner's report of one asked.
export class PermissionRequestsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly requests: PermissionRequestsService,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/permission-requests',
        { caller: 'person', query: permissionRequestsQuerySchema },
        (call) => this.requests.list(call.person(), call.query),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/permission-requests/:id/answer',
        { caller: 'person', body: answerPermissionRequestBodySchema, status: STATUS.ok },
        (call) => this.requests.answer(call.person(), call.param(PERMISSION_PARAM), call.body),
      ),
      this.define.empty(
        'POST /api/runner/runs/:id/permission-requests',
        { caller: 'runner', body: permissionAskedSchema },
        (call) => this.requests.asked(call.runner(), call.param(PERMISSION_PARAM), call.body),
      ),
    ];
  }
}
