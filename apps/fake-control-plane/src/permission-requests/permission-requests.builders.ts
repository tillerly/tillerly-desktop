import { MINUTE_MS } from '@tillerly/contracts/common/common.constants';
import type { PermissionRequestView } from '@tillerly/contracts/permission-requests/permission-requests.types';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { PermissionAsked } from '@tillerly/runner/protocol/policies/policies.types';
import type { TimeUtils } from '../common/utils/time.utils';
import { ACME_IDS, ACME_TICKETS, EXAMPLE_PERSON } from '../world/world.constants';
import type { TenantSeed } from '../world/world.interface';
import { EXAMPLE_PERMISSION_REQUEST } from './permission-requests.constants';
import type {
  FakePermissionRequest,
  PermissionRequestsState,
} from './permission-requests.interface';

// The Permission requests' views (D154), every field written: the example's, waiting for the example
// person in Acme, and one a Runner asked.
export class PermissionRequestsBuilders {
  constructor(private readonly time: TimeUtils) {}

  private readonly seeds: Record<TenantKind, (seed: TenantSeed) => PermissionRequestsState> = {
    organization: (seed) => ({ requests: [this.exampleOf(seed.startedAt)] }),
    personal: () => ({ requests: [] }),
  };

  stateOf(seed: TenantSeed): PermissionRequestsState {
    return this.seeds[seed.tenant.kind](seed);
  }

  // A request a Runner posted for a run of its person's: the session asking is that run's — its actor,
  // its slot and its tickets, as the API names them.
  askedOf(
    userId: string,
    run: RunDetailView,
    asked: PermissionAsked,
    at: string,
  ): FakePermissionRequest {
    return {
      userId,
      view: {
        id: asked.id,
        runId: run.id,
        actorType: run.actorType,
        slot: run.slot,
        slotName: run.slotName,
        ticketKeys: run.ticketKeys,
        kind: asked.kind,
        target: asked.target,
        detail: asked.detail,
        status: 'pending',
        answer: null,
        askedAt: at,
        answeredAt: null,
        alwaysOffered: true,
      },
    };
  }

  private exampleOf(startedAt: Date): FakePermissionRequest {
    const view: PermissionRequestView = {
      id: EXAMPLE_PERMISSION_REQUEST.id,
      runId: ACME_IDS.resolverRunning,
      actorType: 'resolver',
      slot: 1,
      slotName: EXAMPLE_PERMISSION_REQUEST.slotName,
      ticketKeys: [ACME_TICKETS.ledger],
      kind: 'command',
      target: EXAMPLE_PERMISSION_REQUEST.target,
      detail: null,
      status: 'pending',
      answer: null,
      askedAt: this.time.isoBefore(startedAt, EXAMPLE_PERMISSION_REQUEST.minutesAgo * MINUTE_MS),
      answeredAt: null,
      alwaysOffered: true,
    };
    return { userId: EXAMPLE_PERSON.id, view };
  }
}
