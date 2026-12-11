import type {
  NewImportedPlan,
  NewPlan,
  PlanChange,
  PlanReassignment,
  PlanRecord,
  PlanSummaryRecord,
} from './plans.interface';
import type { PageSlice } from '../common/common.interface';
import type { PageQuery } from '../common/common.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// A plan and its repositories. A plan is read, changed and deleted in its organization (D28):
// another's is not found (D40). Its conversation (PlanConversationRepository), its drafts
// (PlanDraftRepository), its publishing (PlanPublishingRepository) and its implementation
// (PlanImplementationRepository) are reached by its id once the plan was read in its organization:
// they are filtered through it.
export abstract class PlanRepository {
  // A page of the organization's plans, the last updated first, as the list reads them (D122).
  abstract page(tenant: TenantRef, query: PageQuery): Promise<PageSlice<PlanSummaryRecord>>;

  abstract findById(tenant: TenantRef, id: string): Promise<PlanRecord | null>;

  // The plan while it is the member's, read in the transaction open in the call: null once another
  // member's (Reassign).
  abstract findOfOwner(owner: OwnerRef, id: string): Promise<PlanRecord | null>;

  // The key of a ticket an active Builder ticket of the organization started on this existing branch
  // (D136), not claimed yet or claimed; null for none: what Start reads before the claim's index.
  abstract keyChosenOnBranch(tenant: TenantRef, branch: string): Promise<string | null>;

  // A new plan, with the human's brief as its first message.
  abstract create(plan: NewPlan): Promise<string>;

  // A published plan holding one imported ticket, its repository and its brief, in one statement.
  abstract createImported(plan: NewImportedPlan): Promise<string>;

  // The plan and its repositories change in one transaction, held by its owner: 0 when the plan
  // is no longer theirs, and nothing is written.
  abstract change(owner: OwnerRef, id: string, change: PlanChange): Promise<number>;

  // Deletes it, with what cascades from it, while it is the member's; one already gone, or reassigned
  // meanwhile, is left as it is: 0.
  abstract delete(owner: OwnerRef, id: string): Promise<number>;

  // Moves the plan to its new owner, if it is still its old owner's: its repositories, its tickets
  // and the one it publishes on to the new owner's projects, and its conversation's session cleared,
  // since it is on the old owner's machine. Written in the transaction open in the call. 0 when
  // the plan is no longer the old owner's.
  abstract reassign(reassignment: PlanReassignment): Promise<number>;
}
