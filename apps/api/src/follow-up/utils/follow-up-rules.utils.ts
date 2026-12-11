import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { ResolversNeedEnabledProject } from '../../projects/projects.errors';
import { TicketNotResumable, TicketSessionActive } from '../follow-up.errors';
import type { TicketSessions } from '../../work/work.interface';
import { TicketSessionsUtils } from '../../work/tickets/utils/ticket-sessions.utils';

// What the human may resume, in the order it is refused.
@Injectable()
export class FollowUpRulesUtils {
  private readonly rules: readonly Rule<TicketSessions, DomainError>[] = [
    {
      holds: (ticket) => this.sessions.resumableStatus(ticket),
      refusal: (ticket) => new TicketNotResumable(ticket.key, ticket.status),
    },
    {
      holds: (ticket) => ticket.projectEnabled,
      refusal: (ticket) => new ResolversNeedEnabledProject(ticket.projectName),
    },
    {
      holds: (ticket) =>
        !this.sessions.hasActiveSession(ticket.sessions.map((session) => session.status)),
      refusal: (ticket) => new TicketSessionActive(ticket.key),
    },
  ];

  constructor(private readonly sessions: TicketSessionsUtils) {}

  resumeRefusal(ticket: TicketSessions): DomainError | null {
    return this.rules.find((rule) => !rule.holds(ticket))?.refusal(ticket) ?? null;
  }
}
