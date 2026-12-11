import { z } from 'zod';

// The builds of a ticket's head commit, folded into one state: none yet, any running, any failed
// or cancelled, or all passed.
export const foldedBuildStateSchema = z.enum(['waiting', 'running', 'passed', 'failed']);
