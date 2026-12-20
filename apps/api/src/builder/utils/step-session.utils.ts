import { Injectable } from '@nestjs/common';
import { BUILDER_STEP_OF } from '../../actors/actor-definitions.constants';
import type { ActorBuilderStep } from '../../actors/actors.types';
import type { ActiveTicketRun, BuilderTicketRunRefs } from '../../runs/views/views.interface';
import { QUEUED_FROM } from '../builder.constants';
import type { BuilderStepRecord, BuilderTicketRecord, ShownStep } from '../builder.interface';

// What a Builder ticket's Step says while its session waits to start (D219): queued, with the
// session's blocked reason, until it starts — derived from the sessions, never stored. One rule for
// the planner's, the publisher's and the resolver's Steps: a session moves the Step its actor's
// definition names (BUILDER_STEP_OF).
@Injectable()
export class StepSessionUtils {
  // Whether a session is of the ticket, by the Step it moves: the planner and the publisher work on the
  // ticket's own plan — never on the plan of Plans a planned ticket is of, shared by its tickets —;
  // a resolver on its T1, on the planned ticket it is, or follows its key up; a triage on none.
  private readonly ofTicket: Readonly<
    Record<ActorBuilderStep, (run: ActiveTicketRun, ticket: BuilderTicketRecord) => boolean>
  > = {
    plan: (run, ticket) => this.same(run.planId, ticket.planId),
    publish: (run, ticket) => this.same(run.planId, ticket.planId),
    resolve: (run, ticket) =>
      this.same(run.planTicketPlanId, ticket.planId) ||
      this.same(run.planTicketId, ticket.planTicket?.id ?? null) ||
      run.followUpKey === ticket.key,
    none: () => false,
  };

  // What links the sessions to the tickets: their own plans, the planned tickets they are, their keys.
  refsOf(tickets: readonly BuilderTicketRecord[]): BuilderTicketRunRefs {
    return {
      planIds: this.known(tickets.map((ticket) => ticket.planId)),
      planTicketIds: this.known(tickets.map((ticket) => ticket.planTicket?.id ?? null)),
      keys: tickets.map((ticket) => ticket.key),
    };
  }

  // A ticket's Steps in the states they show: each queued, with the blocked reason of its first
  // session queued, while one of its sessions waits to start and none of them runs, from a state its
  // session's start moves it out of (QUEUED_FROM); else in its stored state, with no reason.
  shownStepsOf(ticket: BuilderTicketRecord, sessions: readonly ActiveTicketRun[]): ShownStep[] {
    const own = sessions.filter((run) =>
      this.ofTicket[BUILDER_STEP_OF[run.actorType]](run, ticket),
    );
    return ticket.steps.map((record) =>
      this.shownOf(
        record,
        own.filter((run) => BUILDER_STEP_OF[run.actorType] === record.step),
      ),
    );
  }

  private shownOf(record: BuilderStepRecord, sessions: readonly ActiveTicketRun[]): ShownStep {
    const queued = sessions.find((run) => run.status === 'queued');
    const waits =
      queued !== undefined &&
      !sessions.some((run) => run.status === 'running') &&
      QUEUED_FROM[record.step].has(record.state);
    return waits
      ? { record, state: 'queued', blockedReason: queued.blockedReason }
      : { record, state: record.state, blockedReason: null };
  }

  // Two links are one only when both are known.
  private same(a: string | null, b: string | null): boolean {
    return a !== null && a === b;
  }

  // The links that are known, the ones to read.
  private known(ids: readonly (string | null)[]): string[] {
    return ids.filter((id): id is string => id !== null);
  }
}
