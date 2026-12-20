import { describe, expect, test } from 'vitest';
import { BUILDER_FLOW, START_STATES } from '../../src/builder/builder.constants';
import type { BuilderTicketRecord } from '../../src/builder/builder.interface';
import type { BuilderStep, BuilderStepState } from '../../src/builder/builder.types';
import { StepSessionUtils } from '../../src/builder/utils/step-session.utils';
import type { ActorType } from '../../src/actors/actors.types';
import type { ActiveTicketRun } from '../../src/runs/views/views.interface';
import { OWNER } from '../tenancy/owner-fixtures';

// Proves `StepSessionUtils` (D219): a Step says queued, with its session's blocked reason, while a
// session of it waits to start and none of them runs — the planner's and the publisher's on the
// ticket's own plan, the resolver's on its T1, its planned ticket or its key —, only from a state the
// session's start moves it out of, with the reason of the first queued; a session of another ticket —
// a follow-up of another key included, whose unknown links are no link —, of the plan of Plans a
// planned ticket is of, or of the triage moves nothing; and what links the sessions to a list of
// tickets.
const utils = new StepSessionUtils();

type StepStates = Partial<Record<BuilderStep, BuilderStepState>>;

interface TicketShape {
  states: StepStates;
  planId: string | null;
  planTicketId: string | null;
}

const STARTED: TicketShape = { states: {}, planId: 'plan-1', planTicketId: null };

const ticketOf = ({ states, planId, planTicketId }: TicketShape): BuilderTicketRecord => ({
  id: 'bt-1',
  tenantId: OWNER.tenantId,
  owner: OWNER,
  key: 'PAY-7',
  summary: 'Checkout fails',
  projectId: 'p-1',
  projectName: 'checkout',
  origin: planTicketId === null ? 'started' : 'planned',
  planId,
  planTicket:
    planTicketId === null
      ? null
      : { id: planTicketId, planId: 'plans-plan', planTitle: 'Refunds', position: 2 },
  status: 'active',
  qaDoneCommit: null,
  qaDoneAt: null,
  closedAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  steps: BUILDER_FLOW.map((step) => ({
    step,
    state: states[step] ?? START_STATES.started[step],
    attempt: 0,
    detail: {},
    startedAt: null,
    finishedAt: null,
  })),
});

interface SessionShape {
  actorType: ActorType;
  status: 'queued' | 'running';
  blockedReason: string | null;
  planId: string | null;
  planTicketId: string | null;
  planTicketPlanId: string | null;
  followUpKey: string | null;
}

const session = (shape: SessionShape): ActiveTicketRun => ({
  actorType: shape.actorType,
  status: shape.status,
  blockedReason: shape.blockedReason,
  planId: shape.planId,
  planTicketId: shape.planTicketId,
  planTicketPlanId: shape.planTicketPlanId,
  followUpKey: shape.followUpKey,
});

const OFFLINE = 'Your machine is offline: open Tillerly Desktop on it';

const plannerTurn = (status: 'queued' | 'running', planId: string | null = 'plan-1') =>
  session({
    actorType: 'planner',
    status,
    blockedReason: status === 'queued' ? OFFLINE : null,
    planId,
    planTicketId: null,
    planTicketPlanId: null,
    followUpKey: null,
  });

const resolverOn = (
  links: Pick<SessionShape, 'planTicketId' | 'planTicketPlanId' | 'followUpKey'>,
) =>
  session({
    actorType: 'resolver',
    status: 'queued',
    blockedReason: null,
    planId: null,
    planTicketId: links.planTicketId,
    planTicketPlanId: links.planTicketPlanId,
    followUpKey: links.followUpKey,
  });

// Each Step's state and reason, by its name.
const shownOf = (ticket: BuilderTicketRecord, sessions: readonly ActiveTicketRun[]) =>
  Object.fromEntries(
    utils
      .shownStepsOf(ticket, sessions)
      .map((shown) => [shown.record.step, { state: shown.state, reason: shown.blockedReason }]),
  );

