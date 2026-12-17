import { describe, expect, test } from 'vitest';
import { BuilderEventsListener } from '../../src/builder/builder-events.listener';
import type { BuilderTicketRepository } from '../../src/builder/builder-ticket.repository';
import type { PlannedTicketsService } from '../../src/builder/planned-tickets.service';
import type {
  BuilderReactionInput,
  BuilderTicketRecord,
} from '../../src/builder/builder.interface';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { DomainEventsService } from '../../src/domain-events/domain-events.service';
import type { DomainEvent } from '../../src/domain-events/domain-events.types';
import type { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import type { PlansService } from '../../src/plans/plans.service';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';

// What the Builder does with the facts that put a plan's tickets in it (D80): the listener over the
// handlers it registers, no Builder ticket found by the facts of its own flow, and the entries
// recorded. And a head commit delivered late: the listener reads the head the ticket is at now.

const ORG = 'org-1';

// The Builder ticket of PAY-1, its CI Step on a head commit.
const followedAt = (commit: string) =>
  ({
    id: 'builder-1',
    key: 'PAY-1',
    planId: null,
    steps: [{ step: 'ci', state: 'running', attempt: 1, detail: { commit } }],
  }) as unknown as BuilderTicketRecord;

const listenerOf = (found: BuilderTicketRecord | null = null, headCommit: string | null = null) => {
  const applied: BuilderReactionInput[] = [];
  const handlers = new Map<string, (stored: object) => Promise<void>>();
  const entered: string[] = [];
  const events = {
    on: (name: string, handler: (stored: object) => Promise<void>) => handlers.set(name, handler),
  } as unknown as DomainEventsService;
  const tickets = {
    findByKey: () => Promise.resolve(found),
    findByPlanId: () => Promise.resolve(null),
    apply: (input: BuilderReactionInput) => Promise.resolve(void applied.push(input)),
  } as unknown as BuilderTicketRepository;
  const planned = {
    enterPlan: (_tenant: object, planId: string) => Promise.resolve(void entered.push(planId)),
    enterKey: (_tenant: object, key: string) => Promise.resolve(void entered.push(key)),
  } as unknown as PlannedTicketsService;
  new BuilderEventsListener(
    events,
    tickets,
    new BuilderFlowUtils(new OptionalUtils()),
    {} as PlansService,
    {} as PlanImplementationService,
    planned,
    { findByKey: () => Promise.resolve({ headCommit }) } as unknown as TicketQueriesService,
    new ErrorUtils(),
  ).onModuleInit();
  const deliver = (event: DomainEvent, subjectKey: string | null = null) =>
    handlers.get(event.name)?.({
      id: 1,
      tenantId: ORG,
      subjectKey,
      createdAt: new Date(),
      event,
    });
  return { deliver, entered, applied };
};

const run = (planTicketId: string | null) => ({
  runId: 'run-1',
  actorType: 'resolver' as const,
  status: 'queued' as const,
  projectId: 'p-checkout',
  planId: null,
  planTicketId,
  followUpTicketId: null,
  error: null,
});

describe('BuilderEventsListener: the facts that put a plan’s tickets in the Builder (D80)', () => {
  test('Given Implement on a plan, when its fact is delivered, then the plan’s tickets enter', async () => {
    const { deliver, entered } = listenerOf();

    await deliver({ name: 'ImplementationRequested', payload: { planId: 'plan-1' } });

    expect(entered).toEqual(['plan-1']);
  });

  test('Given a session queued on a plan ticket, and one queued on no plan ticket, when their facts are delivered, then only the first one’s key enters', async () => {
    const { deliver, entered } = listenerOf();

    await deliver({ name: 'RunQueued', payload: run('ticket-2') }, 'PAY-2');
    await deliver({ name: 'RunQueued', payload: run(null) }, 'PAY-3');

    expect(entered).toEqual(['PAY-2']);
  });
});

describe('BuilderEventsListener: a head commit delivered after a newer one', () => {
  test('Given a head commit whose delivery failed and a newer one delivered since, when the first is delivered again, then the CI Step stays on the newer; the head the ticket is at moves it', async () => {
    const payload = (commit: string) => ({ ticketId: 'ticket-1', projectId: 'p-checkout', commit });
    const late = listenerOf(followedAt('newer'), 'newer');
    const current = listenerOf(followedAt('older'), 'newer');

    await late.deliver({ name: 'HeadCommitChanged', payload: payload('older') }, 'PAY-1');
    await current.deliver({ name: 'HeadCommitChanged', payload: payload('newer') }, 'PAY-1');

    expect(late.applied.map(({ reaction }) => reaction.changes)).toEqual([[]]);
    expect(
      current.applied.flatMap(({ reaction }) =>
        reaction.changes.map(({ step, state }) => `${step}:${state}`),
      ),
    ).toEqual(['ci:waiting', 'qa:pending']);
  });
});
