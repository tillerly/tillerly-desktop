import type {
  BuilderTicketDetailView,
  BuilderTicketView,
  BuilderTicketsQuery,
  StartBuilderTicketBody,
  WithPlanKey,
} from '@tillerly/contracts/builder/builder.types';
import type { ProjectTicketsView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { PlansService } from '../plans/plans.service';
import type { BuilderTicketOfPlan } from '../plans/plans.interface';
import type { SessionStarter } from '../sessions/session-starter.port';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { PersonInTenant } from '../world/world.interface';
import type { BuilderBuilders } from './builder.builders';
import {
  BUILDER_ID_PREFIX,
  BUILDER_NOT_FOUND,
  FIRST_ACTOR,
  QA_STEP,
  UNKNOWN_COMMIT,
} from './builder.constants';
import type { BuilderState, FakeBuilderTicket } from './builder.interface';

// The Builder in memory (D132, D172): Start puts a ticket in it and starts its first session —
// the planner on a plan of its own, or a resolver at once without one —; QA done marks its QA Step;
// a cancel takes it out. No rule of the domain: a ticket already in the Builder may be started again.
export class BuilderService {
  // The plan a ticket started is worked from: one of its own with a plan, none without.
  private readonly plansOfStart: Record<
    WithPlanKey,
    (asker: PersonInTenant, ticket: BuilderTicketOfPlan) => string | null
  > = {
    true: (asker, ticket) => this.plans.ofBuilderTicket(asker, ticket),
    undefined: (asker, ticket) => this.plans.ofBuilderTicket(asker, ticket),
    false: () => null,
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<BuilderState>,
    private readonly builders: BuilderBuilders,
    private readonly rows: RowsUtils,
    private readonly plans: PlansService,
    private readonly sessions: SessionStarter,
  ) {}

  list(asker: PersonInTenant, query: BuilderTicketsQuery): BuilderTicketView[] {
    return this.stateOf(asker)
      .tickets.filter((ticket) => query.status === undefined || ticket.status === query.status)
      .map((ticket) => this.builders.viewOf(ticket, asker.member));
  }

  detail(asker: PersonInTenant, id: string): BuilderTicketDetailView {
    return this.builders.detailOf(this.ticket(asker, id), asker.member);
  }

  // Start Workflow: the ticket in the Builder, its first session started.
  start(asker: PersonInTenant, body: StartBuilderTicketBody): BuilderTicketDetailView {
    const mode = String(body.withPlan) as WithPlanKey;
    const of: BuilderTicketOfPlan = {
      id: this.world.nextId(BUILDER_ID_PREFIX),
      key: body.key,
      summary: this.builders.summaryOf(body.key),
      projectId: body.projectId,
    };
    const planId = this.plansOfStart[mode](asker, of);
    const run = this.sessions.start({
      asker,
      actorType: FIRST_ACTOR[mode],
      projectId: body.projectId,
      planId,
      ticketKey: body.key,
      prompt: of.summary,
    });
    const ticket = this.builders.startedOf({
      id: of.id,
      owner: { id: asker.member.id, name: asker.user.name },
      key: of.key,
      summary: of.summary,
      projectId: of.projectId,
      planId,
      runId: run.id,
      withPlan: body.withPlan,
      at: run.queuedAt,
    });
    const state = this.stateOf(asker);
    state.tickets = state.tickets.concat(ticket);
    return this.builders.detailOf(ticket, asker.member);
  }

  // QA done: its QA Step done, on the head commit — which the fake, following no code host, names
  // HEAD.
  qaDone(asker: PersonInTenant, id: string): BuilderTicketDetailView {
    const ticket = this.ticket(asker, id);
    const at = this.world.now();
    ticket.steps = ticket.steps.map((step) =>
      step.step === QA_STEP ? this.builders.doneStepOf(step, at) : step,
    );
    ticket.qaDoneCommit = UNKNOWN_COMMIT;
    ticket.updatedAt = at;
    return this.builders.detailOf(ticket, asker.member);
  }

  cancel(asker: PersonInTenant, id: string): void {
    const state = this.stateOf(asker);
    state.tickets = this.rows.removed(state.tickets, id, BUILDER_NOT_FOUND);
  }

  projectTickets(asker: PersonInTenant): ProjectTicketsView {
    return this.builders.projectTicketsOf(this.stateOf(asker));
  }

  private ticket(asker: PersonInTenant, id: string): FakeBuilderTicket {
    return this.rows.found(this.stateOf(asker).tickets, id, BUILDER_NOT_FOUND);
  }

  private stateOf(asker: PersonInTenant): BuilderState {
    return this.store.of(asker.tenant.id);
  }
}
