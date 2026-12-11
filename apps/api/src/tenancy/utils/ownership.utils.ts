import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import type { OwnerFacts } from '../tenancy.interface';
import type { OwnerRefusals } from '../tenancy-internal.interface';

// A member changes only their own work (D50): the row is missing (another organization's
// included, D40), or it is another member's, or it is the viewer's.
const OWNERSHIP_RULES: readonly Rule<OwnerFacts, (refusals: OwnerRefusals) => DomainError>[] = [
  { holds: ({ ownerId }) => ownerId !== null, refusal: () => (refusals) => refusals.missing() },
  {
    holds: ({ ownerId, viewer }) => ownerId === viewer.memberId,
    refusal: () => (refusals) => refusals.another(),
  },
];

// Whose a piece of work is, as a refusal: read before a write that needs it, or after a write that
// held the owner in its where and matched nothing, to say why.
@Injectable()
export class OwnershipUtils {
  refusalOf(facts: OwnerFacts, refusals: OwnerRefusals): DomainError | null {
    return OWNERSHIP_RULES.find((rule) => !rule.holds(facts))?.refusal(facts)(refusals) ?? null;
  }
}
