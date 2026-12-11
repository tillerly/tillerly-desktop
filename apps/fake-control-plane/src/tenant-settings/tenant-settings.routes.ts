import type { TenantSettingsView } from '@tillerly/contracts/tenant-settings/tenant-settings.types';
import { updateTenantSettingsBodySchema } from '@tillerly/contracts/tenant-settings/tenant-settings.validators';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { TenantStore } from '../world/tenant.store';

// What holds for everyone in a tenant (D119): its log retention, read and changed on its route of
// before (the person's organization) and on its own route in a tenant, any tenant's — a person's
// own included.
export class TenantSettingsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly settings: TenantStore<TenantSettingsView>,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/organization/settings', { caller: 'person' }, (call) =>
        this.read(call.person().tenant.id),
      ),
      this.define.answered(
        'PATCH /api/organization/settings',
        { caller: 'person', body: updateTenantSettingsBodySchema },
        (call) => this.written(call.person().tenant.id, call.body.logRetentionDays),
      ),
      this.define.answered('GET /api/tenants/:tenantId/settings', { caller: 'person' }, (call) =>
        this.read(call.person().tenant.id),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/settings',
        { caller: 'person', body: updateTenantSettingsBodySchema },
        (call) => this.written(call.person().tenant.id, call.body.logRetentionDays),
      ),
    ];
  }

  private read(tenantId: string): TenantSettingsView {
    return { logRetentionDays: this.settings.of(tenantId).logRetentionDays };
  }

  private written(tenantId: string, logRetentionDays: number): TenantSettingsView {
    this.settings.of(tenantId).logRetentionDays = logRetentionDays;
    return this.read(tenantId);
  }
}
