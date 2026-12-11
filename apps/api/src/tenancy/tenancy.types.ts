import type { z } from 'zod';
import type { TenantRef } from './tenancy.interface';
import type { ownerViewSchema } from './tenancy.validators';

// A view of the work as its repository builds it, before its owner is named: the owner's member
// id in place of their name, which MembersService.named gives the whole list at once.
export type Unnamed<V extends { owner: OwnerView }> = Omit<V, 'owner'> & { ownerId: string };

// The same view once named: its owner's member id replaced by the owner as the dashboard shows it.
export type Named<T extends { ownerId: string }> = Omit<T, 'ownerId'> & { owner: OwnerView };

// A view of the work as anyone reads it, an agent included: the dashboard's adds whether its viewer
// may reassign it, which MembersService.reassignableFor gives the whole list at once.
export type WithoutReassignable<V extends { reassignable: boolean }> = Omit<V, 'reassignable'>;

// The same view with it.
export type Reassignable<T> = T & { reassignable: boolean };

// What a background loop does in one organization: with its reference, or with what the loop read of
// it (an organization's log retention).
export type TenantWork<T extends TenantRef = TenantRef> = (tenant: T) => Promise<void>;

// What a loop does when one organization's work failed: it logs it, and the next one runs.
export type TenantFailure<T extends TenantRef = TenantRef> = (error: unknown, tenant: T) => void;

export type OwnerView = z.infer<typeof ownerViewSchema>;
