import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertFound, assertNoRefusal } from '../../common/assert';
import { OwnershipUtils } from '../../tenancy/utils/ownership.utils';
import type { RepositoryOnHost } from '../../connectors/code-hosts/code-hosts.interface';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { HumanActionRepository } from '../human-actions/human-action.repository';
import { TicketMapper } from './ticket.mapper';
import { FollowedTicketRepository } from './followed-ticket.repository';
import { TicketRepository } from './ticket.repository';
import { ClosureRulesUtils } from './utils/closure-rules.utils';
import { PlannedTicketUtils } from './utils/planned-ticket.utils';
import { ResolverTicketsUtils } from './utils/resolver-tickets.utils';
import { TicketOwnershipUtils } from './utils/ticket-ownership.utils';
import type { DomainError } from '../../common/domain-error';
import { RECENTLY_CLOSED_MS, RESOLVER_ACTOR } from '../work.constants';
import { TicketNotFound, TicketNotTracked, TicketNotYours } from '../work.errors';
import type {
  ClaimResult,
  ClosureCheck,
  OwnTicketUpdate,
  ResolverPullRequest,
  ResolverState,
  ResolverTickets,
  TicketFilter,
  TicketHolder,
  TicketListing,
  TicketRecord,
  TicketRef,
} from '../work.interface';
import type { TicketStatus, UserTicketPatchBody, TicketView } from '../work.types';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { ClaimInput } from '../work-internal.interface';
import type { Page } from '../../common/common.types';

// The resolvers' tickets, what Delivery decides of them: the member's list and one ticket, the
// claim (D61), the owner's change — a closed status only as the code host has the pull request —,
// the member's correction and stop tracking, the Builder's cancel and the refusal of its start, and
// what a resolver's session reads of its tickets and its repository's pull requests.
@Injectable()
export class TicketsService {
  // What a resolver's status asks of the code host before it is written: a closed status must be
  // the pull request's; the others ask nothing.
  private readonly closureChecks: Partial<
    Record<TicketStatus, (check: ClosureCheck) => Promise<void>>
  > = {
    merged: (check) => this.assertClosedOnCodeHost(check),
    declined: (check) => this.assertClosedOnCodeHost(check),
  };

  constructor(
    private readonly tickets: TicketRepository,
    private readonly followed: FollowedTicketRepository,
    private readonly humanActions: HumanActionRepository,
    private readonly mapper: TicketMapper,
    private readonly codeHosts: CodeHostsService,
    private readonly closures: ClosureRulesUtils,
    private readonly planned: PlannedTicketUtils,
    private readonly ownership: TicketOwnershipUtils,
    private readonly owners: OwnershipUtils,
    private readonly resolverTickets: ResolverTicketsUtils,
  ) {}

  // The member's own, the last updated first, by pages: the merged and declined tickets add up
  // over time.
  async list(owner: OwnerRef, filter: TicketFilter): Promise<Page<TicketView>> {
    const { rows, next } = await this.tickets.page(owner, filter);
    return { items: await this.viewsOf(owner, rows), next };
  }

  // A ticket of another organization is not found (D40).
  async get(tenant: TenantRef, id: string): Promise<TicketView> {
    const ticket = assertFound(
      await this.tickets.findListing(tenant, id),
      () => new TicketNotFound(id),
    );
    const [view] = await this.viewsOf(tenant, [ticket]);
    return assertFound(view, () => new TicketNotFound(id));
  }

  // The unique (organization, key) row decides who holds a ticket (D61): one member's resolver, of one
  // slot. A merged or declined ticket that comes back to To Do is claimed again by one conditional
  // write; a new one by its insert. Whoever loses either race finds the ticket held, and is told by
  // whom. Both writes record the summary of the
  // ticket the session was started for, when it claims that one.
  async claim({
    projectId,
    key,
    slot,
    runId,
    startedFor,
    owner,
    tracker,
  }: ClaimInput): Promise<ClaimResult> {
    const summary = this.planned.summaryOf(key, startedFor);
    // The branch its session's job named (D136): no session writes one.
    const branch = this.planned.branchOf(key, startedFor, tracker);
    await this.tickets.reclaimClosed({
      projectId,
      key,
      slot,
      summary,
      branch,
      owner,
      builderStartedAt: this.planned.builderStartOf(key, startedFor),
    });
    // A ticket reclaimed, or held already, refuses the insert: it is then read. A branch another open
    // ticket of the organization is on refuses it too, TICKET_BRANCH_HELD (D136).
    const created = await this.tickets.create({
      projectId,
      key,
      owner,
      slot,
      status: 'in_progress',
      summary,
      branch,
    });
    const held = created ?? (await this.tickets.findByKey(owner, { projectId, key }));
    const holder = { owner, projectId, slot };
    assertNoRefusal(this.ownership.claimRefusalOf({ key, ticket: held, holder }));
    const result = this.ownership.claimResultOf(held, holder);
    for (const ticket of [result.ticket].flatMap((ticket) => (ticket ? [ticket] : []))) {
      await this.tickets.linkRun(runId, ticket.id);
    }
    return result;
  }

  // Only the resolver that holds a ticket can change it: ownership is in the write itself.
  async updateOwn({
    projectId,
    key,
    slot,
    runId,
    owner,
    patch,
  }: OwnTicketUpdate): Promise<TicketRecord> {
    await (patch.status &&
      this.closureChecks[patch.status]?.({
        tenant: owner,
        projectId,
        key,
        status: patch.status,
      }));
    const changed = await this.tickets.changeOwn(owner, { projectId, key, slot }, patch);
    await assertAffectedOr(changed, () =>
      this.whyNotOwned({ owner, projectId, slot }, { projectId, key }),
    );
    const ticket = assertFound(
      await this.tickets.findByKey(owner, { projectId, key }),
      () => new TicketNotTracked(key),
    );
    await this.tickets.linkRun(runId, ticket.id);
    return ticket;
  }