describe('StepSessionUtils.shownStepsOf', () => {
  test('Given a planner turn of the ticket’s own plan waiting for the machine, then its plan Step says queued with that reason, and the others their stored state', () => {
    const shown = shownOf(ticketOf(STARTED), [plannerTurn('queued')]);

    expect(shown.plan).toEqual({ state: 'queued', reason: OFFLINE });
    expect(shown.publish).toEqual({ state: 'pending', reason: null });
    expect(shown.resolve).toEqual({ state: 'pending', reason: null });
  });

  test('Given a turn of it running beside one queued, then the plan Step says running: its session has started', () => {
    const shown = shownOf(ticketOf(STARTED), [plannerTurn('queued'), plannerTurn('running')]);

    expect(shown.plan).toEqual({ state: 'running', reason: null });
  });

  test('Given a plan Step done, when a planner turn is queued, then it stays done: the turn’s start does not move it', () => {
    const shown = shownOf(
      ticketOf({ states: { plan: 'done' }, planId: 'plan-1', planTicketId: null }),
      [plannerTurn('queued')],
    );

    expect(shown.plan).toEqual({ state: 'done', reason: null });
  });

  test('Given a resolver session queued on the ticket’s T1, on its key or on the planned ticket it is, then its resolve Step says queued, from pending as from done', () => {
    const onT1 = resolverOn({
      planTicketId: 'pt-1',
      planTicketPlanId: 'plan-1',
      followUpKey: null,
    });
    const onKey = resolverOn({ planTicketId: null, planTicketPlanId: null, followUpKey: 'PAY-7' });
    const planned = ticketOf({ states: {}, planId: null, planTicketId: 'pt-9' });
    const onPlanned = resolverOn({
      planTicketId: 'pt-9',
      planTicketPlanId: 'plans-plan',
      followUpKey: null,
    });

    expect(shownOf(ticketOf(STARTED), [onT1]).resolve).toEqual({ state: 'queued', reason: null });
    expect(
      shownOf(ticketOf({ states: { resolve: 'done' }, planId: 'plan-1', planTicketId: null }), [
        onKey,
      ]).resolve,
    ).toEqual({ state: 'queued', reason: null });
    expect(shownOf(planned, [onPlanned]).resolve).toEqual({ state: 'queued', reason: null });
  });

  test('Given a publisher turn of the ticket’s own plan waiting for the machine, then its publish Step says queued with that reason', () => {
    const publisher = session({
      actorType: 'publisher',
      status: 'queued',
      blockedReason: OFFLINE,
      planId: 'plan-1',
      planTicketId: null,
      planTicketPlanId: null,
      followUpKey: null,
    });

    const shown = shownOf(
      ticketOf({ states: { plan: 'done' }, planId: 'plan-1', planTicketId: null }),
      [publisher],
    );

    expect(shown.publish).toEqual({ state: 'queued', reason: OFFLINE });
    expect(shown.plan).toEqual({ state: 'done', reason: null });
  });

  test('Given two turns of it queued, each waiting for its own reason, then the plan Step says the first one’s', () => {
    const later = session({
      actorType: 'planner',
      status: 'queued',
      blockedReason: 'No default model: choose one on the Harness page',
      planId: 'plan-1',
      planTicketId: null,
      planTicketPlanId: null,
      followUpKey: null,
    });

    expect(shownOf(ticketOf(STARTED), [plannerTurn('queued'), later]).plan).toEqual({
      state: 'queued',
      reason: OFFLINE,
    });
  });

  test('Given a started ticket, which is no planned ticket, when a resolver follows another key up, then its resolve Step does not move: a link unknown on both sides is no link', () => {
    const elsewhere = resolverOn({
      planTicketId: null,
      planTicketPlanId: null,
      followUpKey: 'PAY-8',
    });

    expect(shownOf(ticketOf(STARTED), [elsewhere]).resolve).toEqual({
      state: 'pending',
      reason: null,
    });
  });

  test('Given sessions of another ticket, of the plan of Plans a planned ticket is of, or of the triage, then no Step moves', () => {
    const planned = ticketOf({ states: {}, planId: null, planTicketId: 'pt-9' });
    const elsewhere = [
      plannerTurn('queued', 'plan-2'),
      resolverOn({ planTicketId: 'pt-2', planTicketPlanId: 'plan-2', followUpKey: 'PAY-8' }),
      session({
        actorType: 'triage',
        status: 'queued',
        blockedReason: OFFLINE,
        planId: null,
        planTicketId: null,
        planTicketPlanId: null,
        followUpKey: null,
      }),
    ];

    expect(
      Object.values(shownOf(ticketOf(STARTED), elsewhere)).map((shown) => shown.state),
    ).toEqual(BUILDER_FLOW.map((step) => START_STATES.started[step]));
    expect(shownOf(planned, [plannerTurn('queued', 'plans-plan')]).plan).toEqual({
      state: 'running',
      reason: null,
    });
  });
});

describe('StepSessionUtils.refsOf', () => {
  test('Given a started ticket and a planned one, then their own plans, their planned tickets and their keys, never a missing link', () => {
    expect(
      utils.refsOf([
        ticketOf(STARTED),
        ticketOf({ states: {}, planId: null, planTicketId: 'pt-9' }),
      ]),
    ).toEqual({ planIds: ['plan-1'], planTicketIds: ['pt-9'], keys: ['PAY-7', 'PAY-7'] });
  });
});
