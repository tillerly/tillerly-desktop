import type { StartBuilderTicketBody } from '@tillerly/contracts/builder/builder.types';
import type { TrackerStatusCategory } from '@tillerly/contracts/connectors/trackers/trackers.types';
import { CLOSED_TICKET_STATUSES } from '@tillerly/contracts/work/work.constants';
import { optionOf } from '@tillerly/ui/lib/form/form';
import type { BuilderKey } from './labels';
import { isAssignedTo } from './my-accounts';
import type {
  ProjectTicketRepository,
  ProjectTicketView,
  SiteAccount,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// Whether a ticket of the projects can start, and why not — done or in progress on its tracker,
// held by a resolver, of a plan, an epic —, and the project a Start goes to by default (D132).
//
// A finished ticket is not started.
export const isDoneCategory = (category: TrackerStatusCategory): boolean => category === 'done';

// A ticket somebody is already working on, as its tracker says, is not started either.
export const isInProgressCategory = (category: TrackerStatusCategory): boolean =>
  category === 'in_progress';

// A resolver holds the ticket: its resolvers' ticket is open. A merged, declined or cancelled one
// is claimed again when the ticket starts.
const isHeld = ({ tracked }: Pick<ProjectTicketView, 'tracked'>): boolean =>
  tracked !== null && !CLOSED_TICKET_STATUSES.includes(tracked.status);

// Cancelled in the Builder: in progress on its tracker because its resolver put it there, and
// started again from its row, even while the tracker's account is unknown.
const wasCancelled = ({ tracked }: Pick<ProjectTicketView, 'tracked'>): boolean =>
  tracked?.status === 'cancelled';

// Somebody else works on it: in progress on its tracker, and neither the member's own (their
// resolvers move a ticket in progress under the member's account, and a cancelled ticket keeps
// that status) nor cancelled in the Builder.
const isOthersWork = (ticket: ProjectTicketView, accounts: readonly SiteAccount[]): boolean =>
  isInProgressCategory(ticket.statusCategory) &&
  !isAssignedTo(ticket, accounts) &&
  !wasCancelled(ticket);

// The project a Start goes to until the member chooses another: the first, one whose filter reads
// it when any does (D132).
export const defaultRepositoryOf = ({
  repositories,
}: Pick<ProjectTicketView, 'repositories'>): string => repositories[0]?.id ?? '';

// Why a ticket of the projects cannot start.
export type BlockedReason = 'ofPlan' | 'tracked' | 'inProgress' | 'done' | 'epic' | 'needsRule';

export type BuilderStart =
  // In the Builder already: Start Workflow does not list it (04-SCREENS.md).
  | { kind: 'inBuilder'; id: string }
  // Why it cannot start: its row is dimmed, and its detail says it.
  | { kind: 'blocked'; reason: BlockedReason }
  // It can start, in one of these repositories: those whose filter reads it first (D132).
  | { kind: 'startable'; repositories: ProjectTicketRepository[] };

interface StartRule {
  holds: (ticket: ProjectTicketView, accounts: readonly SiteAccount[]) => boolean;
  start: (ticket: ProjectTicketView) => BuilderStart;
}

const blocked = (reason: BlockedReason): BuilderStart => ({ kind: 'blocked', reason });

// Whether a ticket of the projects can start in the Builder: the first rule that holds decides. This
// repeats the API's refusals of a Start (in the Builder, of a plan, an epic, no project of its
// tracker's project, D132)
// and adds the page's own: a ticket a resolver holds, somebody else's in progress on its tracker
// and a done one are not offered.
const START_RULES: readonly StartRule[] = [
  {
    holds: (ticket) => ticket.builder !== null,
    start: (ticket) => ({ kind: 'inBuilder', id: ticket.builder?.id ?? '' }),
  },
  { holds: (ticket) => ticket.plan !== null, start: () => blocked('ofPlan') },
  { holds: isHeld, start: () => blocked('tracked') },
  { holds: isOthersWork, start: () => blocked('inProgress') },
  {
    holds: (ticket) => isDoneCategory(ticket.statusCategory),
    start: () => blocked('done'),
  },
  {
    holds: (ticket) => ticket.isEpic,
    start: () => blocked('epic'),
  },
  {
    holds: (ticket) => ticket.repositories.length === 0,
    start: () => blocked('needsRule'),
  },
];

// accounts: the viewer's account on each site (ProjectTicketsView.accounts), whose own work in
// progress can start.
export const builderStartOf = (
  ticket: ProjectTicketView,
  accounts: readonly SiteAccount[],
): BuilderStart =>
  START_RULES.find((rule) => rule.holds(ticket, accounts))?.start(ticket) ?? {
    kind: 'startable',
    repositories: ticket.repositories,
  };

// The rows Start Workflow lists first: those that can start, then the others, each in its tracker's
// order.
export const startableFirst = (
  tickets: readonly ProjectTicketView[],
  accounts: readonly SiteAccount[],
): ProjectTicketView[] =>
  tickets
    .filter((ticket) => builderStartOf(ticket, accounts).kind === 'startable')
    .concat(tickets.filter((ticket) => builderStartOf(ticket, accounts).kind !== 'startable'));

// The two ways to start a ticket: with its plan, the planner reviewing it first, or without,
// a resolver at once.
export type StartMode = 'withPlan' | 'withoutPlan';

export const START_MODES: readonly StartMode[] = ['withPlan', 'withoutPlan'];

// Start asks which, with a plan unless the member chooses otherwise: the planner reviewing the
// ticket first is the usual way.
export const DEFAULT_START_MODE: StartMode = 'withPlan';

export const START_MODE: Record<
  StartMode,
  { label: BuilderKey; description: BuilderKey; started: BuilderKey; withPlan: boolean }
> = {
  withPlan: {
    label: 'start.withPlan.label',
    description: 'start.withPlan.description',
    started: 'start.withPlan.started',
    withPlan: true,
  },
  withoutPlan: {
    label: 'start.withoutPlan.label',
    description: 'start.withoutPlan.description',
    started: 'start.withoutPlan.started',
    withPlan: false,
  },
};

// The mode a radio of Start names; the default for anything else.
export const startModeOf = (value: string): StartMode =>
  optionOf(START_MODES, value, DEFAULT_START_MODE);

// The mode a toggle of Start names: pressing the one already on turns none on, and keeps it.
export const startModeOr = (value: string, current: StartMode): StartMode =>
  optionOf(START_MODES, value, current);

// What Start sends: the ticket, its repository, whether the planner reviews it first, and the existing
// branch it continues — none for a new one (D136).
export const startBodyOf = (
  key: string,
  projectId: string,
  mode: StartMode,
  branch: string | null,
): StartBuilderTicketBody => ({
  key,
  projectId,
  withPlan: START_MODE[mode].withPlan,
  branch: branch ?? undefined,
});
