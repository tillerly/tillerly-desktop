import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import { HumanActionNotFound, HumanActionNotYours } from '../../human-actions/human-actions.errors';
import { TicketSessionsUtils } from '../../tickets/utils/ticket-sessions.utils';
import {
  HumanActionAnswered,
  HumanActionAnswersMismatch,
  HumanActionNotAsked,
  SessionStillRunning,
  TicketNotWaiting,
} from '../stops.errors';
import type { AnswerFacts } from '../stops.interface';

// What answering a stopped session's questions is refused on, in this order (D159): a human
// action of no organization's, another member's, one that asks nothing, one answered or done already,
// answers that are not one for each of its questions, a ticket that no longer waits for them,
// or whose session that asked still runs.
// The write holds the owner and "not done" again.
@Injectable()
export class AnswerRulesUtils {
  private readonly rules: readonly Rule<AnswerFacts, DomainError>[] = [
    { holds: ({ asked }) => asked !== null, refusal: ({ id }) => new HumanActionNotFound(id) },
    {
      holds: ({ asked, viewer }) => asked?.ownerId === viewer.memberId,
      refusal: ({ id }) => new HumanActionNotYours(id),
    },
    {
      holds: ({ asked }) => (asked?.questionIds.length ?? 0) > 0,
      refusal: ({ id }) => new HumanActionNotAsked(id),
    },
    {
      holds: ({ asked }) => asked?.done === false,
      refusal: ({ asked }) => new HumanActionAnswered(asked?.ticketKey ?? null),
    },
    {
      holds: ({ asked, answered }) => this.sameIds(asked?.questionIds ?? [], answered),
      refusal: ({ id }) => new HumanActionAnswersMismatch(id),
    },
    {
      holds: ({ ticket }) => ticket?.status === 'needs_human',
      refusal: ({ asked }) => new TicketNotWaiting(asked?.ticketKey ?? null),
    },
    {
      holds: ({ ticket }) =>
        !this.sessions.hasActiveSession((ticket?.sessions ?? []).map((session) => session.status)),
      refusal: ({ asked }) => new SessionStillRunning(asked?.ticketKey ?? null),
    },
  ];

  constructor(private readonly sessions: TicketSessionsUtils) {}

  refusalOf(facts: AnswerFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  private sameIds(questions: readonly string[], answered: readonly string[]): boolean {
    return questions.length === answered.length && questions.every((id) => answered.includes(id));
  }
}
