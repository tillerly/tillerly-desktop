import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { PlanOfTenant } from '../plans.interface';
import type { PublishedPage } from '../publishing/publishing.interface';
import type { DraftItem } from '../publishing/publishing.types';
import type {
  AdrDraftData,
  DomainTermData,
  DraftRef,
  ExistingTicketPlacement,
  TicketDraftWrite,
} from './drafts.interface';

// The drafts of a plan: its tickets with their blocking links, its ADRs, its domain terms. Each write
// by the plan's owner holds the plan, in its transaction: still theirs and not being published;
// a save answers null, a delete 0, when it is not, and nothing is written.
export abstract class PlanDraftRepository {
  // Saves a ticket, its blockers and the positions of every ticket of the plan, in one
  // transaction. The id of the saved ticket.
  abstract saveTicket(owner: OwnerRef, write: TicketDraftWrite): Promise<string | null>;

  abstract deleteTicket(
    owner: OwnerRef,
    ref: DraftRef,
    placements: ExistingTicketPlacement[],
    at: Date,
  ): Promise<number>;

  // An ADR with its tags, in their order (adr_tags). The id of the saved ADR.
  abstract saveAdr(
    owner: OwnerRef,
    planId: string,
    existingId: string | null,
    data: AdrDraftData,
  ): Promise<string | null>;

  abstract deleteAdr(owner: OwnerRef, ref: DraftRef): Promise<number>;

  abstract saveDomainTerm(
    owner: OwnerRef,
    planId: string,
    existingId: string | null,
    data: DomainTermData,
  ): Promise<string | null>;

  abstract deleteDomainTerm(owner: OwnerRef, ref: DraftRef): Promise<number>;

  // What the publisher records, only on a draft of this plan: the number of drafts changed.
  abstract recordTicketPublished(
    plan: PlanOfTenant,
    id: string,
    key: string,
    at: Date,
  ): Promise<number>;

  abstract recordAdrPublished(
    plan: PlanOfTenant,
    id: string,
    page: PublishedPage,
    at: Date,
  ): Promise<number>;

  abstract recordDomainTermPublished(plan: PlanOfTenant, id: string, at: Date): Promise<number>;

  abstract recordPublishError(
    item: DraftItem,
    plan: PlanOfTenant,
    id: string,
    message: string,
  ): Promise<number>;
}
