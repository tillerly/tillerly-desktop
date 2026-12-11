import type { GroupKey } from '@/lib/i18n/keys';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The tabs of a plan's detail pane: its tickets, its docs — the ADRs and the domain terms —,
// and the plan itself. The one open is in the URL, `?tab=`.
export type PlanTab = 'tickets' | 'docs' | 'details';

export const PLAN_TABS: readonly PlanTab[] = ['tickets', 'docs', 'details'];

export const TAB_PARAM = 'tab';

const FIRST_TAB: PlanTab = 'tickets';

const isPlanTab = (value: string | null): value is PlanTab =>
  PLAN_TABS.some((tab) => tab === value);

// The tab the URL names; the first for none, or for one that is not a tab.
export const planTabOf = (value: string | null): PlanTab => (isPlanTab(value) ? value : FIRST_TAB);

// The URL's parameters with the tab chosen, the others kept.
export const withTab = (params: URLSearchParams, tab: PlanTab): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.set(TAB_PARAM, tab);
  return next;
};

export const TAB_LABEL: Record<PlanTab, GroupKey<'plans', 'plan.tabs'>> = {
  tickets: 'plan.tabs.tickets',
  docs: 'plan.tabs.docs',
  details: 'plan.tabs.details',
};

type Drafts = Pick<PlanDetailView, 'ticketDrafts' | 'adrDrafts' | 'domainTermDrafts'>;

// What a tab counts beside its label; Details counts nothing.
export const TAB_COUNT: Record<PlanTab, (plan: Drafts) => number | null> = {
  tickets: ({ ticketDrafts }) => ticketDrafts.length,
  docs: ({ adrDrafts, domainTermDrafts }) => adrDrafts.length + domainTermDrafts.length,
  details: () => null,
};

// The planner's turns: one per session that answered, as its messages name them.
export const turnsOf = ({ messages }: Pick<PlanDetailView, 'messages'>): number =>
  new Set(messages.filter((message) => message.role === 'agent').map((message) => message.runId))
    .size;
