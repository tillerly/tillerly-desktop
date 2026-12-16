import type { ProjectActorType } from '../../actors/actors.types';
import type { RunTrigger } from '../runs.types';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The queue's inputs: how a session is asked for, and how the slots it goes to are read.

export interface ActiveSlotQuery {
  actorId: string;
  slot: number;
  projectId: string;
}

// The queued or running session of a slot on a project, as a refusal names it: who and when.
export interface ActiveSessionRef {
  id: string;
  trigger: RunTrigger;
  // When it started, or was queued while it waits.
  since: Date;
}

// What decides whether a project's triage may be queued by hand.
export interface TriageRequestFacts {
  name: string;
  enabled: boolean;
  hasLogs: boolean;
}

export interface EnqueueInput {
  owner: OwnerRef;
  projectId: string;
  actorType: ProjectActorType;
  trigger: RunTrigger;
}

export interface ImplementationInput {
  // The plan's owner: its sessions run on their Runner (D34).
  owner: OwnerRef;
  projectId: string;
  planTicketId: string;
  trigger: RunTrigger;
}

// A session, and whose it is.
export interface OwnedRun {
  id: string;
  owner: OwnerRef;
}

// The ticket a follow-up session goes back to, as every reader of a ticket has it (D192).
export interface FollowUpTicket {
  id: string;
  // The ticket's owner (D19).
  owner: OwnerRef;
  projectId: string;
  // Its resolver: the one that holds it.
  slot: number;
}

export interface LeastBusyInput {
  owner: OwnerRef;
  projectId: string;
  planTicketId?: string;
  trigger: RunTrigger;
}

export interface SlotLoad {
  slot: number;
  count: number;
}
