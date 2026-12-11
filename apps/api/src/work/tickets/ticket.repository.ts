import type { PageSlice } from '../../common/common.interface';
import type { TicketPatch, UserTicketPatchBody } from '../work.types';
import type {
  FollowedTicket,
  NewTicket,
  OwnTicketRef,
  ResolverTickets,
  TicketFilter,
  TicketListing,
  TicketReassignment,
  TicketReclaim,
  TicketRecord,
  TicketRef,
  TicketSessions,
} from '../work.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';

// The tickets the resolvers hold, and the runs that worked on each.
export abstract class TicketRepository {
  // The member's own, the last updated first, by pages.
  abstract page(owner: OwnerRef, filter: TicketFilter): Promise<PageSlice<TicketListing>>;

  abstract findListing(tenant: TenantRef, id: string): Promise<TicketListing | null>;

  // By its key in the organization (D61): the ref's project is not read, a ticket being held on the
  // project of the member who claimed it.
  abstract findByKey(tenant: TenantRef, ref: TicketRef): Promise<TicketRecord | null>;

  // The key of the open ticket of the organization on this branch (D136), null for none: Start reads
  // it to refuse a branch at once; tickets_one_open_per_branch decides.
  abstract keyOnBranch(tenant: TenantRef, branch: string): Promise<string | null>;

  // The ticket with the repository slug of its project on the code host.
  abstract findFollowed(tenant: TenantRef, ref: TicketRef): Promise<FollowedTicket | null>;

  abstract findSessions(tenant: TenantRef, id: string): Promise<TicketSessions | null>;

  // The tickets with these keys, every session on each, the last updated first.
  abstract sessionsByKeys(tenant: TenantRef, keys: readonly string[]): Promise<TicketSessions[]>;

  abstract byKeys(tenant: TenantRef, keys: readonly string[]): Promise<TicketRecord[]>;

  // The member's tickets of these keys a cancel from the Builder would still touch — open, or declined
  // and its Builder ticket not cancelled yet (CANCEL_SPARED_STATUSES): what moves with a plan. Read
  // in the transaction open in the call.
  abstract openOfKeys(owner: OwnerRef, keys: readonly string[]): Promise<TicketRecord[]>;

  // How many of the member's tickets are not closed: live work that keeps them from being
  // deactivated. Read in the transaction open in the call.
  abstract countOpen(owner: OwnerRef): Promise<number>;

  // Who owns each of those tickets of the organization now, by the ticket's id; one of another
  // organization is left out (Outcomes' pull requests merged).
  abstract ownersOf(tenant: TenantRef, ids: readonly string[]): Promise<Map<string, string>>;

  // Moves each of those tickets still the old owner's to the new owner, its project and its resolver,
  // in the transaction open in the call.
  abstract reassign(reassignment: TicketReassignment): Promise<void>;

  // The claim of a closed ticket: it matches only while the ticket is merged or declined — or
  // cancelled before the Builder start the claiming session works for — so of two resolvers claiming
  // it at once one wins. The number of tickets claimed.
  abstract reclaimClosed(reclaim: TicketReclaim): Promise<number>;

  // The owner's ticket of this key cancelled, unless it is merged or cancelled already
  // (CANCEL_SPARED_STATUSES): a ticket merged meanwhile stays merged, a declined one is cancelled.
  // Another member's ticket of the key is theirs, and is left as it is (D68).
  abstract cancelOpen(owner: OwnerRef, ref: TicketRef): Promise<void>;

  // A new ticket; null when the organization already tracks one with this key (D61).
  abstract create(ticket: NewTicket): Promise<TicketRecord | null>;

  // A change by the resolver that holds the ticket: it matches only that member's resolver's ticket.
  abstract changeOwn(owner: OwnerRef, ref: OwnTicketRef, patch: TicketPatch): Promise<number>;

  // A change by the human whose ticket it is: 0 when the member has no such ticket.
  abstract change(owner: OwnerRef, id: string, patch: UserTicketPatchBody): Promise<number>;

  // Deleted by the human whose ticket it is: 0 when the member has no such ticket.
  abstract delete(owner: OwnerRef, id: string): Promise<number>;

  abstract linkRun(runId: string, ticketId: string): Promise<void>;

  // A resolver's tickets on a project of its member: the open ones of their resolvers, and its own
  // closed since then (D58: a colleague's resolvers are not theirs).
  abstract forResolver(
    owner: OwnerRef,
    projectId: string,
    slot: number,
    closedSince: Date,
  ): Promise<ResolverTickets>;
}
