import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PeriodicJob } from '../common/periodic-job';
import { ErrorUtils } from '../common/utils/error.utils';
import { TrackerError } from '../connectors/trackers/trackers.errors';
import { TicketTrackersService } from '../connectors/trackers/ticket-trackers.service';
import { ProjectsService } from '../projects/projects.service';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { FOLLOW_UP_LISTEN_MS } from './follow-up.constants';
import type { TicketSessions } from '../work/work.interface';
import { TicketAnswersUtils } from './utils/ticket-answers.utils';
import { TicketSessionsUtils } from '../work/tickets/utils/ticket-sessions.utils';
import { TenantLoopUtils } from '../tenancy/utils/tenant-loop.utils';
import type { TenantRef } from '../tenancy/tenancy.interface';

// Listens, on their tracker, to the tickets whose pull request is open (D82): when someone writes on
// the ticket, the resolver that holds it follows it up right away — a review that reads it. A ticket
// waiting for a human is answered in Work instead, which resumes it (D159).
@Injectable()
export class AnswerListenerService extends PeriodicJob {
  private readonly logger = new Logger('AnswerListenerService');

  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly trackers: TicketTrackersService,
    private readonly projects: ProjectsService,
    private readonly queue: RunQueueService,
    private readonly answers: TicketAnswersUtils,
    private readonly sessions: TicketSessionsUtils,
    private readonly tenants: TenantLoopUtils,
    private readonly errors: ErrorUtils,
  ) {
    super();
  }

  @Interval('answer-listener', FOLLOW_UP_LISTEN_MS)
  listen(): Promise<void> {
    return this.runTick();
  }

  protected runStep(): Promise<void> {
    return this.listenAll();
  }

  protected onTickFailed(error: unknown): void {
    this.logger.error(`answer-listener: ${this.errors.messageOf(error)}`);
  }

  // One organization with work at a time.
  private async listenAll(): Promise<void> {
    await this.tenants.each(
      await this.tickets.tenantsWaitingForAnswers(),
      (tenant) => this.listenIn(tenant),
      (error, { tenantId }) =>
        this.logger.error(`answer-listener: ${tenantId}: ${this.errors.messageOf(error)}`),
    );
  }

  private async listenIn(tenant: TenantRef): Promise<void> {
    const tickets = await this.tickets.waitingForAnswers(tenant);
    for (const ticket of tickets.filter(
      (candidate) =>
        !this.sessions.hasActiveSession(candidate.sessions.map((session) => session.status)),
    )) {
      try {
        await this.listenTo(ticket);
      } catch (error) {
        // Without a working credential there is nothing to listen to; the Connectors page says why.
        if (error instanceof TrackerError && (error.status === undefined || error.status === 401)) {
          return;
        }
        this.logger.warn(
          `Listening to the answers on ${ticket.key} failed: ${this.errors.messageOf(error)}`,
        );
      }
    }
  }

  private async listenTo(ticket: TicketSessions): Promise<void> {
    const since = this.answers.sinceOf(ticket);
    const project = await this.projects.getRecord(ticket.owner, ticket.projectId);
    const { tracker, siteUrl } = this.trackers.siteOf({
      tickets: project.connectors.tickets,
      projectName: project.name,
    });
    const answers = this.answers.answersAfter({
      comments: await tracker.latestComments(ticket.owner, { key: ticket.key, siteUrl }),
      since,
    });
    if (answers.length === 0) {
      return;
    }
    // The follow-up already queued of the ticket, if any, reads them when it starts.
    const run = await this.queue.enqueueFollowUp({
      owner: ticket.owner,
      projectId: ticket.projectId,
      ticketId: ticket.id,
      slot: ticket.slot,
      trigger: 'schedule',
    });
    this.logger.log(`${ticket.key}: written on its tracker, followed up by resolver ${run.slot}`);
  }
}
