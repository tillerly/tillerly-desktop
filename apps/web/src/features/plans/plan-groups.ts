import { i18n } from '@/lib/i18n/i18n';
import type { GroupKey } from '@/lib/i18n/keys';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import { isPublishing, plannerRunOf } from './plan-status';
import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

// The plans of the sidebar: grouped by whose turn it is, each with its glyph and one line of
// state.

export type PlanGroup = 'needsYou' | 'planning' | 'implementing' | 'done';

export const PLAN_GROUPS: readonly PlanGroup[] = ['needsYou', 'planning', 'implementing', 'done'];

export const GROUP_HEADING: Record<PlanGroup, GroupKey<'plans', 'list.groups'>> = {
  needsYou: 'list.groups.needsYou',
  planning: 'list.groups.planning',
  implementing: 'list.groups.implementing',
  done: 'list.groups.done',
};

// Where a plan is, as its row says it: each a group, a glyph and a line.
export type PlanPlace =
  | 'plannerAnswering'
  | 'plannerWaiting'
  | 'publishing'
  | 'questions'
  | 'partlyPublished'
  | 'readyToPublish'
  | 'yourTurn'
  | 'readyToImplement'
  | 'implementing'
  | 'done';

type PlanFacts = Pick<
  PlanSummaryView,
  'status' | 'activeRun' | 'openQuestions' | 'tickets' | 'implementationRequestedAt'
>;

interface PlaceLook {
  group: PlanGroup;
  glyph: GlyphState;
  line: (plan: PlanFacts) => string;
}

const ticketsLine =
  (key: GroupKey<'plans', 'list.line'>) =>
  ({ tickets }: PlanFacts): string =>
    i18n.t(`plans:${key}` as const, {
      count: tickets.total,
      published: tickets.published,
      merged: tickets.merged,
    });

const PLACE: Record<PlanPlace, PlaceLook> = {
  plannerAnswering: {
    group: 'planning',
    glyph: 'running',
    line: () => i18n.t('plans:list.line.plannerAnswering'),
  },
  plannerWaiting: {
    group: 'planning',
    glyph: 'waiting',
    line: () => i18n.t('plans:list.line.plannerWaiting'),
  },
  publishing: {
    group: 'planning',
    glyph: 'running',
    line: () => i18n.t('plans:list.line.publishing'),
  },
  questions: {
    group: 'needsYou',
    glyph: 'needs-you',
    line: ({ openQuestions }) => i18n.t('plans:list.line.questions', { count: openQuestions }),
  },
  partlyPublished: {
    group: 'needsYou',
    glyph: 'failed',
    line: ticketsLine('list.line.partlyPublished'),
  },
  readyToPublish: {
    group: 'needsYou',
    glyph: 'needs-you',
    line: ticketsLine('list.line.readyToPublish'),
  },
  yourTurn: { group: 'planning', glyph: 'waiting', line: () => i18n.t('plans:list.line.yourTurn') },
  readyToImplement: {
    group: 'needsYou',
    glyph: 'needs-you',
    line: ticketsLine('list.line.readyToImplement'),
  },
  implementing: { group: 'implementing', glyph: 'waiting', line: ticketsLine('list.line.merged') },
  done: { group: 'done', glyph: 'done', line: ticketsLine('list.line.merged') },
};

const isAllMerged = ({ tickets }: PlanFacts): boolean =>
  tickets.total > 0 && tickets.merged === tickets.total;

// A published plan: implemented and every ticket merged, implementing, or waiting to be implemented.
const publishedPlaceOf = (plan: PlanFacts): PlanPlace => {
  if (plan.implementationRequestedAt === null) {
    return 'readyToImplement';
  }
  return isAllMerged(plan) ? 'done' : 'implementing';
};

// A draft: something to publish once it has a ticket; else the planner answered and waits for the
// member's next message.
const draftPlaceOf = ({ tickets }: PlanFacts): PlanPlace =>
  tickets.total > 0 ? 'readyToPublish' : 'yourTurn';

const STATUS_PLACE: Record<PlanSummaryView['status'], (plan: PlanFacts) => PlanPlace> = {
  draft: draftPlaceOf,
  publishing: () => 'publishing',
  publish_failed: () => 'partlyPublished',
  published: publishedPlaceOf,
};

// The first that holds: a planner turn at work, the publisher at work, the planner's open questions,
// then the plan's status.
export const placeOf = (plan: PlanFacts): PlanPlace => {
  const planner = plannerRunOf(plan);
  if (planner !== null) {
    return planner.blockedReason ? 'plannerWaiting' : 'plannerAnswering';
  }
  if (isPublishing(plan) || plan.activeRun !== null) {
    return 'publishing';
  }
  if (plan.openQuestions > 0) {
    return 'questions';
  }
  return STATUS_PLACE[plan.status](plan);
};

export const planGlyphOf = (plan: PlanFacts): GlyphState => PLACE[placeOf(plan)].glyph;

export const planLineOf = (plan: PlanFacts): string => {
  const look = PLACE[placeOf(plan)];
  return look.line(plan);
};

export interface PlanGroupView {
  group: PlanGroup;
  plans: PlanSummaryView[];
}

// The groups that hold a plan, in their order, each in the API's order (the newest updated first).
export const planGroupsOf = (plans: readonly PlanSummaryView[]): PlanGroupView[] =>
  PLAN_GROUPS.map((group) => ({
    group,
    plans: plans.filter((plan) => PLACE[placeOf(plan)].group === group),
  })).filter((view) => view.plans.length > 0);

// The plan /plans opens (D146): the first that needs the member, else the newest; none without one.
export const firstPlanOf = (plans: readonly PlanSummaryView[]): PlanSummaryView | null =>
  plans.find((plan) => PLACE[placeOf(plan)].group === 'needsYou') ?? plans.at(0) ?? null;

// The form of a new plan is the first one's while no plan is read as existing: then it has no Cancel.
export const isFirstPlan = (plans: readonly PlanSummaryView[] | undefined): boolean =>
  plans?.length === 0;
