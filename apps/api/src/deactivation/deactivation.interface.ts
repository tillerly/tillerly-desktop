import type { BuilderTicketRecord } from '../builder/builder.interface';
import type { CurrentMember } from '../members/members.interface';
import type { MemberRecord } from '../members/members.types';
import type { PlanWorkRun } from '../runs/runs.interface';
import type { LiveWorkView } from './deactivation.types';

// What decides whether an admin may deactivate a member at all, live work aside.
export interface DeactivationFacts {
  viewer: CurrentMember;
  member: MemberRecord;
}

// The member's live work, as it is read in the deactivation's transaction.
export interface LiveWorkFacts {
  name: string;
  liveWork: LiveWorkView;
}

// The member's live work as each module reads it, before the mapper makes it a view.
export interface LiveWorkRecords {
  builderTickets: BuilderTicketRecord[];
  sessions: PlanWorkRun[];
  openTickets: number;
  openHumanActions: number;
}
