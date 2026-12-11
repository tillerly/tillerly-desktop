import { z } from 'zod';

// The state of a CI build, whichever provider ran it.
export const buildStateSchema = z.enum(['running', 'passed', 'failed', 'cancelled']);
