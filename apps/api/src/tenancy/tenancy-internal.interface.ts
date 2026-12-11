import type { DomainError } from '../common/domain-error';

// What the tenancy module reads alone, never the dashboard: interfaces that carry a domain error
// class, which no contract may import (D177). They stay out of tenancy.interface.ts, which
// @tillerly/contracts exports.

// The refusal of each kind of work: its own not found, and its own "not yours".
export interface OwnerRefusals {
  missing: () => DomainError;
  another: () => DomainError;
}
