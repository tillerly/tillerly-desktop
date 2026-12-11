import { SERVICE_HEALTH } from '@tillerly/contracts/health/health.constants';
import { serviceHealthViewSchema } from '@tillerly/contracts/health/health.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { EXAMPLE_ALERTS } from './alerts.constants';

// The alerts of the banner, the example's every time — the fake decides no condition (D172) —, and the
// service's health (D125), always ok: the fake has no database to lose.
export class AlertsRoutes implements RouteGroup {
  constructor(private readonly define: RouteDefinitionsUtils) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/alerts', { caller: 'person' }, () =>
        EXAMPLE_ALERTS.map((alert) => ({
          level: alert.level,
          title: alert.title,
          message: alert.message,
          link: alert.link,
        })),
      ),
      this.define.json('GET /api/health', serviceHealthViewSchema, { caller: 'anyone' }, () => ({
        status: SERVICE_HEALTH.ok.status,
      })),
    ];
  }
}
