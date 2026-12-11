// The tenant a repository method reads and writes in (D28, D174): a person's own, or an organization,
// whose tenant has the same id.
export interface TenantRef {
  tenantId: string;
}

// Who a request is signed in as: a user, who may be a member of no organization yet (a person
// invited, before they accept).
export interface SignedInUser {
  userId: string;
}

// What an identity adapter reads of a request to tell who sent it.
export interface IdentityRequest {
  authorization: string | undefined;
  cookie: string | undefined;
}

// Whose a new row is: its organization and the member who owns it (D25, D30, D39).
export interface OwnerRef extends TenantRef {
  memberId: string;
}

// Work moving from one member to another (Reassign, D59): each of its rows goes to the new owner,
// and from the old owner's project to the new owner's project of the same repository (D48), by the
// old project's id.
export interface OwnerChange {
  from: OwnerRef;
  to: OwnerRef;
  projectIds: ReadonlyMap<string, string>;
}

// What a rule of ownership reads: the owner of the row as found (null when there is none in the
// viewer's organization), and who asks.
export interface OwnerFacts {
  ownerId: string | null;
  viewer: OwnerRef;
}

// A figure of one member — a count, a sum —, as a read of an organization's members answers it, one
// per member it found (Settings › Teams): a member with none is not there.
export interface MemberFigure {
  memberId: string;
  value: number;
}

// Anything that names its owner: a ticket, a plan, a followed build.
export interface Owned {
  owner: OwnerRef;
}

// The items of one owner.
export interface OwnedGroup<T extends Owned> {
  owner: OwnerRef;
  items: T[];
}

// A row whose owner column is owner_id (tickets, plans, Builder tickets), as a select reads it.
export interface OwnedRow {
  tenantId: string;
  ownerId: string;
}
