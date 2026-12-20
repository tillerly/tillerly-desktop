import type { MemberGrants } from '../protocol/policies/policies.types';
import type { ConfirmationLine, ConfirmationReason } from '../protocol/control/control.types';

// A job's Policy before its harness starts, or a command a Permission request allowed during its session
// (MachineConfirmationsService.grantsOf): its run, the keys of its tickets, what it asks to run outside the
// sandbox and why, what stops it, how long it may wait, and where a line of its log is told.
export interface ConfirmationRequest {
  runId: string;
  tickets: string[];
  grants: MemberGrants;
  reason: ConfirmationReason;
  signal: AbortSignal;
  timeoutMs: number;
  tell: (message: string) => void;
}

// What the machine lets the job run outside the sandbox, and how long it waited for its answer: the
// wait counts in the session's timeout.
export interface MachineGrants {
  grants: MemberGrants;
  waitedMs: number;
}

// The machine's answer to a job's lines: confirmed or not, whether a Runner app was there to ask, and
// how long it took.
export interface ConfirmationDecision {
  confirmed: boolean;
  asked: boolean;
  waitedMs: number;
}

// What decides how a job's lines are answered: the lines not confirmed, and whether a Runner app
// watches the control socket.
export interface ConfirmationFacts {
  unconfirmed: readonly ConfirmationLine[];
  watched: boolean;
}

// One way of answering a job's lines: when it holds, and how it answers.
export interface ConfirmationWay {
  holds: (facts: ConfirmationFacts) => boolean;
  answer: (
    request: ConfirmationRequest,
    unconfirmed: readonly ConfirmationLine[],
  ) => Promise<ConfirmationDecision>;
}

// A job waiting for its answer, settled by the Runner app's — or, the app gone, as with no app to ask.
export interface PendingConfirmation {
  settle: (confirmed: boolean, asked: boolean) => void;
}