  // A resolver closes its ticket only as the code host says its own pull request is, read with the
  // ticket owner's credential (D31): a planned ticket marked
  // merged starts the tickets it blocks, so the agent's word is not enough. A ticket the resolver
  // does not hold is refused afterwards, by the write.
  private async assertClosedOnCodeHost({
    tenant,
    projectId,
    key,
    status,
  }: ClosureCheck): Promise<void> {
    const ticket = await this.tickets.findFollowed(tenant, { projectId, key });
    const id = ticket?.pullRequestId ?? null;
    const repo = ticket?.codeHostRepo ?? null;
    const pullRequest =
      ticket && repo && id
        ? await this.codeHosts.of(ticket.codeHost).getPullRequest(ticket.owner, { repo, id })
        : null;
    assertNoRefusal(
      ticket &&
        this.closures.refusalOf({
          key,
          status,
          pullRequestId: id,
          pullRequestState: pullRequest?.state ?? null,
        }),
    );
  }

  // Changed and deleted by its owner only: the owner is in the write's where, and when it
  // matched nothing, the ticket is gone or another member's.
  async updateByUser(
    viewer: OwnerRef,
    id: string,
    patch: UserTicketPatchBody,
  ): Promise<TicketView> {
    await assertAffectedOr(await this.tickets.change(viewer, id, patch), () =>
      this.whyNotYours(viewer, id),
    );
    return this.get(viewer, id);
  }

  async delete(viewer: OwnerRef, id: string): Promise<void> {
    await assertAffectedOr(await this.tickets.delete(viewer, id), () =>
      this.whyNotYours(viewer, id),
    );
  }

  // A ticket cancelled in the Builder, its sessions stopped: it is released — cancelled, unless it was
  // merged — so that only a new start from the Builder claims it again, and what its resolver asked
  // of the human is done. Its branch and
  // its pull request stay on the code host. Nothing to cancel when no resolver claimed it.
  // Whether the member may start the ticket of this key from the Builder: not while another member
  // holds it open (D61, D68).
  async startRefusal(starter: OwnerRef, ref: TicketRef): Promise<DomainError | null> {
    const ticket = await this.tickets.findByKey(starter, ref);
    return this.ownership.startRefusalOf({ key: ref.key, ticket, starter });
  }

  // Why no resolver may be given the planned ticket of this key: one holds it open, whoever's (D58,
  // D61). Asked before its session is queued; the claim decides between two at once.
  async implementationRefusal(owner: OwnerRef, ref: TicketRef): Promise<DomainError | null> {
    const ticket = await this.tickets.findByKey(owner, ref);
    const asker = { owner, projectId: ref.projectId };
    return this.ownership.implementationRefusalOf({ key: ref.key, ticket, asker });
  }

  // The owner's only: another member's ticket of the key, and what their resolver asked, are theirs
  // (D68).
  async cancel(owner: OwnerRef, ref: TicketRef): Promise<void> {
    await this.tickets.cancelOpen(owner, ref);
    await this.humanActions.closeOwnOpenOfActor(owner, ref, RESOLVER_ACTOR, new Date());
  }

  // A resolver's tickets on its project: the open ones of every resolver, its own closed recently.
  async forResolver(owner: OwnerRef, projectId: string, slot: number): Promise<ResolverTickets> {
    return this.tickets.forResolver(
      owner,
      projectId,
      slot,
      new Date(Date.now() - RECENTLY_CLOSED_MS),
    );
  }

  // What a resolver's slot sees of its project: its own open tickets, the other resolvers', its own
  // closed recently.
  async resolverState(owner: OwnerRef, projectId: string, slot: number): Promise<ResolverState> {
    return this.resolverTickets.stateOf(await this.forResolver(owner, projectId, slot), slot);
  }

  // The open pull requests of the open tickets' branches on a repository (D136), read with the
  // owner's credential (D31), each with the ticket whose branch it is.
  async resolverPullRequests(
    owner: OwnerRef,
    repository: RepositoryOnHost,
  ): Promise<ResolverPullRequest[]> {
    const [pullRequests, tickets] = await Promise.all([
      this.codeHosts.of(repository.codeHost).listOpenPullRequests(owner, repository.repo),
      this.followed.openWithBranches(owner, repository),
    ]);
    return this.resolverTickets.pullRequestsOf(pullRequests, tickets);
  }

  // The write matched nothing: the ticket is not tracked, or another resolver holds it.
  // Not tracked, cancelled from the Builder, or another resolver's.
  private async whyNotOwned(holder: TicketHolder, ref: TicketRef): Promise<DomainError> {
    const ticket = await this.tickets.findByKey(holder.owner, ref);
    return this.ownership.refusalOf({ key: ref.key, ticket, holder });
  }

  private async whyNotYours(viewer: OwnerRef, id: string): Promise<DomainError> {
    const ticket = await this.tickets.findListing(viewer, id);
    return (
      this.owners.refusalOf(
        { ownerId: ticket?.owner.memberId ?? null, viewer },
        {
          missing: () => new TicketNotFound(id),
          another: () => new TicketNotYours(ticket?.key ?? id),
        },
      ) ?? new TicketNotFound(id)
    );
  }

  private async viewsOf(tenant: TenantRef, tickets: TicketListing[]): Promise<TicketView[]> {
    const waiting = await this.humanActions.openCountsByTicket(
      tenant,
      tickets.map((ticket) => ticket.key),
    );
    return tickets.map((ticket) =>
      this.mapper.toView(ticket, waiting.get(`${ticket.projectId}:${ticket.key}`) ?? 0),
    );
  }
}
