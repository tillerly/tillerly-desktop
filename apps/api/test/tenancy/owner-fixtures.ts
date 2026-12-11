import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// The owner of a fixture that no database reads: any member of any organization.
export const OWNER: OwnerRef = { tenantId: 'organization-1', memberId: 'member-1' };
