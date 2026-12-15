import { RUNNER_ON_ANOTHER_MACHINE } from '@tillerly/contracts/runners/runners.constants';
import { runnerOnAnotherMachineAnswerSchema } from '@tillerly/contracts/runners/runners.validators';
import { z } from 'zod';

// The control plane's refusal of an approval while another machine of the person's is paired (D175):
// the API's answer of 409 RUNNER_ON_ANOTHER_MACHINE (D200), read only when its code is that one,
// naming that machine, when it was last seen and the sessions it runs, which would stop.
export const anotherMachineSchema = runnerOnAnotherMachineAnswerSchema.extend({
  code: z.literal(RUNNER_ON_ANOTHER_MACHINE),
});
