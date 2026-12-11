import type { DomainError } from '../common/domain-error';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { PlanRecord } from './plans.interface';

// What the plans module reads alone, never the dashboard: interfaces that carry a domain error
// class, which no contract may import (D177). They stay out of plans.interface.ts, which
// @tillerly/contracts exports.

// Why a write of a plan its owner asked matched nothing: the plan as it is read again.
export interface HeldPlanFacts {
  id: string;
  viewer: OwnerRef;
  plan: PlanRecord | null;
  // What a plan being published refuses: a draft's write, or a second Publish.
  publishing: DomainError;
}
