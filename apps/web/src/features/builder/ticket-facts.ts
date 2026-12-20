import type {
  BuilderStep,
  BuilderStepView,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { RUN_STATUS, SANDBOX_MODE } from '@/features/runs';
import { count, dateTime, dollar } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import { STEP_STATE, TICKET_STATUS, type BuilderKey } from './labels';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';

// The facts the page of a Builder ticket lists, each a label and its value, the value written once
// here: the detail pane and a Step no session worked on read them as rows.
export interface Fact {
  label: BuilderKey;
  value: string;
  // A key, a commit, a figure: read in Geist Mono (D142).
  mono: boolean;
}

const none = (): string => i18n.t('ui:none');

// A commit as the rows name it: as long as a code host shows it.
const SHORT_COMMIT = 7;

export const shortCommit = (commit: string | undefined): string | null =>
  commit === undefined ? null : commit.slice(0, SHORT_COMMIT);

// A Step's state in words: queued with the reason its session cannot start yet, when it has one
// (D219); else its state's label.
export const stepStateOf = (view: Pick<BuilderStepView, 'state' | 'blockedReason'>): string =>
  view.blockedReason === null
    ? i18n.t(`builder:${STEP_STATE[view.state].label}` as const)
    : i18n.t('builder:queuedFor', { reason: view.blockedReason });

// A Step with no session of its own (Pull request, CI, QA, Merge): its state, its attempt, when it
// ran and the commit it is about.
export const stepFactsOf = (view: BuilderStepView): Fact[] => [
  { label: 'facts.state', value: stepStateOf(view), mono: false },
  { label: 'facts.attempt', value: count(view.attempt), mono: true },
  { label: 'facts.started', value: dateTime(view.startedAt), mono: false },
  { label: 'facts.finished', value: dateTime(view.finishedAt), mono: false },
  { label: 'facts.commit', value: shortCommit(view.detail.commit) ?? none(), mono: true },
];

// The session of a Step, on the Run tab: who ran it, how it went, on which model, when, what it
// cost, and in which sandbox.
export const runFactsOf = (run: RunDetailView): Fact[] => [
  { label: 'detail.run.agent', value: run.slotName, mono: false },
  {
    label: 'detail.run.status',
    value: i18n.t(`runs:${RUN_STATUS[run.status].label}` as const),
    mono: false,
  },
  { label: 'detail.run.model', value: run.model ?? none(), mono: true },
  { label: 'detail.run.started', value: dateTime(run.startedAt), mono: false },
  { label: 'detail.run.cost', value: dollar(run.costUsd), mono: true },
  {
    label: 'detail.run.sandbox',
    value:
      run.sandbox === null ? none() : i18n.t(`runs:${SANDBOX_MODE[run.sandbox.mode]}` as const),
    mono: false,
  },
];

// The checks of the ticket's head commit, on the Checks tab: its build, then QA.
export interface Check {
  view: BuilderStepView;
  label: BuilderKey;
}

const CHECKS: readonly { step: BuilderStep; label: BuilderKey }[] = [
  { step: 'ci', label: 'detail.checks.ci' },
  { step: 'qa', label: 'detail.checks.qa' },
];

export const checksOf = ({ steps }: Pick<BuilderTicketView, 'steps'>): Check[] =>
  CHECKS.flatMap(({ step, label }) =>
    steps.filter((view) => view.step === step).map((view) => ({ view, label })),
  );

// The line beside a ticket's summary, after its key (a link to it on its tracker): its repository,
// and how its flow ended once it did.
export const ticketPlaceOf = (
  ticket: Pick<BuilderTicketView, 'projectName' | 'status'>,
): string => {
  const parts = [ticket.projectName];
  const separator = i18n.t('builder:separator');
  if (ticket.status === 'active') {
    return parts.join(separator);
  }
  return parts
    .concat(i18n.t(`builder:${TICKET_STATUS[ticket.status].label}` as const))
    .join(separator);
};
