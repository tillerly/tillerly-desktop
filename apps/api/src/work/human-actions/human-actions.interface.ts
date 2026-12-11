import type { ActorType, ProjectActorType } from '../../actors/actors.types';
import type { OwnerRef, OwnerChange } from '../../tenancy/tenancy.interface';
import type { PageQuery } from '../../common/common.types';
import type { RunFailureKind } from '@tillerly/runner/protocol/runs/runs.types';
import type { PlanQuestionInput } from '../../plans/plans.types';
import type { HumanActionView } from './human-actions.types';

export interface AddHumanActionInput {
  // Whose it is: the owner of the run, or of the plan, that asks (D19).
  owner: OwnerRef;
  projectId: string;
  actorType: ActorType | null;
  slot: number | null;
  ticketKey?: string | null;
  pullRequestId?: number | null;
  runId?: string | null;
  message: string;
  // A session that stopped (D159): what it tried, and its questions.
  tried?: string | null;
  questions?: PlanQuestionInput[];
  // A session that failed (D159): why, as a kind.
  failureKind?: RunFailureKind | null;
}

export interface AddHumanActionResult {
  created: boolean;
  action: HumanActionView;
}

export interface HumanActionFilter extends PageQuery {
  done?: boolean;
  projectId?: string;
  actorType?: ProjectActorType;
  slot?: number;
}

export interface OpenActionsQuery {
  actorType?: ActorType;
  slot?: number;
}

// An open item is unique by its project, its ticket and its words: the agents may ask twice.
export interface HumanActionKey {
  projectId: string;
  ticketKey: string | null;
  message: string;
}

// A plan's open human actions moving with it: the ones of its tickets' keys. A resolver's goes to the
// resolver its ticket was given.
export interface HumanActionReassignment extends OwnerChange {
  keys: readonly string[];
  // The new owner's resolver of each key whose ticket moves.
  slots: ReadonlyMap<string, number>;
}
