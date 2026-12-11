import type {
  PermissionAnswer,
  PermissionAnswered,
} from '@tillerly/runner/protocol/policies/policies.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type {
  NewPermissionRequest,
  PermissionRequestRecord,
} from './permission-requests.interface';
import type { PermissionAskOutcome, PermissionRequestsQuery } from './permission-requests.types';

// The Permission requests (D154): written by this module alone, each with its run's organization and
// member. Every rule of a request's states is in the `where` of the write that could break it, or
// in an index.
export abstract class PermissionRequestRepository {
  // A request the Runner posted, stored once by its id with its run's organization and member, while
  // its run runs — its end waiting for the request's commit —, and announced to its member (PermissionRequestAsked) in the same transaction.
  abstract add(input: NewPermissionRequest): Promise<PermissionAskOutcome>;

  // The member's requests of a status, of a run or both, oldest first: a pending one only while its
  // run runs.
  abstract list(
    owner: OwnerRef,
    query: PermissionRequestsQuery,
  ): Promise<PermissionRequestRecord[]>;

  // A request of the organization, in the transaction open in the call; null when there is none.
  abstract find(tenant: TenantRef, id: string): Promise<PermissionRequestRecord | null>;

  // A request of the organization still waiting for its member — pending, its run running —; null
  // otherwise: what a notification of it is told on (D161).
  abstract findPending(tenant: TenantRef, id: string): Promise<PermissionRequestRecord | null>;

  // How many of the member's requests still wait for them — pending, their run running —: what the
  // summary of their Runner app counts (D161).
  abstract countPending(owner: OwnerRef): Promise<number>;

  // The member's answer, written only while the request is pending and its run running, in the
  // transaction open in the call: how many it answered — none when either no longer holds.
  abstract answer(owner: OwnerRef, id: string, answer: PermissionAnswer, at: Date): Promise<number>;

  // The run's requests still pending, closed: it ended. How many.
  abstract closeOfRun(tenant: TenantRef, runId: string): Promise<number>;

  // The member's answered requests of those runs, still running: what their Runner is sent again at
  // its hello. One statement.
  abstract answeredOfRuns(
    owner: OwnerRef,
    runIds: readonly string[],
  ): Promise<PermissionAnswered[]>;
}
