import type { PermissionAnswer } from '@tillerly/runner/protocol/policies/policies.types';
import type { AnsweredStatus, PermissionRequestStatus } from './permission-requests.types';

// The partial unique index of one pending request by run, kind and target, hand-written in the
// migration: its collision is read as "asked already".
export const ONE_PENDING_PERMISSION_REQUEST = 'permission_requests_one_pending';

// The primary key: a post the Runner sent again, under the id it stored once.
export const PERMISSION_REQUEST_KEY = 'permission_requests_pkey';

// The status each answer leaves a request in: allowed once, for the session or always; denied.
export const ANSWER_STATUSES: Readonly<Record<PermissionAnswer, AnsweredStatus>> = {
  once: 'allowed',
  session: 'allowed',
  always: 'allowed',
  deny: 'denied',
};

// Whether an answer writes a rule of the member's Policy (D154): Always alone, in its transaction.
export const ANSWER_WRITES_RULE: Readonly<Record<PermissionAnswer, boolean>> = {
  once: false,
  session: false,
  always: true,
  deny: false,
};

// Whether a request of a status was answered already: what a second answer is refused for.
export const ANSWERED: Readonly<Record<PermissionRequestStatus, boolean>> = {
  pending: false,
  allowed: true,
  denied: true,
  closed: false,
};

// The statuses whose answer the Runner is sent again at its hello.
export const ANSWERED_STATUSES: readonly AnsweredStatus[] = ['allowed', 'denied'];

// A destination as a request names it, host:port: the port after the last colon.
export const DESTINATION_TARGET = /^(?<host>.+):(?<port>\d{1,5})$/;
