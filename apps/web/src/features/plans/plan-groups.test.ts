import { describe, expect, test } from 'vitest';
import { planSummary } from '@/mocks/fixtures/plans';
import {
  firstPlanOf,
  isFirstPlan,
  placeOf,
  planGlyphOf,
  planGroupsOf,
  planLineOf,
} from './plan-groups';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

// The plans of the sidebar: each plan's place, glyph and line — a planner at work or the publisher
// first, then the questions, then the status —; the groups in their order, an empty one not
// offered; the plan /plans opens (D146); the first plan's form, with no Cancel.

const turnOf = (actorType: PlanActiveRun['actorType'], blockedReason: string | null) => ({
  id: `run-${actorType}`,
  actorType,
  status: 'running' as const,
  blockedReason,
  startedAt: null,
});

const ticketsOf = (total: number, published: number, merged: number) => ({
  total,
  published,
  changed: 0,
  merged,
});

const REQUESTED = '2026-11-12T09:00:00.000Z';

const answering = planSummary({ id: 'plan-answering', activeRun: turnOf('planner', null) });
const blocked = planSummary({ id: 'plan-blocked', activeRun: turnOf('planner', 'No Runner') });
const publishing = planSummary({ id: 'plan-publishing', status: 'publishing' });
const asking = planSummary({ id: 'plan-asking', openQuestions: 2 });
const failed = planSummary({
  id: 'plan-failed',
  status: 'publish_failed',
  tickets: ticketsOf(4, 3, 0),
});
const ready = planSummary({ id: 'plan-ready', tickets: ticketsOf(3, 0, 0) });
const yourTurn = planSummary({ id: 'plan-your-turn', tickets: ticketsOf(0, 0, 0) });
const toImplement = planSummary({
  id: 'plan-to-implement',
  status: 'published',
  tickets: ticketsOf(2, 2, 0),
});
const implementing = planSummary({
  id: 'plan-implementing',
  status: 'published',
  tickets: ticketsOf(2, 2, 1),
  implementationRequestedAt: REQUESTED,
});
const done = planSummary({
  id: 'plan-done',
  status: 'published',
  tickets: ticketsOf(4, 4, 4),
  implementationRequestedAt: REQUESTED,
});

describe('where a plan is', () => {
  test('Given a plan in each place, when its row is written, then a planner at work or the publisher come first, then the questions, then the status', () => {
    const plans: PlanSummaryView[] = [
      answering,
      blocked,
      publishing,
      asking,
      failed,
      ready,
      yourTurn,
      toImplement,
      implementing,
      done,
    ];
    expect(plans.map((plan) => [placeOf(plan), planGlyphOf(plan), planLineOf(plan)])).toEqual([
      ['plannerAnswering', 'running', 'Planner is drafting'],
      ['plannerWaiting', 'waiting', 'Planner is waiting'],
      ['publishing', 'running', 'Publishing'],
      ['questions', 'needs-you', '2 questions'],
      ['partlyPublished', 'failed', 'Partly published · 3 of 4'],
      ['readyToPublish', 'needs-you', 'Ready to publish · 3 tickets'],
      ['yourTurn', 'waiting', 'Your turn to write'],
      ['readyToImplement', 'needs-you', 'Ready to implement · 2 tickets'],
      ['implementing', 'waiting', '1 of 2 merged'],
      ['done', 'done', '4 of 4 merged'],
    ]);
  });

  test('Given the publisher at work on a plan with open questions, when its row is written, then it is publishing: no question is answered meanwhile', () => {
    expect(placeOf(planSummary({ activeRun: turnOf('publisher', null), openQuestions: 1 }))).toBe(
      'publishing',
    );
  });
});

describe('the groups of the sidebar', () => {
  test('Given plans of every group, when they are grouped, then Needs you, Planning, Implementing, Done, each in the order read, and an empty group is not offered', () => {
    expect(
      planGroupsOf([done, asking, answering, ready, implementing]).map(({ group, plans }) => [
        group,
        plans.map((plan) => plan.id),
      ]),
    ).toEqual([
      ['needsYou', ['plan-asking', 'plan-ready']],
      ['planning', ['plan-answering']],
      ['implementing', ['plan-implementing']],
      ['done', ['plan-done']],
    ]);
    expect(planGroupsOf([done]).map(({ group }) => group)).toEqual(['done']);
  });

  test('Given plans, when /plans opens one, then the first that needs the member, else the newest, else none (D146)', () => {
    expect(firstPlanOf([done, answering, ready])?.id).toBe('plan-ready');
    expect(firstPlanOf([done, answering])?.id).toBe('plan-done');
    expect(firstPlanOf([])).toBeNull();
  });

  test('Given no plan read as existing, when the form of a new plan opens, then it is the first, with no Cancel; while the list is read, or with a plan, it is not', () => {
    expect([isFirstPlan([]), isFirstPlan(undefined), isFirstPlan([done])]).toEqual([
      true,
      false,
      false,
    ]);
  });
});
