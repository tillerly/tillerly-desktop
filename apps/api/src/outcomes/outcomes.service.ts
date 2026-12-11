import { Injectable } from '@nestjs/common';
import { BuilderService } from '../builder/builder.service';
import { assertNoRefusal } from '../common/assert';
import { DomainEventsService } from '../domain-events/domain-events.service';
import type { CurrentMember } from '../members/members.interface';
import { MembersService } from '../members/members.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import { TeamsService } from '../teams/teams.service';
import { TenantsService } from '../tenants/tenants.service';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { INTERRUPTED_ENDINGS, OFFLINE_WAIT } from './outcomes.constants';
import { OutcomesMapper } from './outcomes.mapper';
import type { OutcomesQuery, OutcomesView } from './outcomes.types';
import { OutcomeDaysUtils } from './utils/outcome-days.utils';
import { OutcomeFiguresUtils } from './utils/outcome-figures.utils';
import { OutcomesAccessUtils } from './utils/outcomes-access.utils';

// What the agents delivered over a period and the one before it (D149): composed from the
// modules that own each fact, as the members' activity is, and computed when read. A number of
// statements that does not grow with the days or the rows (D122), in three rounds: who may read what
// and whose stays count, and where the tenant's history begins; the sessions' spend grouped by PostgreSQL, and the merges and waits of the
// window, each placed in its period and bucket by PostgreSQL in the viewer's time zone; then
// the sessions and human actions of the tickets merged, the owners of the pull requests merged and the
// members of the runs that waited.
@Injectable()
export class OutcomesService {
  constructor(
    private readonly teams: TeamsService,
    private readonly members: MembersService,
    private readonly tenants: TenantsService,
    private readonly builder: BuilderService,
    private readonly runs: RunQueriesService,
    private readonly tickets: TicketQueriesService,
    private readonly humanActions: HumanActionsService,
    private readonly events: DomainEventsService,
    private readonly access: OutcomesAccessUtils,
    private readonly days: OutcomeDaysUtils,
    private readonly figures: OutcomeFiguresUtils,
    private readonly mapper: OutcomesMapper,
  ) {}

  async get(viewer: CurrentMember, query: OutcomesQuery): Promise<OutcomesView> {
    const [teams, stays, members, createdAt] = await Promise.all([
      this.teams.list(viewer),
      this.teams.staysOf(viewer),
      this.members.namesIn(viewer),
      this.tenants.createdAtOf(viewer),
    ]);
    const facts = { viewer, kind: query.scope, id: query.id ?? null, teams, stays, members };
    assertNoRefusal(this.access.refusalOf(facts));
    const scope = this.access.scopeOf(facts);
    const days = this.days.daysOf(query);
    const [spend, merged, merges, waits, runnerWaitSince] = await Promise.all([
      this.runs.spendWithin(viewer, {
        window: days.window,
        stays: scope.stays,
        interruptedEndings: INTERRUPTED_ENDINGS,
      }),
      this.builder.mergedWithin(viewer, days.window),
      this.events.ticketMergesWithin(viewer, days.window),
      this.events.waitsWithin(viewer, days.window, OFFLINE_WAIT),
      this.events.firstNamed(viewer, 'RunBlocked'),
    ]);
    const ours = this.figures.ofScope(merged, scope.stays);
    const [ticketRuns, humanActions, owners, spans] = await Promise.all([
      this.runs.ofBuilderTickets(viewer, this.figures.refsOf(ours)),
      this.humanActions.countsByKey(
        viewer,
        ours.map((ticket) => ticket.key),
      ),
      this.tickets.ownersOf(
        viewer,
        merges.map((merge) => merge.ticketId),
      ),
      this.runs.spansOf(
        viewer,
        waits.map((wait) => wait.runId),
      ),
    ]);
    const ledger = this.figures.ledgerOf(ours, ticketRuns, humanActions);
    return this.mapper.toView({
      scope,
      days,
      facts: {
        spend,
        merged: this.mapper.toMergedEvents(ours, ledger),
        pullRequests: this.mapper.toPullRequestEvents(merges, owners),
        waits: this.mapper.toWaitEvents(waits, spans),
      },
      runnerWaitSince,
      historyFrom: this.days.dayIn(createdAt, query.tz),
    });
  }
}
