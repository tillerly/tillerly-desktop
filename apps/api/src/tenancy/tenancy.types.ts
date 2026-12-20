import type { z } from 'zod';
import type { TenantRef } from './tenancy.interface';
import type { ownerViewSchema } from './tenancy.validators';

// A view of the work as its repository reads it, before its owner is named: the owner's member id
// in place of their name. MembersService.ownersOf reads the owners of the whole list at once, and the
// module's mapper writes the view whole with its owner (the sessions and the triages).
export type Unnamed<V extends { owner: OwnerView }> = Omit<V, 'owner'> & { ownerId: string };

// What a background loop does in one organization: with its reference, or with what the loop read of
// it (an organization's log retention).
export type TenantWork<T extends TenantRef = TenantRef> = (tenant: T) => Promise<void>;

// What a loop does when one organization's work failed: it logs it, and the next one runs.
export type TenantFailure<T extends TenantRef = TenantRef> = (error: unknown, tenant: T) => void;

export type OwnerView = z.infer<typeof ownerViewSchema>;
