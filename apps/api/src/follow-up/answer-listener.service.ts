import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { TicketTrackersService } from '../connectors/trackers/ticket-trackers.service';
import type { TrackerSite } from '../connectors/trackers/trackers.interface';
import { RunQueueService } from '../runs/queue/run-queue.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { ANSWER_LISTEN_MS, ANSWER_LISTENER } from './follow-up.constants';
import type { AnswersOutcome } from './follow-up.types';
import type { TicketSessions, WaitingTicket } from '../work/work.interface';
import { TicketAnswersUtils } from './utils/ticket-answers.utils';
import { WaitingTicketsUtils } from './utils/waiting-tickets.utils';
import { ErrorUtils } from '../common/utils/error.utils';
import { VendorFailureUtils } from '../connectors/utils/vendor-failure.utils';
import { TicketSessionsUtils } from '../work/tickets/utils/ticket-sessions.utils';
import { TenantPeriodicJob } from '../tenancy/tenant-periodic-job';
import type { TenantRef } from '../tenancy/tenancy.interface';

// Listens, on their tracker, to the tickets whose pull request is open (D82): when someone writes on
// the ticket, the resolver that holds it follows it up right away — a review that reads it —; where
// anyone may write, only for who the tracker says is heard (D212). A ticket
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
    private readonly waiting: WaitingTicketsUtils,
    private readonly errors: ErrorUtils,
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

  protected causeOf(error: unknown): string {
    return this.errors.messageOf(error);
  }

  // The tickets no session works on, one credential after the other: one that reads nothing at all —
  // missing, expired, refused, its tracker not reached — ends the share of its own tickets alone, and
  // the other members' and the other trackers' are listened to.
  protected async runIn(tenant: TenantRef): Promise<void> {
    const free = (await this.tickets.waitingForAnswers(tenant)).filter(
      ({ ticket }) =>
        !this.sessions.hasActiveSession(ticket.sessions.map((session) => session.status)),
    );
    for (const tickets of this.waiting.byCredential(free)) {
      await this.failures.endingAlone(() => this.listenToEach(tickets));
    }
  }

  // The tickets one credential reads: one that fails alone is logged, and the others are listened to.
  private async listenToEach(tickets: readonly WaitingTicket[]): Promise<void> {
    for (const { ticket, trackerSite } of tickets) {
      await this.failures.isolate({
        work: () => this.listenTo(ticket, trackerSite),
        skipped: (cause) => this.logger.warn(`${ANSWER_LISTENER}: ${ticket.key}: ${cause}`),
      });
    }
  }

  private async listenTo(ticket: TicketSessions, site: TrackerSite): Promise<void> {
    const since = this.answers.sinceOf(ticket);
    const { tracker, siteUrl } = this.trackers.siteOf(site);
    const comments = this.answers.answersAfter({
      comments: await tracker.latestComments(ticket.owner, { key: ticket.key, siteUrl }),
      since,
    });
    if (comments.length === 0) return;
    const heard = await tracker.heardAmong(ticket.owner, { key: ticket.key, siteUrl, comments });
    await this.outcomes[this.answers.outcomeOf(heard)](ticket);
  }

  // The follow-up already queued of the ticket, if any, reads them when it starts (D60).
  private async followUp(ticket: TicketSessions): Promise<void> {
    const run = await this.queue.enqueueFollowUp(ticket, 'schedule');
    this.logger.log(`${ticket.key}: written on its tracker, followed up by resolver ${run.slot}`);
  }
}
