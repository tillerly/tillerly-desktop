import { z } from 'zod';

// What becomes of the person's sessions (D204): they start again (Resume); the ones running finish and
// no other starts (Pause); or the ones running stop too (Stop now).
export const sessionsChoiceSchema = z.enum(['start', 'finish', 'stop']);

// PUT /api/me/pause.
export const pauseBodySchema = z.object({ sessions: sessionsChoiceSchema });
