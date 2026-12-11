import type { z } from 'zod';
import type { workflowRunSchema } from './github-actions.validators';

export type GitHubWorkflowRun = z.infer<typeof workflowRunSchema>;
