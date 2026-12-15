import type { OwnerRef } from '../tenancy/tenancy.interface';

// A person born (D199): their user, and their own tenant's member, whom the start's defaults are
// given to (ConnectorsService.welcome).
export interface BornPerson {
  userId: string;
  owner: OwnerRef;
}
