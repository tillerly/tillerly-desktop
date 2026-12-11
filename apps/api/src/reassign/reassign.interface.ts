import type { BuilderTicketRecord } from '../builder/builder.interface';
import type { CurrentMember } from '../members/members.interface';
import type { PlanRecord } from '../plans/plans.interface';
import type { ProjectRecord } from '../projects/projects.interface';
import type { PlanWorkRun } from '../runs/runs.interface';
import type { TicketRecord } from '../work/work.interface';
import type { MemberTeamView, MemberView } from '../members/members.types';
import type { HumanActionView } from '../work/human-actions/human-actions.types';

// A plan a Reassign is asked of, with the organization's members and their teams, its owner among
// them.
export interface ReassignRead {
  plan: PlanRecord;
  members: MemberView[];
  owner: MemberView | undefined;
}

// The two members of a Reassign, as its OwnerChanged names them.
export interface ReassignNames {
  fromName: string;
  toName: string;
}

// A plan's open work, as a Reassign reads it — in its transaction, for the write.
export interface PlanOpenWork {
  plan: PlanRecord;
  builderTickets: BuilderTicketRecord[];
  deliveryTickets: TicketRecord[];
  humanActions: HumanActionView[];
  runs: PlanWorkRun[];
}

// Who could take a member's work, as the rules of Reassign read it.
export interface AssigneeFacts {
  viewer: CurrentMember;
  ownerId: string;
  members: readonly MemberView[];
}

// A member who can take it, with the teams that let them.
export interface EligibleAssignee {
  member: MemberView;
  teams: MemberTeamView[];
}

// What a Reassign is refused on in its transaction, once its work is read again: a session of it
// running, a repository the new owner has no project of.
export interface MoveFacts {
  title: string;
  assigneeName: string;
  running: boolean;
  missing: readonly string[];
  // The existing branches chosen at Start for its tickets (D136): only who chose one pushes it.
  chosenBranches: readonly string[];
}

// Whether the viewer may reassign the plan: what its dialog is refused on when it opens.
export interface ReassignAllowedFacts {
  title: string;
  // The viewer may reassign it.
  allowed: boolean;
}

// What a Reassign is refused on, before its transaction: who asks, whose plan it is, and who it goes
// to.
export interface ReassignFacts extends ReassignAllowedFacts {
  ownerId: string;
  ownerName: string;
  assigneeId: string;
  // The member it goes to, when they are of the organization.
  assigneeName: string | null;
  // The member it goes to can take it.
  eligible: boolean;
}

// The new owner's project of each repository the work is on, by the old project's id, and the
// repositories they have no project of.
export interface ProjectMoves {
  projectIds: ReadonlyMap<string, string>;
  missing: string[];
}

// What decides the resolvers of the new owner the work goes to: the resolvers' tickets moving,
// the open human actions, the queued sessions, and the new owner's least busy resolvers, one per
// piece of work.
export interface SlotFacts {
  tickets: readonly TicketRecord[];
  actions: readonly HumanActionView[];
  runs: readonly PlanWorkRun[];
  picks: readonly number[];
}

// The new owner's resolver of each resolvers' ticket (by its id), of each key of a ticket or an open
// human action, and of each queued session (by its id).
export interface ReassignSlots {
  tickets: ReadonlyMap<string, number>;
  keys: ReadonlyMap<string, number>;
  runs: ReadonlyMap<string, number>;
}

// Where a queued session goes once it moves, read by its actor: a resolver's from its ticket's
// resolver or the next least busy one; a plan's turn keeps its own.
export interface RunSlotFacts {
  run: PlanWorkRun;
  keys: ReadonlyMap<string, number>;
  next: () => number;
}

// The projects of the old owner the plan's open work is on.
export interface ReferencedProjects {
  work: PlanOpenWork;
  projects: readonly ProjectRecord[];
}
