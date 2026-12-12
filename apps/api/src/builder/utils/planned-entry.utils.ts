import { Injectable } from '@nestjs/common';
import { REOPENED_STATUSES } from '../../work/work.constants';
import type { PlannedEntryFacts } from '../builder.interface';

// Why a published ticket of a plan stays out of the Builder, the first that holds (D80): its Builder
// ticket was cancelled, until Start again on the plan; or its resolvers' ticket was merged or
// declined, and there is nothing left to follow. A cancelled one does not keep it out: only the
// Builder's Cancel cancels it, which withdraws the ticket, so one cancelled and no longer withdrawn
// was started again — and its resolver takes it again (KEPT_STATUSES, from its Builder ticket's start).
const STAYS_OUT: readonly ((facts: PlannedEntryFacts) => boolean)[] = [
  ({ withdrawn }) => withdrawn,
  ({ deliveryStatus }) => deliveryStatus !== null && REOPENED_STATUSES.includes(deliveryStatus),
];

// `PlannedEntryUtils` (D80): whether a published ticket of a plan of Plans enters the Builder —
// not while withdrawn by a Cancel, nor once its resolvers' ticket was merged or declined.
@Injectable()
export class PlannedEntryUtils {
  enters(facts: PlannedEntryFacts): boolean {
    return !STAYS_OUT.some((holds) => holds(facts));
  }
}
