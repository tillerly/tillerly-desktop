import type {
  TrackerSprintState,
  TrackerSprint,
} from '@tillerly/contracts/connectors/trackers/trackers.types';
import { trackerSprintStateSchema } from '@tillerly/contracts/connectors/trackers/trackers.validators';
import type { ProjectTicketView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// The sprints of the tickets of the projects (CONTEXT.md, Sprint of a ticket). The contract states a
// sprint's state: active, future or closed, whichever tracker plans it.

const ACTIVE_SPRINT: TrackerSprintState = 'active';
const FUTURE_SPRINT: TrackerSprintState = 'future';
// The sprints of Start Workflow: the closed state, the order the sprints are offered in
// (`bySprintOrder`), and whether a ticket is in the backlog (`isInBacklog`).
export const CLOSED_SPRINT: TrackerSprintState = 'closed';

// The order Start Workflow offers them in, the contract's own: the active sprints first, then the
// next ones, then the closed ones.
const SPRINT_STATES: readonly TrackerSprintState[] = trackerSprintStateSchema.options;

// By state in SPRINT_STATES' order; the closed ones from the latest, the others from the first.
export const bySprintOrder = (a: TrackerSprint, b: TrackerSprint): number =>
  SPRINT_STATES.indexOf(a.state) - SPRINT_STATES.indexOf(b.state) ||
  (a.state === CLOSED_SPRINT ? b.id - a.id : a.id - b.id);

// In the backlog: in no active or future sprint (no sprint, or only closed ones), as on the board.
export const isInBacklog = ({ sprint }: Pick<ProjectTicketView, 'sprint'>): boolean =>
  sprint?.state !== ACTIVE_SPRINT && sprint?.state !== FUTURE_SPRINT;
