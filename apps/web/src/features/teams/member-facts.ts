import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import { count, dollar, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { FactRow } from '@tillerly/ui/molecules/FactRows';
import { runnerStateOf, type MemberRunnerState } from './member-rows';

// The Runner's fact, by where it is: its machine with its presence, or none paired yet.
const RUNNER_FACT: Record<MemberRunnerState, (name: string) => string> = {
  online: (name) => i18n.t('teams:facts.runnerOnline', { name }),
  offline: (name) => i18n.t('teams:facts.runnerOffline', { name }),
  notPaired: () => i18n.t('teams:facts.notPaired'),
};

// When the member was last active: now while their Runner is connected, else when it was last seen,
// else never.
const lastActiveOf = (activity: MemberActivityView, now: number): string => {
  if (activity.runner?.online === true) {
    return i18n.t('teams:facts.now');
  }
  if (activity.runner?.lastSeenAt) {
    return relative(activity.runner.lastSeenAt, now);
  }
  return i18n.t('teams:facts.never');
};

// What the member is doing (D147), in the order of the detail pane: their Runner, their projects
// enabled, their active Builder tickets, what their sessions cost in the last 7 days, when they were
// last active.
export const memberFactsOf = (activity: MemberActivityView, now = Date.now()): FactRow[] => [
  {
    label: i18n.t('teams:facts.runner'),
    value: RUNNER_FACT[runnerStateOf(activity)](activity.runner?.name ?? ''),
  },
  { label: i18n.t('teams:facts.enabledProjects'), value: count(activity.enabledProjects) },
  { label: i18n.t('teams:facts.activeTickets'), value: count(activity.activeBuilderTickets) },
  { label: i18n.t('teams:facts.cost'), value: dollar(activity.costLast7DaysUsd), mono: true },
  { label: i18n.t('teams:facts.lastActive'), value: lastActiveOf(activity, now) },
];
