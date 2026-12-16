import type { z } from 'zod';
import type { pauseBodySchema, sessionsChoiceSchema } from './pause.validators';

export type SessionsChoice = z.infer<typeof sessionsChoiceSchema>;
export type PauseBody = z.infer<typeof pauseBodySchema>;
