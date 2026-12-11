import type { OrganizationRole } from '@tillerly/contracts/members/members.types';

// Whether a role reassigns another member's work: an organization's admin does, a member
// only their own; in a person's own tenant (no role) only their own.
export const REASSIGNS_ANY: ReadonlyMap<OrganizationRole | null, boolean> = new Map([
  ['admin', true],
  ['member', false],
  [null, false],
]);
