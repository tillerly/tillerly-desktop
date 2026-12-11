import { DAY_MS, HOUR_MS } from '@tillerly/contracts/common/common.constants';
import type {
  ProjectTicketView,
  ProjectTicketsView,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type {
  BuilderStep,
  BuilderStepState,
  BuilderStepView,
  BuilderTicketDetailView,
  BuilderTicketView,
  WithPlanKey,
} from '@tillerly/contracts/builder/builder.types';
import { builderStepSchema } from '@tillerly/contracts/builder/builder.validators';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { TimeUtils } from '../common/utils/time.utils';
import type { PlansBuilders } from '../plans/plans.builders';
import type { ReassignUtils } from '../reassign/utils/reassign.utils';
import { BRANCH_PREFIX, WORK_IDS } from '../work/work.constants';
import { ACME_IDS, ACME_TICKETS, EXAMPLE_PERSON, ROBIN_IN_ACME } from '../world/world.constants';
import type { FakeMember, TenantSeed } from '../world/world.interface';
import {
  ACTIVE_STATUSES,
  CHECKOUT_STEPS,
  EXAMPLE_CODE_HOST,
  EXAMPLE_SPRINT,
  EXAMPLE_TRACKER,
  EXAMPLE_TRACKER_TICKETS,
  LEDGER_STEPS,
  PASSED_STEP_STATES,
  REACHED_STEP_STATES,
  STARTED_STEPS,
} from './builder.constants';
import type { BuilderState, FakeBuilderTicket, StartedTicket } from './builder.interface';

// The views of the Builder (D132), built from the fake's Builder tickets, every field written; the
// example's tickets, the Acme organization's; and the tracker's tickets Start is made from.
export class BuilderBuilders {
  private readonly seeds: Record<TenantKind, (seed: TenantSeed) => BuilderState> = {
    organization: (seed) => ({
      tickets: [this.checkoutTicket(seed.startedAt), this.ledgerTicket(seed.startedAt)],
    }),
    personal: () => ({ tickets: [] }),
  };

  constructor(
    private readonly plans: PlansBuilders,
    private readonly time: TimeUtils,
    private readonly reassign: ReassignUtils,
  ) {}

  stateOf(seed: TenantSeed): BuilderState {
    return this.seeds[seed.tenant.kind](seed);
  }

  viewOf(ticket: FakeBuilderTicket, reader: FakeMember): BuilderTicketView {
    return {
      id: ticket.id,
      owner: { id: ticket.owner.id, name: ticket.owner.name },
      reassignable: this.reassign.reassignable(ticket.owner.id, reader),
      key: ticket.key,
      summary: ticket.summary,
      projectId: ticket.projectId,
      projectName: this.plans.projectOf(ticket.projectId).name,
      origin: ticket.origin,
      planId: ticket.planId,
      planTicket: ticket.planTicket,
      status: ticket.status,
      currentStep: this.currentStepOf(ticket),
      steps: ticket.steps,
      qaDoneCommit: ticket.qaDoneCommit,
      deliveryTicket: ticket.deliveryTicket,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
    };
  }

  detailOf(ticket: FakeBuilderTicket, reader: FakeMember): BuilderTicketDetailView {
    const view = this.viewOf(ticket, reader);
    return {
      id: view.id,
      owner: view.owner,
      reassignable: view.reassignable,
      key: view.key,
      summary: view.summary,
      projectId: view.projectId,
      projectName: view.projectName,
      origin: view.origin,
      planId: view.planId,
      planTicket: view.planTicket,
      status: view.status,
      currentStep: view.currentStep,
      steps: view.steps,
      qaDoneCommit: view.qaDoneCommit,
      deliveryTicket: view.deliveryTicket,
      createdAt: view.createdAt,
      updatedAt: view.updatedAt,
      timeline: ticket.timeline,
    };
  }

  // A ticket Start put in the Builder, its first session queued.
  startedOf(started: StartedTicket): FakeBuilderTicket {
    const mode = String(started.withPlan) as WithPlanKey;
    return {
      id: started.id,
      owner: started.owner,
      key: started.key,
      summary: started.summary,
      projectId: started.projectId,
      origin: 'started',
      planId: started.planId,
      planTicket: null,
      status: 'active',
      steps: this.stepsOf(STARTED_STEPS[mode], started.runId, started.at),
      qaDoneCommit: null,
      deliveryTicket: null,
      timeline: [{ name: 'RunQueued', at: started.at, state: 'queued' }],
      createdAt: started.at,
      updatedAt: started.at,
    };
  }

  // A Step marked done now, as QA done marks its Step.
  doneStepOf(view: BuilderStepView, at: string): BuilderStepView {
    return {
      step: view.step,
      state: 'done',
      attempt: Math.max(view.attempt, 1),
      detail: view.detail,
      startedAt: view.startedAt ?? at,
      finishedAt: at,
    };
  }

  // The tracker's tickets of the enabled projects, each linked to its Builder ticket when Start put it
  // there; every one startable in either project of the example.
  // Every one is open: `?includeDone=true` lists the same.
  projectTicketsOf(state: BuilderState): ProjectTicketsView {
    const inBuilder = new Map(state.tickets.map((ticket) => [ticket.key, ticket.id]));
    return {
      queries: [
        {
          tracker: EXAMPLE_TRACKER.tracker,
          siteUrl: EXAMPLE_TRACKER.siteUrl,
          query: EXAMPLE_TRACKER.query,
        },
      ],
      tickets: EXAMPLE_TRACKER_TICKETS.map((ticket) =>
        this.projectTicketOf(ticket, inBuilder.get(ticket.key) ?? null),
      ),
      truncated: false,
      accounts: [
        {
          tracker: EXAMPLE_TRACKER.tracker,
          siteUrl: EXAMPLE_TRACKER.siteUrl,
          account: { id: EXAMPLE_TRACKER.account.id, name: EXAMPLE_TRACKER.account.name },
        },
      ],
      unconfigured: [],
      failures: [],
    };
  }

  // The summary of a ticket of the example's tracker, by its key; the key for another.
  summaryOf(key: string): string {
    return EXAMPLE_TRACKER_TICKETS.find((ticket) => ticket.key === key)?.summary ?? key;
  }

  private projectTicketOf(
    ticket: (typeof EXAMPLE_TRACKER_TICKETS)[number],
    builderId: string | null,
  ): ProjectTicketView {
    return {
      key: ticket.key,
      summary: ticket.summary,
      status: 'To Do',
      statusCategory: 'todo',
      issueType: ticket.issueType,
      priority: ticket.priority,
      assignee: EXAMPLE_TRACKER.account.name,
      assigneeId: EXAMPLE_TRACKER.account.id,
      labels: [],
      components: [],
      projectKey: EXAMPLE_TRACKER.projectKey,
      isEpic: false,
      updated: null,
      sprints: [EXAMPLE_SPRINT],
      site: {
        tracker: EXAMPLE_TRACKER.tracker,
        siteUrl: EXAMPLE_TRACKER.siteUrl,
        ticketUrlTemplate: { template: EXAMPLE_TRACKER.ticketPage, keyPattern: null },
      },
      epicKey: null,
      epicSummary: null,
      sprint: EXAMPLE_SPRINT,
      repositories: [ACME_IDS.storefront, ACME_IDS.ledger].map((id) => ({
        id,
        name: this.plans.projectOf(id).name,
        read: true,
        codeHost: { key: EXAMPLE_CODE_HOST.key, name: EXAMPLE_CODE_HOST.name },
      })),
      newBranch: `${BRANCH_PREFIX}${ticket.key}`,
      plan: null,
      builder: builderId === null ? null : { id: builderId },
      tracked: null,
    };
  }

  // The first Step neither done nor skipped, while the ticket is active; none once it is done or
  // declined.
  private currentStepOf(ticket: FakeBuilderTicket): BuilderStep | null {
    const current = ticket.steps.find((step) => !PASSED_STEP_STATES.has(step.state));
    return ACTIVE_STATUSES.has(ticket.status) ? (current?.step ?? null) : null;
  }

  // The seven Steps in their order, each in its state; a Step reached with the session it ran.
  private stepsOf(
    states: readonly BuilderStepState[],
    runId: string,
    at: string,
  ): BuilderStepView[] {
    return builderStepSchema.options.map((step, index) =>
      this.stepOf(step, states[index] ?? 'pending', runId, at),
    );
  }

  private stepOf(
    step: BuilderStep,
    state: BuilderStepState,
    runId: string,
    at: string,
  ): BuilderStepView {
    const reached = REACHED_STEP_STATES.has(state);
    return {
      step,
      state,
      attempt: reached ? 1 : 0,
      detail: reached ? { runId } : {},
      startedAt: reached ? at : null,
      finishedAt: null,
    };
  }

  // ACME-101: Robin's, its own plan the example's, the planner's question waiting for them.
  private checkoutTicket(startedAt: Date): FakeBuilderTicket {
    const ago = (ms: number): string => this.time.isoBefore(startedAt, ms);
    return {
      id: ACME_IDS.builderCheckout,
      owner: { id: ROBIN_IN_ACME.id, name: EXAMPLE_PERSON.name },
      key: ACME_TICKETS.checkout,
      summary: this.summaryOf(ACME_TICKETS.checkout),
      projectId: ACME_IDS.storefront,
      origin: 'started',
      planId: ACME_IDS.checkoutPlan,
      planTicket: null,
      status: 'active',
      steps: this.stepsOf(CHECKOUT_STEPS, ACME_IDS.plannerEnded, ago(3 * DAY_MS)),
      qaDoneCommit: null,
      deliveryTicket: null,
      timeline: [
        { name: 'RunQueued', at: ago(3 * DAY_MS), state: 'queued' },
        { name: 'RunStarted', at: ago(3 * DAY_MS - HOUR_MS / 2), state: 'running' },
        { name: 'RunFinished', at: ago(3 * DAY_MS - HOUR_MS), state: 'succeeded' },
      ],
      createdAt: ago(3 * DAY_MS),
      updatedAt: ago(3 * DAY_MS - HOUR_MS),
    };
  }

  // ACME-102: Robin's too, started without a plan, its resolver running.
  private ledgerTicket(startedAt: Date): FakeBuilderTicket {
    const ago = (ms: number): string => this.time.isoBefore(startedAt, ms);
    return {
      id: ACME_IDS.builderLedger,
      owner: { id: ROBIN_IN_ACME.id, name: EXAMPLE_PERSON.name },
      key: ACME_TICKETS.ledger,
      summary: this.summaryOf(ACME_TICKETS.ledger),
      projectId: ACME_IDS.ledger,
      origin: 'started',
      planId: null,
      planTicket: null,
      status: 'active',
      steps: this.stepsOf(LEDGER_STEPS, ACME_IDS.resolverRunning, ago(2 * HOUR_MS)),
      qaDoneCommit: null,
      deliveryTicket: { id: WORK_IDS.ledgerTicket, resumeAs: null },
      timeline: [
        { name: 'RunQueued', at: ago(2 * HOUR_MS), state: 'queued' },
        { name: 'RunStarted', at: ago(2 * HOUR_MS - HOUR_MS / 4), state: 'running' },
      ],
      createdAt: ago(2 * HOUR_MS),
      updatedAt: ago(HOUR_MS),
    };
  }
}
