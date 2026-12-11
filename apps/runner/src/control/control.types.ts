import type { z } from 'zod';
import type {
  runnerConnectionSchema,
  runnerPairingStatusSchema,
  runnerSessionStatusSchema,
  runnerStatusSchema,
} from './control.validators';

export type RunnerConnection = z.infer<typeof runnerConnectionSchema>;
export type RunnerSessionStatus = z.infer<typeof runnerSessionStatusSchema>;
export type RunnerPairingStatus = z.infer<typeof runnerPairingStatusSchema>;
export type RunnerStatus = z.infer<typeof runnerStatusSchema>;

// What a route of the control socket does: the state, its changes, an answer, a confirmation removed.
export type ControlRouteKey = 'status' | 'watch' | 'answer' | 'forget';
