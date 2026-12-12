import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { TicketTrackersService } from '../connectors/trackers/ticket-trackers.service';
import type { TrackerSite } from '../connectors/trackers/trackers.interface';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { ANSWER_LISTEN_MS, ANSWER_LISTENER } from './follow-up.constants';
import type { AnswersOutcome } from './follow-up.types';
import type { TicketSessions } from '../work/work.interface';
import { TicketAnswersUtils } from './utils/ticket-answers.utils';
import { VendorFailureUtils } from '../connectors/utils/vendor-failure.utils';
import { TicketSessionsUtils } from '../work/tickets/utils/ticket-sessions.utils';
import { TenantPeriodicJob } from '../tenancy/tenant-periodic-job';
import type { TenantRef } from '../tenancy/tenancy.interface';

// Listens, on their tracker, to the tickets whose pull request is open (D82): when someone writes on
// the ticket, the resolver that holds it follows it up right away — a review that reads it. A ticket
// waiting for a human is answered in Work instead, which resumes it (D159). Each ticket comes with its
// project's tracker, in the query of the tickets (D192).
@Injectable()
export class AnswerListenerService extends TenantPeriodicJob {
  protected readonly loopName = ANSWER_LISTENER;
  protected readonly logger = new Logger('AnswerListenerService');

  // What the comments read on a ticket's tracker do.
  private readonly outcomes: Record<AnswersOutcome, (ticket: TicketSessions) => Promise<void>> = {
    none: () => Promise.resolve(),
    answered: (ticket) => this.followUp(ticket),
  };

  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly trackers: TicketTrackersService,
    private readonly queue: RunQueueService,
    private readonly answers: TicketAnswersUtils,
    private readonly sessions: TicketSessionsUtils,
    private readonly failures: VendorFailureUtils,
  ) {
    super();
  }

  @Interval(ANSWER_LISTENER, ANSWER_LISTEN_MS)
  listen(): Promise<void> {
    return this.runTick();
  }

  protected tenantsWithWork(): Promise<TenantRef[]> {
    return this.tickets.tenantsWaitingForAnswers();
  }

  protected causeOf(error: unknown): string | null {
    return this.failures.causeOf(error);
  }

  // The tickets no session works on: one that fails alone is logged, and the others are listened to;
  // a tracker that cannot be read at all ends the organization's share of the tick.
  protected async runIn(tenant: TenantRef): Promise<void> {
    const waiting = await this.tickets.waitingForAnswers(tenant);
    for (const { ticket, trackerSite } of waiting.filter(
      (candidate) =>
        !this.sessions.hasActiveSession(candidate.ticket.sessions.map((session) => session.status)),
    )) {
      await this.failures.isolate({
        work: () => this.listenTo(ticket, trackerSite),
        skipped: (cause) => this.logger.warn(`${ANSWER_LISTENER}: ${ticket.key}: ${cause}`),
      });
    }
  }

  private async listenTo(ticket: TicketSessions, site: TrackerSite): Promise<void> {
    const since = this.answers.sinceOf(ticket);
    const { tracker, siteUrl } = this.trackers.siteOf(site);
    const answers = this.answers.answersAfter({
      comments: await tracker.latestComments(ticket.owner, { key: ticket.key, siteUrl }),
      since,
    });
    await this.outcomes[this.answers.outcomeOf(answers)](ticket);
  }

  // The follow-up already queued of the ticket, if any, reads them when it starts (D60).
  private async followUp(ticket: TicketSessions): Promise<void> {
    const run = await this.queue.enqueueFollowUp(ticket, 'schedule');
    this.logger.log(`${ticket.key}: written on its tracker, followed up by resolver ${run.slot}`);
  }
}
