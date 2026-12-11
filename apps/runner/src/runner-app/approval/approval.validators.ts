import { z } from 'zod';
import { ANOTHER_MACHINE_CODE, REFUSAL_MAX } from './approval.constants';

// The control plane's refusal of an approval while another machine of the person's is paired (D175,
// a frozen interface): 409 RUNNER_ON_ANOTHER_MACHINE, naming that machine, when it was last seen
// and the sessions it runs, which would stop. Another process's word: read before it is shown.
export const anotherMachineSchema = z.object({
  code: z.literal(ANOTHER_MACHINE_CODE),
  machine: z.string().min(1).max(200),
  lastSeenAt: z.iso.datetime({ offset: true }).nullable(),
  runningSessions: z.number().int().min(0),
});

// A refusal of the control plane, as every refusal of the API is said ({ code, message }): its English
// sentence, shown on This machine as the reason, cut to a line.
export const refusalSchema = z.object({
  code: z.string(),
  message: z.string().max(REFUSAL_MAX),
});
