import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertFound } from '../../common/assert';
import { OwnershipUtils } from '../../tenancy/utils/ownership.utils';
import { HumanActionRepository } from './human-action.repository';
import { OPEN_THE_PR } from './human-actions.constants';
import { TRIAGE_ACTOR } from '../work.constants';
import { HumanActionNotFound, HumanActionNotYours } from './human-actions.errors';
import type {
  AddHumanActionInput,
  AddHumanActionResult,
  HumanActionFilter,
  HumanActionReassignment,
  OpenActionsQuery,
} from './human-actions.interface';
import type { TicketRef } from '../work.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { TicketAnswers } from '../stops/stops.interface';
import type { Page } from '../../common/common.types';
import type { HumanActionView } from './human-actions.types';
import type { SessionStopView } from '../stops/stops.types';

// Human actions, what the agents and the service ask a member to do: listed (open in full, done by
// pages), added once while open, done and reopened by their owner, an "open the PR" item closed
// once its pull request is open and the triage's items ticked by a Builder start, moved with a plan
// (Reassign), counted; and for D159, the answers a resumption reads and why a run stopped. One item
// as the Runner app is told it (`viewOf`, D158).
@Injectable()
export class HumanActionsService {
  constructor(
    private readonly humanActions: HumanActionRepository,
    private readonly ownership: OwnershipUtils,
  ) {}

  // The member's own: the open items all, as a to-do list; the done ones by pages, the last done
  // first.
  async list(owner: OwnerRef, filter: HumanActionFilter): Promise<Page<HumanActionView>> {
    if (!filter.done) {
      return { items: await this.humanActions.listOpen(owner, filter), next: null };
    }
    const { rows, next } = await this.humanActions.pageDone(owner, filter);
    return { items: rows, next };
  }

  // Adding an item that is already open changes nothing: the agents may ask twice, and PostgreSQL
  // holds it, two identical items at the same instant included (human_actions_one_open). The message
  // is compared trimmed.
  async add(input: AddHumanActionInput): Promise<AddHumanActionResult> {
    return this.humanActions.add({
      owner: input.owner,
      projectId: input.projectId,
      actorType: input.actorType,
      slot: input.slot,
      ticketKey: input.ticketKey,
      pullRequestId: input.pullRequestId,
      runId: input.runId,
      message: input.message.trim(),
      tried: input.tried,
      questions: input.questions,
      failureKind: input.failureKind,
    });
  }

  // The questions last answered on the resolver's tickets: what its resumption reads (D159).
  answersOf(owner: OwnerRef, projectId: string, keys: readonly string[]): Promise<TicketAnswers[]> {
    return this.humanActions.answersOf(owner, projectId, keys);
  }

  // Why a session stopped or failed, for its page (D159).
  stopOfRun(tenant: TenantRef, runId: string): Promise<SessionStopView | null> {
    return this.humanActions.stopOfRun(tenant, runId);
  }

  // One item of the organization, as its member's Runner app is told it (D158); null once gone.
  viewOf(tenant: TenantRef, id: string): Promise<HumanActionView | null> {
    return this.humanActions.findView(tenant, id);
  }

  // Ticked or reopened by its member only: the owner is in the write's where, and when it
  // matched nothing, the item is gone or another member's.
  async setDone(viewer: OwnerRef, id: string, done: boolean): Promise<HumanActionView> {
    await assertAffectedOr(
      await this.humanActions.setDone(viewer, id, done, new Date()),
      async () =>
        this.ownership.refusalOf(
          { ownerId: await this.humanActions.findOwner(viewer, id), viewer },
          {
            missing: () => new HumanActionNotFound(id),
            another: () => new HumanActionNotYours(id),
          },
        ) ?? new HumanActionNotFound(id),
    );
    return assertFound(
      await this.humanActions.findView(viewer, id),
      () => new HumanActionNotFound(id),
    );
  }

  // The human opened the pull request: the item asking them to is done.
  async pullRequestOpened(tenant: TenantRef, ticket: TicketRef): Promise<void> {
    await this.humanActions.closeOpenPullRequest(tenant, ticket, new Date(), OPEN_THE_PR);
  }

  // The ticket's pull request was merged or declined: what its stopped sessions asked or could not do
  // is done (D210). What another item asks — a review comment's decision — is still its member's to tick.
  async ticketClosed(tenant: TenantRef, ticket: TicketRef): Promise<void> {
    await this.humanActions.closeOpenStops(tenant, ticket, new Date());
  }

  // A ticket the triage filed was started in the Builder: its "groom … then start it" is done.
  async ticketStarted(tenant: TenantRef, ticket: TicketRef): Promise<void> {
    await this.humanActions.closeOpenOfActor(tenant, ticket, TRIAGE_ACTOR, new Date());
  }

  // The member's open items of these tickets' keys: what moves with a plan (Reassign). Read in the
  // transaction open in the call.
  async openOfKeys(owner: OwnerRef, keys: readonly string[]): Promise<HumanActionView[]> {
    return this.humanActions.openOfKeys(owner, keys);
  }

  // They move with their plan to another member (Reassign, D59).
  async reassign(reassignment: HumanActionReassignment): Promise<void> {
    await this.humanActions.reassign(reassignment);
  }

  // How many human actions each ticket's sessions asked, by its key (Outcomes, D149).
  async countsByKey(tenant: TenantRef, keys: readonly string[]): Promise<Map<string, number>> {
    return this.humanActions.countsByKey(tenant, keys);
  }

  async countOpen(owner: OwnerRef, query: OpenActionsQuery = {}): Promise<number> {
    return this.humanActions.countOpen(owner, query);
  }
}
