import type { DomainError } from '../common/domain-error';
import type { PolicyLimitFacts } from './policies.interface';

// What the policies module reads alone, never the dashboard: interfaces that carry a domain error
// class, which no contract may import (D177). They stay out of policies.interface.ts, which
// @tillerly/contracts exports.

// A row of the code's fixed limits: when it holds, the refusal.
export interface PolicyLimitRow {
  // The refusal it gives, as a list: none when the limit does not hold.
  refusalsOf: (facts: PolicyLimitFacts) => DomainError[];
}
