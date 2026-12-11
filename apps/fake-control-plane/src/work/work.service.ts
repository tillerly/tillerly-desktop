import type { AnswerQuestionsBody } from '@tillerly/contracts/work/stops/stops.types';
import type {
  HumanActionsQuery,
  HumanActionView,
} from '@tillerly/contracts/work/human-actions/human-actions.types';
import type {
  ResumeResult,
  TicketView,
  TicketsQuery,
  UserTicketPatchBody,
} from '@tillerly/contracts/work/work.types';
import type { ListFilter } from '../common/utils/filters.types';
import type { FiltersUtils } from '../common/utils/filters.utils';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { SessionStarter } from '../sessions/session-starter.port';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { PersonInTenant } from '../world/world.interface';
import { CLOSED_TICKET_STATUSES, WORK_NOT_FOUND } from './work.constants';
import type { WorkState } from './work.interface';

// Work in memory (D172): the resolvers' tickets and the human actions, filtered as their queries say,
// changed as their bodies say. Resume and a stopped session's answers start a resolver's session on
// the ticket, as the API's follow-up does.
export class WorkService {
  // Each filter a query of the tickets may name; one not named lets every ticket pass.
  private readonly ticketFilters: ListFilter<TicketView, TicketsQuery>[] = [
    (ticket, query) => this.filters.matches(query.projectId, ticket.projectId),
    (ticket, query) => this.filters.matches(query.status, ticket.status),
    (ticket, query) => this.filters.matches(query.slot, ticket.slot),
    (ticket, query) =>
      query.open === undefined ||
      CLOSED_TICKET_STATUSES.has(ticket.status) !== (query.open === 'true'),
  ];
  // Each filter a query of the human actions may name.
  private readonly actionFilters: ListFilter<HumanActionView, HumanActionsQuery>[] = [
    (action, query) => query.done === undefined || action.done === (query.done === 'true'),
    (action, query) => this.filters.matches(query.projectId, action.projectId),
    (action, query) => this.filters.matches(query.actorType, action.actorType),
    (action, query) => this.filters.matches(query.slot, action.slot),
  ];

  constructor(
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<WorkState>,
    private readonly rows: RowsUtils,
    private readonly sessions: SessionStarter,
    private readonly filters: FiltersUtils,
  ) {}

  tickets(asker: PersonInTenant, query: TicketsQuery): TicketView[] {
    return this.stateOf(asker).tickets.filter((ticket) =>
      this.filters.passes(this.ticketFilters, ticket, query),
    );
  }

  ticket(asker: PersonInTenant, id: string): TicketView {
    return this.rows.found(this.stateOf(asker).tickets, id, WORK_NOT_FOUND.ticket);
  }

  patchTicket(asker: PersonInTenant, id: string, body: UserTicketPatchBody): TicketView {
    const ticket = this.ticket(asker, id);
    ticket.status = body.status ?? ticket.status;
    ticket.lastCommentSeen = this.rows.patched(body.lastCommentSeen, ticket.lastCommentSeen);
    ticket.notes = this.rows.patched(body.notes, ticket.notes);
    ticket.slot = body.slot ?? ticket.slot;
    ticket.updatedAt = this.world.now();
    return ticket;
  }

  removeTicket(asker: PersonInTenant, id: string): void {
    const state = this.stateOf(asker);
    state.tickets = this.rows.removed(state.tickets, id, WORK_NOT_FOUND.ticket);
  }

  // Resume: a resolver's session on the ticket, its follow-up while it runs.
  resume(asker: PersonInTenant, id: string): ResumeResult {
    const ticket = this.ticket(asker, id);
    const run = this.sessions.start({
      asker,
      actorType: 'resolver',
      projectId: ticket.projectId,
      planId: ticket.planId,
      ticketKey: ticket.key,
      prompt: ticket.notes ?? ticket.key,
    });
    ticket.followUpRun = { id: run.id, status: run.status, kind: ticket.resumeAs ?? 'resume' };
    ticket.resumeAs = null;
    ticket.updatedAt = this.world.now();
    return { runId: run.id };
  }

  humanActions(asker: PersonInTenant, query: HumanActionsQuery): HumanActionView[] {
    return this.stateOf(asker)
      .humanActions.filter((action) => this.filters.passes(this.actionFilters, action, query))
      .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  }

  markDone(asker: PersonInTenant, id: string, done: boolean): HumanActionView {
    const action = this.humanAction(asker, id);
    action.done = done;
    action.doneAt = done ? this.world.now() : null;
    return action;
  }

  // A stopped session's questions answered (D159): the item done, and a resolver's session started on
  // its ticket with the answers.
  answer(asker: PersonInTenant, id: string, body: AnswerQuestionsBody): ResumeResult {
    const action = this.markDone(asker, id, true);
    const answers = new Map(body.answers.map((answer) => [answer.questionId, answer.answer]));
    for (const question of action.stop?.questions ?? []) {
      question.answer = answers.get(question.id) ?? question.answer;
      question.answeredAt = action.doneAt;
    }
    const run = this.sessions.start({
      asker,
      actorType: 'resolver',
      projectId: action.projectId,
      planId: null,
      ticketKey: action.ticketKey,
      prompt: Array.from(answers.values()).join('\n'),
    });
    return { runId: run.id };
  }

  private humanAction(asker: PersonInTenant, id: string): HumanActionView {
    return this.rows.found(this.stateOf(asker).humanActions, id, WORK_NOT_FOUND.humanAction);
  }

  private stateOf(asker: PersonInTenant): WorkState {
    return this.store.of(asker.tenant.id);
  }
}
