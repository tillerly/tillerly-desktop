import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { TicketNotFound, TicketNotYours } from '../work/work.errors';
import { FollowUpRulesUtils } from './utils/follow-up-rules.utils';
import type { TicketSessions } from '../work/work.interface';
import { SessionStopsService } from '../work/stops/session-stops.service';
import type { AnswerQuestionsBody } from '../work/stops/stops.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { OwnershipUtils } from '../tenancy/utils/ownership.utils';
import type { ResumeResult } from '../work/work.types';

// The human resumes a ticket a resolver left waiting for them (or in progress when its session
// ended): the resolver that holds it starts a session on it now.
@Injectable()
export class FollowUpService {
  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly queue: RunQueueService,
    private readonly rules: FollowUpRulesUtils,
    private readonly ownership: OwnershipUtils,
    private readonly stops: SessionStopsService,
  ) {}

  // By the ticket's owner only: the session runs as them, on their harness and Runner.
  async resume(viewer: OwnerRef, ticketId: string): Promise<ResumeResult> {
    const ticket = assertFound(
      await this.tickets.findSessions(viewer, ticketId),
      () => new TicketNotFound(ticketId),
    );
    assertNoRefusal(
      this.ownership.refusalOf(
        { ownerId: ticket.owner.memberId, viewer },
        {
          missing: () => new TicketNotFound(ticketId),
          another: () => new TicketNotYours(ticket.key),
        },
      ),
    );
    assertNoRefusal(this.rules.resumeRefusal(ticket));
    return this.resumeOn(ticket);
  }

  // The member answers the questions of a session that stopped (D159): the answers stored
  // and the item done — refused while its ticket does not wait for them —, then the resolver that holds
  // the ticket resumes it at once, reading them.
  async answer(viewer: OwnerRef, id: string, body: AnswerQuestionsBody): Promise<ResumeResult> {
    return this.resumeOn(await this.stops.answer(viewer, id, body.answers));
  }

  private async resumeOn(ticket: TicketSessions): Promise<ResumeResult> {
    const run = await this.queue.enqueueFollowUp({
      owner: ticket.owner,
      projectId: ticket.projectId,
      ticketId: ticket.id,
      slot: ticket.slot,
      trigger: 'manual',
    });
    return { runId: run.id };
  }
}
