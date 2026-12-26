import type { ActorType } from '../actors/actors.types';
import type { AddPolicyRuleBody } from '../policies/policies.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type {
  PermissionAnswer,
  PermissionAsked,
  PermissionKind,
} from '@tillerly/runner/protocol/policies/policies.types';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { PermissionAskOutcome, PermissionRequestStatus } from './permission-requests.types';
import type { ConnectorView } from '../connectors/connectors.types';

// The session a request was asked in, as its view and its answer read it.
export interface PermissionRunRecord {
  actorType: ActorType;
  slot: number;
  // The harness it runs on: how a tool's name is read back to its connector's (D155).
  harnessKey: string | null;
  status: RunStatus;
  ticketKeys: string[];
  // The ticket the session is on (SessionTicketUtils), the one its request is announced with.
  ticketKey: string | null;
}

// A Permission request as its repository reads it, with its run.
export interface PermissionRequestRecord {
  id: string;
  runId: string;
  memberId: string;
  kind: PermissionKind;
  target: string;
  detail: string | null;
  status: PermissionRequestStatus;
  answer: PermissionAnswer | null;
  askedAt: string;
  answeredAt: string | null;
  run: PermissionRunRecord;
}

// A request as the Runner posted it (RUN_REPORTS.permissions), for the run it was asked in: stored
// with that run's organization and member.
export interface NewPermissionRequest {
  runId: string;
  asked: PermissionAsked;
}

// What an answer is refused on (PermissionAnswerRulesUtils): the request as read before the write —
// null when it is no request of the viewer's organization —, the answer, and Always's rule when the
// target names one.
export interface PermissionAnswerFacts {
  id: string;
  viewer: OwnerRef;
  request: PermissionRequestRecord | null;
  answer: PermissionAnswer;
  always: AddPolicyRuleBody | null;
}

// What a request's Always is read from: the request, with its run's agent and harness, and the
// member's connectors, whose servers a tool's name is read back to.
export interface AlwaysRuleFacts {
  request: PermissionRequestRecord;
  connectors: readonly ConnectorView[];
}

// A tool's name read back to one of the member's connectors.
export interface ConnectorTool {
  connectorId: string;
  tool: string;
}

// What a refused insert of a request means, by what refused it (the primary key, the pending one's
// index, the run no longer running): the error is the database's, read where it is caught.
export interface RefusedAsk {
  refused: (error: unknown) => boolean;
  outcome: PermissionAskOutcome;
}
