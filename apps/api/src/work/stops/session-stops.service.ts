import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../../common/assert';
import { Transactions } from '../../prisma/transactions';
import type { QuestionAnswer } from '../../plans/plans.types';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { HumanActionRepository } from '../human-actions/human-action.repository';
import type { AddHumanActionResult } from '../human-actions/human-actions.interface';
import { HumanActionNotFound } from '../human-actions/human-actions.errors';
import { TicketsService } from '../tickets/tickets.service';
import { TicketQueriesService } from '../tickets/ticket-queries.service';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { TicketSessions } from '../work.interface';
import { COULD_NOT_GO_ON, FAILURE_ASKS_ITS_MEMBER } from './stops.constants';
import { HumanActionAnswered } from './stops.errors';
import type { AskInput, AskedHumanAction, FailedSessionInput } from './stops.interface';
import { AnswerRulesUtils } from './utils/answer-rules.utils';
import { SessionTicketUtils } from '../tickets/utils/session-ticket.utils';

// A resolver's session that stops asks its member, not the ticket (D159): its questions are a human
// action of theirs, answered in Work; a session that failed is one too, saying why. Nothing of it is
// written on the tracker.
@Injectable()
export class SessionStopsService {
  // What a failed resolver session leaves for its member, by whether its kind asks them.
  private readonly failures: Readonly<
    Record<`${boolean}`, (input: FailedSessionInput) => Promise<void>>
  > = {
    true: async (input) => {
      await this.humanActions.add({
        owner: input.owner,
        projectId: input.projectId,
        actorType: 'resolver',
        slot: input.slot,
        ticketKey: this.sessionTickets.keyOf({
          worked: await this.ticketQueries.byKeys(input.owner, input.ticketKeys),
          startedFor: input.startedFor,
        }),
        pullRequestId: null,
        runId: input.runId,
        message: `${COULD_NOT_GO_ON}\n${input.error}`,
        failureKind: input.failureKind,
      });
    },
    false: () => Promise.resolve(),
  };

  constructor(
    private readonly tickets: TicketsService,
    private readonly humanActions: HumanActionRepository,
    private readonly ticketQueries: TicketQueriesService,
    private readonly rules: AnswerRulesUtils,
    private readonly sessionTickets: SessionTicketUtils,
    private readonly optional: OptionalUtils,
    private readonly transactions: Transactions,
  ) {}

  // The resolver's ask_questions: in one transaction its ticket waits for its member
  // (needs_human) and the human action holds its questions and what it tried — a ticket it does not
  // hold is refused, and nothing is written.
  ask(input: AskInput): Promise<AddHumanActionResult> {
    return this.transactions.run(async () => {
      await this.tickets.updateOwn({
        projectId: input.projectId,
        key: input.key,
        slot: input.slot,
        runId: input.runId,
        owner: input.owner,
        patch: { status: 'needs_human' },
      });
      return this.humanActions.add({
        owner: input.owner,
        projectId: input.projectId,
        actorType: 'resolver',
        slot: input.slot,
        ticketKey: input.key,
        pullRequestId: null,
        runId: input.runId,
        message: input.questions.map((question) => question.question.trim()).join('\n'),
        tried: input.tried,
        questions: input.questions,
      });
    });
  }

  // A failed resolver session's Needs you, but for a cancel and an interruption.
  async failed(input: FailedSessionInput): Promise<void> {
    await this.failures[`${FAILURE_ASKS_ITS_MEMBER[input.failureKind]}`](input);
  }

  // The member's answers to its questions, by its owner only: refused as the rules say, then
  // written held by its owner and "not done". What it was asked on, for its resumption.
  async answer(
    viewer: OwnerRef,
    id: string,
    answers: readonly QuestionAnswer[],
  ): Promise<TicketSessions> {
    const asked = await this.humanActions.findAsked(viewer, id);
    const ticket = await this.ticketOf(viewer, asked);
    assertNoRefusal(
      this.rules.refusalOf({
        id,
        viewer,
        asked,
        answered: answers.map((answer) => answer.questionId),
        ticket,
      }),
    );
    assertAffected(
      await this.humanActions.answer(viewer, id, answers, new Date()),
      () => new HumanActionAnswered(asked?.ticketKey ?? null),
    );
    return assertFound(ticket, () => new HumanActionNotFound(id));
  }

  // The tracked ticket the questions were asked on, with its sessions; null without one.
  private async ticketOf(
    viewer: OwnerRef,
    asked: AskedHumanAction | null,
  ): Promise<TicketSessions | null> {
    const keys = this.optional.listOf(asked?.ticketKey);
    const found = await this.ticketQueries.sessionsByKeys(viewer, keys);
    return found.find((ticket) => ticket.projectId === asked?.projectId) ?? null;
  }
}
