import { Injectable } from '@nestjs/common';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type {
  FollowedTicket,
  TicketReassignment,
  TicketRecord,
  TicketRef,
  TicketSessions,
  WaitingTicket,
} from '../work.interface';
import { FollowedTicketRepository } from './followed-ticket.repository';
import { TicketRepository } from './ticket.repository';

// The reads and writes of the tickets that other modules ask for and that decide nothing here: the
// Builder, the follow-up loops, Reassign, a deactivation, the worktrees, the plans. Gathered here so
// that TicketsService keeps only what it decides; inside this module, a caller injects the repository.
@Injectable()
export class TicketQueriesService {
  constructor(
    private readonly tickets: TicketRepository,
    private readonly followed: FollowedTicketRepository,
  ) {}

  findByKey(tenant: TenantRef, ref: TicketRef): Promise<TicketRecord | null> {
    return this.tickets.findByKey(tenant, ref);
  }

  keyOnBranch(tenant: TenantRef, branch: string): Promise<string | null> {
    return this.tickets.keyOnBranch(tenant, branch);
  }

  findSessions(tenant: TenantRef, id: string): Promise<TicketSessions | null> {
    return this.tickets.findSessions(tenant, id);
  }

  sessionsByKeys(tenant: TenantRef, keys: readonly string[]): Promise<TicketSessions[]> {
    return this.tickets.sessionsByKeys(tenant, keys);
  }

  // The member's tickets of these keys still its Builder tickets' work, a declined one included: what
  // moves with a plan (Reassign). Read in the transaction open in the call.
  openOfKeys(owner: OwnerRef, keys: readonly string[]): Promise<TicketRecord[]> {
    return this.tickets.openOfKeys(owner, keys);
  }

  // Who owns each of those tickets now, by its id (Outcomes).
  ownersOf(tenant: TenantRef, ids: readonly string[]): Promise<Map<string, string>> {
    return this.tickets.ownersOf(tenant, ids);
  }

  // How many of the member's tickets are not closed (a deactivation). Read in the transaction
  // open in the call.
  countOpen(owner: OwnerRef): Promise<number> {
    return this.tickets.countOpen(owner);
  }

  // They move with their plan to another member (Reassign, D59), their branch and pull request kept.
  reassign(reassignment: TicketReassignment): Promise<void> {
    return this.tickets.reassign(reassignment);
  }

  byKeys(tenant: TenantRef, keys: readonly string[]): Promise<TicketRecord[]> {
    return this.tickets.byKeys(tenant, keys);
  }

  tenantsToSync(): Promise<TenantRef[]> {
    return this.followed.tenantsToSync();
  }

  tenantsWaitingForAnswers(): Promise<TenantRef[]> {
    return this.followed.tenantsWaitingForAnswers();
  }

  toSync(tenant: TenantRef): Promise<FollowedTicket[]> {
    return this.followed.toSync(tenant);
  }

  waitingForAnswers(tenant: TenantRef): Promise<WaitingTicket[]> {
    return this.followed.waitingForAnswers(tenant);
  }

  setReviewCommentCursor(tenant: TenantRef, id: string, cursor: string): Promise<void> {
    return this.followed.setReviewCommentCursor(tenant, id, cursor);
  }
}
