import type { UpdateWorkspaceBody } from '@tillerly/contracts/settings/settings.types';
import { updateWorkspaceBodySchema } from '@tillerly/contracts/settings/settings.validators';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { AnswerOf } from '../http/http.types';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { WorkspaceBuilders } from './workspace.builders';
import type { WorkspaceState } from './workspace.interface';

// The member's own settings (D45): at /api/settings, in their organization while a version reads it,
// and at /api/tenants/:tenantId/workspace, in the tenant the URL names. The repositories
// folder is the person's, the same in every tenant of theirs (D179); where the projects come from is
// the tenant's.
export class WorkspaceRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<WorkspaceState>,
    private readonly builders: WorkspaceBuilders,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/settings', { caller: 'person' }, (call) => this.read(call)),
      this.define.answered(
        'PATCH /api/settings',
        { caller: 'person', body: updateWorkspaceBodySchema },
        (call) => this.update(call),
      ),
      this.define.answered('GET /api/tenants/:tenantId/workspace', { caller: 'person' }, (call) =>
        this.read(call),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/workspace',
        { caller: 'person', body: updateWorkspaceBodySchema },
        (call) => this.update(call),
      ),
    ];
  }

  private read(call: FakeCall<object, object>): AnswerOf<'GET /api/settings'> {
    return this.builders.ofPerson(
      this.machineOf(call).settings,
      this.store.of(call.person().tenant.id).settings,
    );
  }

  // The folder given is the person's: written where their machine facts are kept.
  private update(call: FakeCall<UpdateWorkspaceBody, object>): AnswerOf<'PATCH /api/settings'> {
    const machine = this.machineOf(call);
    machine.settings = this.builders.updated(machine.settings, call.body);
    return this.read(call);
  }

  private machineOf(call: FakeCall<object, object>): WorkspaceState {
    return this.store.of(this.world.machineTenantOf(call.person().user.id));
  }
}
