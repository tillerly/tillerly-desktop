import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { PlannedTicketRef, PlanOfTenant } from '../plans.interface';
import type { ImplementationRequest } from './implementation.interface';

// The implementation of a plan's published tickets: its request, the tickets a cancelled Builder
// ticket withdrew from it (D80), and the planned tickets the Builder reads by key.
export abstract class PlanImplementationRepository {
  // Held by its owner: 0 when the plan is no longer theirs, and nothing is written nor announced.
  abstract requestImplementation(owner: OwnerRef, planId: string, at: Date): Promise<number>;

  // The organizations with a plan whose implementation was requested: the loop runs in these only.
  abstract tenantsImplementing(): Promise<TenantRef[]>;

  // The plans whose implementation was requested.
  abstract implementationRequested(tenant: TenantRef): Promise<PlanOfTenant[]>;

  // A published ticket of a plan whose Builder ticket was cancelled: the implementation does not start
  // it again; Start again restores it (D80).
  // Both held by the plan's owner: 0 when it is no longer theirs, or the ticket is not the plan's.
  abstract withdrawImplementation(
    owner: OwnerRef,
    planId: string,
    ticketId: string,
    at: Date,
  ): Promise<number>;

  abstract restoreImplementation(
    owner: OwnerRef,
    planId: string,
    ticketId: string,
  ): Promise<number>;

  // The withdraw written at `at` undone, whoever holds the plan now: a Builder ticket's cancel that
  // was refused takes back its own withdraw, and nothing another wrote since.
  abstract undoWithdraw(tenant: TenantRef, request: ImplementationRequest, at: Date): Promise<void>;

  // The published tickets of origin `planned` of a plan.
  abstract publishedPlannedTickets(tenant: TenantRef, planId: string): Promise<PlannedTicketRef[]>;

  abstract plannedTickets(
    tenant: TenantRef,
    ticketKeys: readonly string[],
  ): Promise<PlannedTicketRef[]>;
}
