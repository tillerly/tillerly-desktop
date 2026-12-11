import {
  updateActorConfigurationBodySchema,
  updateResolverSlotsBodySchema,
} from '@tillerly/contracts/actors/actors.validators';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { TenantStore } from '../world/tenant.store';
import { ACTOR_NOT_FOUND } from './actors.constants';
import type { ActorsBuilders } from './actors.builders';
import type { ActorsState, FakeActor } from './actors.interface';

// The actors of a tenant (D104): their list for the member who asks, how many instances the tenant
// allows, how many tickets the member's own resolvers work at once (D58). No rule of the domain: a
// single-instance actor's number or a member's slots above the instances are kept as sent (D172).
export class ActorsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly actors: TenantStore<ActorsState>,
    private readonly builders: ActorsBuilders,
    private readonly rows: RowsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/actors', { caller: 'person' }, (call) => {
        const person = call.person();
        const state = this.actors.of(person.tenant.id);
        return state.actors.map((actor) => this.builders.viewOf(actor, state, person.member.id));
      }),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/actors/:id/configuration',
        { caller: 'person', body: updateActorConfigurationBodySchema },
        (call) => {
          const person = call.person();
          const state = this.actors.of(person.tenant.id);
          const actor = this.actorOf(call, state);
          const changed: FakeActor = {
            id: actor.id,
            type: actor.type,
            name: actor.name,
            description: actor.description,
            instances: call.body.instances,
          };
          state.actors = this.rows.replaced(state.actors, changed);
          return this.builders.viewOf(changed, state, person.member.id);
        },
      ),
      this.define.answered(
        'PUT /api/tenants/:tenantId/actors/:id/slots',
        { caller: 'person', body: updateResolverSlotsBodySchema },
        (call) => {
          const person = call.person();
          const state = this.actors.of(person.tenant.id);
          const actor = this.actorOf(call, state);
          state.resolverSlots.set(person.member.id, call.body.slots);
          return this.builders.viewOf(actor, state, person.member.id);
        },
      ),
    ];
  }

  private actorOf(call: FakeCall<object, object>, state: ActorsState): FakeActor {
    return this.rows.found(state.actors, call.param('id'), ACTOR_NOT_FOUND);
  }
}
