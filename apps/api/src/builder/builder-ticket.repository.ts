import type { PeriodWindow } from '../common/common.interface';
import type {
  BuilderReassignment,
  BuilderReactionInput,
  BuilderTicketRef,
  BuilderTicketRecord,
  MergedBuilderTicket,
  NewBuilderTicket,
} from './builder.interface';
import type { BuilderTicketStatus } from './builder.types';
import type { MemberFigure, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// The Builder tickets and their Steps: written only by the Builder. Each is read in its
// organization (D28): another's is not found (D40).
export abstract class BuilderTicketRepository {
  // The newest first.
  abstract list(
    tenant: TenantRef,
    status: BuilderTicketStatus | undefined,
  ): Promise<BuilderTicketRecord[]>;

  abstract findById(tenant: TenantRef, id: string): Promise<BuilderTicketRecord | null>;

  abstract findByKey(tenant: TenantRef, key: string): Promise<BuilderTicketRecord | null>;

  abstract findByPlanId(tenant: TenantRef, planId: string): Promise<BuilderTicketRecord | null>;

  // The Builder tickets of these keys: which tickets of the list are in the Builder.
  abstract refsOf(tenant: TenantRef, keys: readonly string[]): Promise<BuilderTicketRef[]>;

  // A new ticket with its seven Steps; null when the key is already in the Builder (its unique
  // index refused it).
  abstract create(ticket: NewBuilderTicket): Promise<string | null>;

  abstract bindPlan(id: string, planId: string): Promise<void>;

  // The Steps a reaction moves, and what the ticket becomes, in one transaction.
  abstract apply(input: BuilderReactionInput): Promise<void>;

  // The same, by the ticket's owner (QA Done): nothing is written, and 0 answered, when the ticket is
  // no longer theirs (reassigned meanwhile).
  abstract applyOwn(owner: OwnerRef, input: BuilderReactionInput): Promise<number>;

  // How many rows went: 0 when another removal took it first.
  abstract delete(tenant: TenantRef, id: string): Promise<number>;

  // The member's open Builder tickets of a plan — active, or declined and still to be cancelled
  // (CANCELLABLE_STATUSES): its own (started), or its tickets of a plan of Plans (planned, D80). Read
  // in the transaction open in the call.
  abstract openOfPlan(owner: OwnerRef, planId: string): Promise<BuilderTicketRecord[]>;

  // The member's active Builder tickets, the newest first: live work that keeps them from being
  // deactivated. Read in the transaction open in the call.
  abstract activeOf(owner: OwnerRef): Promise<BuilderTicketRecord[]>;

  // How many active Builder tickets each member of the organization owns.
  abstract countActiveOfMembers(tenant: TenantRef): Promise<MemberFigure[]>;

  // The organization's Builder tickets whose merge Step was done in the window, each with its period
  // and bucket (Outcomes, D149): one row per ticket, whoever owns it.
  abstract mergedWithin(tenant: TenantRef, window: PeriodWindow): Promise<MergedBuilderTicket[]>;

  // Moves the old owner's open Builder tickets of the plan to the new owner and their projects, each
  // with its OwnerChanged, in the transaction open in the call; one no longer open, or no longer
  // theirs, stays as it is.
  abstract reassign(reassignment: BuilderReassignment): Promise<void>;

  // Removes it while it can be cancelled (CANCELLABLE_STATUSES), by its owner: a ticket merged
  // meanwhile is kept, and another member's is not theirs to remove.
  abstract deleteCancellable(owner: OwnerRef, id: string): Promise<number>;
}
