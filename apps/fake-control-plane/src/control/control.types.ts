import type { z } from 'zod';
import type { controlJobBodySchema } from './control.validators';

// POST /_control/jobs's body, its defaults written.
export type ControlJobBody = z.output<typeof controlJobBodySchema>;
