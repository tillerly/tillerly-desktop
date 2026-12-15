import { MY_RUNNER, RUNNERS_PATH } from '@tillerly/contracts/runners/runners.constants';
import { API_PREFIX } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { ApprovalAnswer } from './approval.interface';
import type { ApprovalOutcome, ApprovalPhase } from './approval.types';

// The approval of this machine's Runner by the application (D175, D180): the person's own
// Runner, out of the tenant's mount, approved with the desktop sign-in's bearer — its route the
// API's (D200).
export const APPROVAL_ROUTE = {
  method: 'PUT',
  path: `/${API_PREFIX}/${RUNNERS_PATH}/${MY_RUNNER}`,
} as const;

// The status of the refusal that asks whether the sessions move here.
export const ANOTHER_MACHINE_STATUS = 409;

// What the approval's body is sent as.
export const JSON_CONTENT_TYPE = 'application/json';

// Where the approval goes after each outcome of a request: approved, a question asked of the person,
// or refused — a code expired, the sign-in ended (its 401 forgets the token, ControlPlaneForwarder).
export const PHASE_AFTER: Readonly<Record<ApprovalOutcome, ApprovalPhase>> = {
  approved: 'approved',
  another_machine: 'asking',
  refused: 'refused',
};

// The approval's state machine: which phase may follow which. A code approved, declined or refused
// may be approved again — a new code, Try again —; an approval under way only ends.
export const APPROVAL_TRANSITIONS: Readonly<Record<ApprovalPhase, readonly ApprovalPhase[]>> = {
  waiting: ['approving'],
  approving: ['approved', 'asking', 'refused'],
  asking: ['approving', 'declined'],
  approved: ['approving'],
  declined: ['approving'],
  refused: ['approving'],
};

// What an approval the control plane did not answer reads as: a refusal, with no status.
export const UNANSWERED: ApprovalAnswer = { status: 0, text: '' };

// The longest reason of a refusal This machine shows.
export const REFUSAL_MAX = 500;
