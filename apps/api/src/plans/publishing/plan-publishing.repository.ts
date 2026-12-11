import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { PlanOfTenant } from '../plans.interface';
import type { PlanStatus } from '../plans.types';
import type { PublishingOutcome, PublishingStart } from './publishing.interface';

// The status of a plan around its publishing, and the epic the publisher records on it. What the
// publisher records of each draft is the drafts' (PlanDraftRepository).
export abstract class PlanPublishingRepository {
  // A published plan that gets a new draft needs publishing again; any other status stays.
  abstract reopenIfPublished(planId: string): Promise<void>;

  // The plan is being published from now on, on the repository whose Documentation Publish resolved
  // (documentationProjectId), in the same write: 0 when it already was, or is no longer its owner's,
  // and nothing is written.
  abstract startPublishing(owner: OwnerRef, start: PublishingStart): Promise<number>;

  // Gives a plan still publishing back the status it had: its publisher run was never queued.
  abstract stopPublishing(planId: string, status: PlanStatus): Promise<void>;

  // Ends the publishing of a plan still publishing, and announces its outcome; false when the plan
  // is no longer publishing, and nothing is written.
  abstract finishPublishing(planId: string, outcome: PublishingOutcome): Promise<boolean>;

  abstract recordEpic(plan: PlanOfTenant, key: string): Promise<void>;
}
