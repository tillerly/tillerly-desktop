import { Injectable } from '@nestjs/common';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { RunQueriesService } from '../../runs/views/run-queries.service';
import { TicketQueriesService } from '../../work/tickets/ticket-queries.service';
import { PlanMapper } from '../plan.mapper';
import type { PlanRecord, PlanSummaryRecord } from '../plans.interface';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import { TicketSummaryUtils } from '../publishing/utils/ticket-summary.utils';
import { ImplementationStateUtils } from './utils/implementation-state.utils';
import type { PlanTicketView } from '../plans.types';

// The tickets of a plan as the dashboard, the drafts and the implementation read them: each with its
// summary on its tracker and where its implementation is — drafted, waiting for its blockers, in a
// resolver session, or followed as a ticket of the resolvers.
@Injectable()
export class PlanTicketViewsService {
  constructor(
    private readonly tickets: TicketQueriesService,
    private readonly runs: RunQueriesService,
    private readonly mapper: PlanMapper,
    private readonly states: ImplementationStateUtils,
    private readonly summaries: TicketSummaryUtils,
    private readonly codeHosts: CodeHostsService,
  ) {}

  async of(plan: PlanRecord): Promise<PlanTicketView[]> {
    const published = plan.tickets.flatMap((ticket) =>
      ticket.ticketKey ? [ticket.ticketKey] : [],
    );
    const [tracked, runs] = await Promise.all([
      this.tickets.byKeys(plan.owner, published),
      this.runs.runsOfPlanTickets(plan.tickets.map((ticket) => ticket.id)),
    ]);
    return plan.tickets.map((ticket) => {
      const lastRun = runs.find((run) => run.planTicketId === ticket.id) ?? null;
      const own = this.states.trackedOf(ticket, tracked);
      return this.mapper.toTicketView(ticket, {
        trackerSummary: this.summaries.ofTicket(ticket),
        implementation: {
          ...this.states.stateOf(
            this.states.inputOf({ plan, ticket, tracked, lastRunStatus: lastRun?.status ?? null }),
          ),
          runId: lastRun?.id ?? null,
          pullRequestId: own?.pullRequestId ?? null,
          pullRequestUrl: this.codeHosts.pullRequestUrlOf({
            codeHost: ticket.project.codeHost,
            repo: ticket.project.codeHostRepo,
            id: own?.pullRequestId ?? null,
          }),
        },
      });
    });
  }

  // How many tickets of each plan the resolvers merged, in the order of the plans: the resolvers'
  // tickets of a whole page read in one statement (D122).
  async mergedCountsOf(
    tenant: TenantRef,
    plans: readonly Pick<PlanSummaryRecord, 'tickets'>[],
  ): Promise<number[]> {
    const tracked = await this.tickets.byKeys(
      tenant,
      plans.flatMap((plan) => plan.tickets.flatMap((ticket) => ticket.ticketKey ?? [])),
    );
    return plans.map((plan) => this.states.mergedCountOf(plan.tickets, tracked));
  }
}
