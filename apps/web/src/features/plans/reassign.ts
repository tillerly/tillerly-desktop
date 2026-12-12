import type { GroupKey } from '@/lib/i18n/keys';
import type { AssigneeView, ReassignMovesView } from '@tillerly/contracts/reassign/reassign.types';

// What the dialog of Reassign says moves, in this order (D59); a kind with none is not said.
const MOVE_KINDS = [
  'builderTickets',
  'deliveryTickets',
  'humanActions',
  'queuedSessions',
] as const satisfies readonly (keyof ReassignMovesView)[];

const MOVE_LABEL: Record<keyof ReassignMovesView, GroupKey<'plans', 'reassign.moves'>> = {
  builderTickets: 'reassign.moves.builderTickets',
  deliveryTickets: 'reassign.moves.deliveryTickets',
  humanActions: 'reassign.moves.humanActions',
  queuedSessions: 'reassign.moves.queuedSessions',
};

// What the dialog of Reassign says and who can be chosen in it (D59): what moves, the line under a
// member, whether they can take it, the member chosen, and why nobody can.
export interface MovePart {
  label: GroupKey<'plans', 'reassign.moves'>;
  count: number;
}

export const movePartsOf = (moves: ReassignMovesView): MovePart[] =>
  MOVE_KINDS.filter((kind) => moves[kind] > 0).map((kind) => ({
    label: MOVE_LABEL[kind],
    count: moves[kind],
  }));

// What is said of a member beside their name: the repositories they lack, which keep them from
// taking it (D59); else their Runner offline, which does not; else nothing.
export type AssigneeNote = 'missing' | 'offline' | 'none';

const NOTES: readonly { holds: (assignee: AssigneeView) => boolean; note: AssigneeNote }[] = [
  { holds: (assignee) => assignee.missingRepositories.length > 0, note: 'missing' },
  { holds: (assignee) => !assignee.runnerOnline, note: 'offline' },
];

export const assigneeNoteOf = (assignee: AssigneeView): AssigneeNote =>
  NOTES.find((rule) => rule.holds(assignee))?.note ?? 'none';

// The line under a member's name: their teams in common, then the note.
export const ASSIGNEE_LINE: Record<AssigneeNote, GroupKey<'plans', 'reassign.line'>> = {
  missing: 'reassign.line.missing',
  offline: 'reassign.line.offline',
  none: 'reassign.line.none',
};

// A member with a project of each repository of the plan can take it.
export const canTake = (assignee: AssigneeView): boolean =>
  assignee.missingRepositories.length === 0;

// The member chosen, as the list read last says them: none once they left it, or can no longer
// take it — the list is read again when the window regains focus.
export const chosenOf = (
  assignees: readonly AssigneeView[],
  chosenId: string | null,
): AssigneeView | null =>
  assignees.find((assignee) => assignee.id === chosenId && canTake(assignee)) ?? null;

// Why no one can take it, by who asks: its owner, whose teams are the ones the work goes
// through; an organization admin, for whom any team of its owner is; anyone else, for whom a team
// both its owner and they are in is.
export type NoAssigneeReason = 'own' | 'organization' | 'shared';

export interface Asker {
  mine: boolean;
  organizationAdmin: boolean;
}

const NO_ASSIGNEE: readonly { holds: (asker: Asker) => boolean; reason: NoAssigneeReason }[] = [
  { holds: (asker) => asker.mine, reason: 'own' },
  { holds: (asker) => asker.organizationAdmin, reason: 'organization' },
];

export const noAssigneeReasonOf = (asker: Asker): NoAssigneeReason =>
  NO_ASSIGNEE.find((rule) => rule.holds(asker))?.reason ?? 'shared';

export const NO_ASSIGNEE_SENTENCE: Record<NoAssigneeReason, GroupKey<'plans', 'reassign.empty'>> = {
  own: 'reassign.empty.own',
  organization: 'reassign.empty.organization',
  shared: 'reassign.empty.shared',
};
