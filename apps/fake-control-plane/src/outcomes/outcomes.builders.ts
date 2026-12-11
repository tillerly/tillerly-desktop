import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { DAY_MS } from '@tillerly/contracts/common/common.constants';
import type {
  OutcomeFiguresView,
  OutcomePeriodView,
  OutcomeScopeKind,
  OutcomeSubjectView,
  OutcomesView,
} from '@tillerly/contracts/outcomes/outcomes.types';
import { actorTypeSchema } from '@tillerly/contracts/actors/actors.validators';
import type { AcmeWorld } from '../world/acme-world';
import {
  EXAMPLE_DAYS,
  FOLLOW_UPS_PER_TICKET,
  HISTORY_DAYS,
  HUMAN_ACTIONS_PER_TICKET,
  RUNNER_WAIT_MEDIAN_MS,
  TIME_TO_MERGE_MEDIAN_MS,
} from './outcomes.constants';
import type { BreakdownShare, DaySums, ExampleDay, OutcomesAsked } from './outcomes.interface';
import type { CalendarUtils } from './utils/calendar.utils';

// GET /api/tenants/:tenantId/outcomes (D149): the example's few days of figures, grouped as asked,
// the period before of the same length, and the breakdown — by team for the organization, by member
// for a team, none for a member —, each row a share of the scope's figures. Every field written.
export class OutcomesBuilders {
  // Whose figures they are, by the scope asked.
  private readonly subjects: Record<
    OutcomeScopeKind,
    (asked: OutcomesAsked) => OutcomeSubjectView
  > = {
    organization: ({ person }) => ({
      kind: 'organization',
      id: person.tenant.id,
      name: person.tenant.name,
    }),
    team: ({ query, person }) => ({
      kind: 'team',
      id: query.id ?? '',
      name: this.world.teamOf(person.tenant.id, query.id ?? '')?.name ?? null,
    }),
    member: ({ query, person }) => this.memberSubject(query.id ?? person.member.id),
  };

  // The breakdown's rows, by the scope asked: each team, each member of the team, none.
  private readonly breakdowns: Record<
    OutcomeScopeKind,
    (asked: OutcomesAsked) => BreakdownShare[]
  > = {
    organization: ({ person }) => {
      const teams = this.world.teamsOf(person.tenant.id);
      return teams.map((team) => ({
        subject: { kind: 'team', id: team.id, name: team.name },
        share: 1 / teams.length,
      }));
    },
    team: ({ query, person }) => {
      const seats = this.world.teamOf(person.tenant.id, query.id ?? '')?.members ?? [];
      return seats.map((seat) => ({
        subject: this.memberSubject(seat.memberId),
        share: 1 / seats.length,
      }));
    },
    member: () => [],
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly calendar: CalendarUtils,
  ) {}

  outcomesOf(asked: OutcomesAsked): OutcomesView {
    const { from, to, bucket } = asked.query;
    const length = this.calendar.daysOf(from, to);
    const previousTo = this.calendar.plus(from, -1);
    const current = this.periodOf(from, to, asked);
    return {
      subject: this.subjects[asked.query.scope](asked),
      bucket,
      tz: asked.query.tz,
      current,
      previous: this.periodOf(this.calendar.plus(previousTo, 1 - length), previousTo, asked),
      breakdown: this.breakdowns[asked.query.scope](asked)
        .map((row) => ({ subject: row.subject, figures: this.figuresOf(from, to, row.share) }))
        .sort((first, second) => second.figures.spentUsd - first.figures.spentUsd),
      runnerWaitSince: this.world.isoAgo(HISTORY_DAYS * DAY_MS),
      historyFrom: this.calendar.dayOf(
        new Date(Date.parse(this.world.isoAgo(HISTORY_DAYS * DAY_MS))),
      ),
    };
  }

  private periodOf(from: string, to: string, asked: OutcomesAsked): OutcomePeriodView {
    const bucket = asked.query.bucket;
    return {
      from,
      to,
      totals: this.figuresOf(from, to, 1),
      series: this.calendar.bucketStarts(from, to, bucket).map((start) => {
        const days = this.calendar.daysOfBucket(start, bucket, from, to);
        return { start, figures: this.shaped(this.sumsOf(days), 1) };
      }),
    };
  }

  private figuresOf(from: string, to: string, share: number): OutcomeFiguresView {
    return this.shaped(this.sumsOf(this.calendar.daysFrom(from, to)), share);
  }

  // The example days among some calendar days, summed.
  private sumsOf(days: readonly string[]): DaySums {
    const today = this.calendar.dayOf(this.world.startedAt);
    const kept = EXAMPLE_DAYS.filter((day) =>
      days.includes(this.calendar.plus(today, -day.daysAgo)),
    );
    const total = (read: (day: ExampleDay) => number): number =>
      kept.reduce((sum, day) => sum + read(day), 0);
    return {
      spentByAgent: this.byAgent((agent) => total((day) => day.spentByAgent[agent])),
      spentOnMergedUsd: total((day) => day.spentOnMergedUsd),
      sessions: total((day) => day.sessions),
      merged: total((day) => day.merged),
      pullRequestsMerged: total((day) => day.pullRequestsMerged),
      interruptedSessions: total((day) => day.interruptedSessions),
    };
  }

  // The figures of some sums, at a share of them (a row of the breakdown): what divides by the
  // merged tickets, and the medians, are null with nothing merged.
  private shaped(sums: DaySums, share: number): OutcomeFiguresView {
    const merged = Math.round(sums.merged * share);
    const spentByAgent = actorTypeSchema.options.map((agent) => ({
      agent,
      spentUsd: this.money(sums.spentByAgent[agent] * share),
    }));
    const spentOnMergedUsd = this.money(sums.spentOnMergedUsd * share);
    const some = merged > 0;
    return {
      spentUsd: this.money(spentByAgent.reduce((sum, agent) => sum + agent.spentUsd, 0)),
      spentOnMergedUsd,
      spentByAgent,
      sessions: Math.round(sums.sessions * share),
      merged,
      pullRequestsMerged: Math.round(sums.pullRequestsMerged * share),
      timeToMergeMedianMs: some ? TIME_TO_MERGE_MEDIAN_MS : null,
      costPerMergedTicketUsd: some ? this.money(spentOnMergedUsd / merged) : null,
      followUpsPerTicket: some ? FOLLOW_UPS_PER_TICKET : null,
      humanActionsPerTicket: some ? HUMAN_ACTIONS_PER_TICKET : null,
      interruptedSessions: Math.round(sums.interruptedSessions * share),
      runnerWaitMedianMs: sums.sessions > 0 ? RUNNER_WAIT_MEDIAN_MS : null,
    };
  }

  private byAgent(read: (agent: ActorType) => number): Record<ActorType, number> {
    return {
      triage: read('triage'),
      resolver: read('resolver'),
      planner: read('planner'),
      publisher: read('publisher'),
    };
  }

  private memberSubject(memberId: string): OutcomeSubjectView {
    return {
      kind: 'member',
      id: memberId,
      name: this.world.userOfMember(memberId)?.name ?? null,
    };
  }

  private money(usd: number): number {
    return Math.round(usd * 100) / 100;
  }
}
