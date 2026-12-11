import { describe, expect, test } from 'vitest';
import { BuilderEventsListener } from '../../src/builder/builder-events.listener';
import type { BuilderTicketRepository } from '../../src/builder/builder-ticket.repository';
import type { PlannedTicketsService } from '../../src/builder/planned-tickets.service';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { DomainEventsService } from '../../src/domain-events/domain-events.service';
import type { DomainEvent } from '../../src/domain-events/domain-events.types';
import type { PlanImplementationService } from '../../src/plans/implementation/plan-implementation.service';
import type { PlansService } from '../../src/plans/plans.service';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// What the Builder does with the facts that put a plan's tickets in it (D80): the listener over the
// handlers it registers, no Builder ticket found by the facts of its own flow, and the entries
// recorded.

const ORG = 'org-1';

const listenerOf = () => {
  const handlers = new Map<string, (stored: object) => Promise<void>>();
  const entered: string[] = [];
  const events = {
    on: (name: string, handler: (stored: object) => Promise<void>) => handlers.set(name, handler),
  } as unknown as DomainEventsService;
  const tickets = {
    findByKey: () => Promise.resolve(null),
    findByPlanId: () => Promise.resolve(null),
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
  return { deliver, entered };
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
