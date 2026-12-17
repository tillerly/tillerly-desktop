import type { ActorType } from '../../actors/actors.types';
import type { PageSlice } from '../../common/common.interface';
import type {
  AddHumanActionInput,
  AddHumanActionResult,
  HumanActionFilter,
  HumanActionKey,
  HumanActionReassignment,
  OpenActionsQuery,
} from './human-actions.interface';
import type { TicketRef } from '../work.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { QuestionAnswer } from '../../plans/plans.types';
import type { AskedHumanAction, TicketAnswers } from '../stops/stops.interface';
import type { HumanActionView } from './human-actions.types';
import type { SessionStopView } from '../stops/stops.types';

// What the agents ask a human to do: each item is its member's, the owner of the run or the plan that
// asked (D19), and is listed, counted and ticked by them only.
export abstract class HumanActionRepository {
  // The member's open items all, oldest first.
  abstract listOpen(owner: OwnerRef, filter: HumanActionFilter): Promise<HumanActionView[]>;

  // The member's open items of these tickets' keys: what moves with a plan. Read in the transaction
  // open in the call.
  abstract openOfKeys(owner: OwnerRef, keys: readonly string[]): Promise<HumanActionView[]>;

  // Moves the old owner's open items of the keys to the new owner and their projects, a resolver's to
  // the resolver its ticket was given, in the transaction open in the call.
  abstract reassign(reassignment: HumanActionReassignment): Promise<void>;

  // The member's done ones by pages, the last done first.
  abstract pageDone(
    owner: OwnerRef,
    filter: HumanActionFilter,
  ): Promise<PageSlice<HumanActionView>>;

  abstract findOpen(tenant: TenantRef, input: HumanActionKey): Promise<HumanActionView | null>;

  // A new open item, or the one already open of its project, ticket and message.
  abstract add(input: AddHumanActionInput): Promise<AddHumanActionResult>;

  // The number of items changed: 0 when the member has no such item.
  abstract setDone(owner: OwnerRef, id: string, done: boolean, at: Date): Promise<number>;

  // Whose item it is; null when the organization has none of this id.
  abstract findOwner(tenant: TenantRef, id: string): Promise<string | null>;

  abstract findView(tenant: TenantRef, id: string): Promise<HumanActionView | null>;

  // A human action as an answer to its questions checks it (D159); null when the organization has
  // none of this id.
  abstract findAsked(tenant: TenantRef, id: string): Promise<AskedHumanAction | null>;

  // Its questions answered and the item done, held by its owner and by "not done": the number of
  // items changed, 0 when another answer or Mark as done came first.
  abstract answer(
    owner: OwnerRef,
    id: string,
    answers: readonly QuestionAnswer[],
    at: Date,
  ): Promise<number>;

  // The questions last answered on each of these tickets of the member's project (D159).
  abstract answersOf(
    owner: OwnerRef,
    projectId: string,
    keys: readonly string[],
  ): Promise<TicketAnswers[]>;

  // Why a session stopped or failed, from the human action it left (D159).
  abstract stopOfRun(tenant: TenantRef, runId: string): Promise<SessionStopView | null>;

  // The pull request of a ticket was opened: the item asking the human to open it is done.
  abstract closeOpenPullRequest(
    tenant: TenantRef,
    ticket: TicketRef,
    at: Date,
    messagePrefix: string,
  ): Promise<void>;

  // Ticks the open items the ticket's stopped or failed sessions left (D159), whoever's they are: its
  // pull request was merged or declined. Written in the transaction open in the call.
  abstract closeOpenStops(tenant: TenantRef, ticket: TicketRef, at: Date): Promise<void>;

  // Ticks the open items an actor added on a ticket: what they asked is done.
  abstract closeOpenOfActor(
    tenant: TenantRef,
    ticket: TicketRef,
    actorType: ActorType,
    at: Date,
  ): Promise<void>;

  // The same, of the owner's items only: another member's are theirs to tick (D68).
  abstract closeOwnOpenOfActor(
    owner: OwnerRef,
    ticket: TicketRef,
    actorType: ActorType,
    at: Date,
  ): Promise<void>;

  // The member's open items. Read in the transaction open in the call.
  abstract countOpen(owner: OwnerRef, query: OpenActionsQuery): Promise<number>;

  // How many human actions each ticket's sessions asked, done or not, by its key (Outcomes, D149).
  abstract countsByKey(tenant: TenantRef, keys: readonly string[]): Promise<Map<string, number>>;

  // How many items wait on each ticket, by "<project id>:<ticket key>".
  abstract openCountsByTicket(
    tenant: TenantRef,
    keys: readonly string[],
  ): Promise<Map<string, number>>;
}
