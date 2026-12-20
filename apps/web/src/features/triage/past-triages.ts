import { ACTIVE_RUN_STATUSES } from '@tillerly/contracts/runs/runs.constants';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { RUN_STATUS } from '@/features/runs';
import { dateTime, dollar, duration, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { GroupKey } from '@/lib/i18n/keys';
import type { FactRow } from '@tillerly/ui/molecules/FactRows';
import { TRIGGER_LABEL } from './labels';
import type { ProjectTicketRepository } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

// The triages run: their rows in the sidebar, the one the detail pane shows, and what it says.
//
// Whether Delete applies to a triage now: one queued or running is stopped first, on its session
// (the API refuses it, TRIAGE_STILL_ACTIVE).
export type TriageRemoval = 'allowed' | 'whileActive' | 'notYours';

// A colleague's triage is deleted by its owner only: no Delete offered.
export const removalOf = ({ status }: TriageRunView, mine: boolean): TriageRemoval => {
  if (!mine) {
    return 'notYours';
  }
  return ACTIVE_RUN_STATUSES.includes(status) ? 'whileActive' : 'allowed';
};

// When a triage started, or was queued while it waits.
export const startedAtOf = ({ startedAt, queuedAt }: TriageRunView): string =>
  startedAt ?? queuedAt;

// The triage the detail pane shows: the one in the URL among those read, else the newest — the
// first of the list —; none while there is none. A list not read yet holds none.
export const selectedTriageOf = (
  id: string | null,
  triages: readonly TriageRunView[] = [],
): TriageRunView | null => triages.find((triage) => triage.id === id) ?? triages.at(0) ?? null;

// How a triage went, as its row says it: at work now, or what it filed once it ended.
type TriageResult = 'queued' | 'running' | 'bugs' | 'nothingNew' | 'failed' | 'cancelled';

const RESULT_OF: Record<RunStatus, (triage: TriageRunView) => TriageResult> = {
  queued: () => 'queued',
  running: () => 'running',
  succeeded: ({ bugs }) => (bugs.length === 0 ? 'nothingNew' : 'bugs'),
  failed: () => 'failed',
  cancelled: () => 'cancelled',
};

const RESULT_LINE: Record<TriageResult, GroupKey<'triage', 'list.line'>> = {
  queued: 'list.line.queued',
  running: 'list.line.running',
  bugs: 'list.line.bugs',
  nothingNew: 'list.line.nothingNew',
  failed: 'list.line.failed',
  cancelled: 'list.line.cancelled',
};

// The line under a triage's project in the sidebar: "Now · running", or when and what it found.
export const triageLineOf = (triage: TriageRunView): string =>
  i18n.t(`triage:${RESULT_LINE[RESULT_OF[triage.status](triage)]}`, {
    when: relative(startedAtOf(triage)),
    count: triage.bugs.length,
  });

// When it started, and how: "13 Nov, 08:58 · on a schedule".
export const triageWhenOf = (triage: TriageRunView): string =>
  i18n.t('triage:detail.when', {
    when: dateTime(startedAtOf(triage)),
    trigger: i18n.t(`triage:${TRIGGER_LABEL[triage.trigger]}`),
  });

// The tracker of a triage's project, by its connector's name, once the projects are read.
const trackerOf = (
  projects: readonly ProjectView[] | undefined,
  projectId: string | null,
): string | null =>
  projects?.find((project) => project.id === projectId)?.connectors.tickets?.name ?? null;

// How the bugs of a triage are counted: so far while it is queued or running, which has filed nothing
// yet or may file more; once it ended, what it filed.
type BugsCount = 'soFar' | 'filed';

const BUGS_LINE: Record<
  BugsCount,
  { bugs: 'detail.bugs' | 'detail.bugsSoFar'; bugsIn: 'detail.bugsIn' | 'detail.bugsSoFarIn' }
> = {
  soFar: { bugs: 'detail.bugsSoFar', bugsIn: 'detail.bugsSoFarIn' },
  filed: { bugs: 'detail.bugs', bugsIn: 'detail.bugsIn' },
};

const bugsCountOf = ({ status }: TriageRunView): BugsCount =>
  ACTIVE_RUN_STATUSES.includes(status) ? 'soFar' : 'filed';

// "2 bugs filed in Jira", "No bug filed", "No bug filed yet" while it is queued or running: where
// they are, when the tracker of its project is known.
export const bugsLineOf = (
  triage: TriageRunView,
  projects: readonly ProjectView[] | undefined,
): string => {
  const line = BUGS_LINE[bugsCountOf(triage)];
  const tracker = trackerOf(projects, triage.projectId);
  if (tracker === null) {
    return i18n.t(`triage:${line.bugs}` as const, { count: triage.bugs.length });
  }
  return i18n.t(`triage:${line.bugsIn}` as const, { count: triage.bugs.length, tracker });
};

// The project a bug of the triage starts in, as Work's Start offers it: the one the triage
// read; none once the project is gone.
export const startRepositoriesOf = ({
  projectId,
  projectName,
}: TriageRunView): ProjectTicketRepository[] =>
  projectId === null
    ? []
    : [{ id: projectId, name: projectName ?? '', read: true, codeHost: null }];

// The facts of a triage, in the detail pane: its owner when a colleague's, how it went, for how long
// and what it cost.
export const triageFactsOf = (triage: TriageRunView, mine: boolean): FactRow[] => {
  const facts: FactRow[] = [
    {
      label: i18n.t('triage:detail.status'),
      value: i18n.t(`runs:${RUN_STATUS[triage.status].label}`),
    },
    { label: i18n.t('triage:detail.time'), value: duration(triage.durationMs), mono: true },
    { label: i18n.t('triage:detail.cost'), value: dollar(triage.costUsd), mono: true },
  ];
  if (mine) {
    return facts;
  }
  const owner: FactRow = { label: i18n.t('triage:detail.owner'), value: triage.owner.name };
  return [owner].concat(facts);
};
