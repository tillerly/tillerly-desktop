import type { z } from 'zod';
import type { anotherMachineSchema } from './approval.validators';

// Where the approval of this machine's Runner is: no code to approve yet, or not signed in; the
// request under way; approved; the person asked whether the sessions move here; their No — this
// machine with no Runner, This machine offering Try again —; or refused by the control plane.
export type ApprovalPhase =
  'waiting' | 'approving' | 'approved' | 'asking' | 'declined' | 'refused';

// What one request of the approval came back with.
export type ApprovalOutcome = 'approved' | 'another_machine' | 'refused';

export type AnotherMachine = z.infer<typeof anotherMachineSchema>;
