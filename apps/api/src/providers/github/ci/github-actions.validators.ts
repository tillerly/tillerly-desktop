import { z } from 'zod';

// A workflow run, as GitHub's REST API answers it: its workflow's file, its number, the
// commit it ran on, its status and, once completed, its conclusion.
export const workflowRunSchema = z.object({
  id: z.number(),
  path: z.string(),
  run_number: z.number(),
  head_sha: z.string(),
  status: z.string().nullable(),
  conclusion: z.string().nullable(),
  html_url: z.string(),
  run_started_at: z.string().nullable(),
  updated_at: z.string(),
});

// The runs of a repository on one commit.
export const workflowRunsSchema = z.object({ workflow_runs: z.array(workflowRunSchema) });
