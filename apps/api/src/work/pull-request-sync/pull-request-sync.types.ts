import type { z } from 'zod';
import type { pullRequestOutcomeSchema } from './pull-request-sync.validators';

export type PullRequestOutcome = z.infer<typeof pullRequestOutcomeSchema>;
