import { z } from 'zod';

// A pipeline, as GitLab's REST API lists a project's: its id, its number in the project, the
// commit it ran on, its status, what started it (a push, a merge request, a schedule…) and its page.
// The list answers no start nor end: its creation and its last update stand for them.
export const pipelineSchema = z.object({
  id: z.number(),
  iid: z.number(),
  sha: z.string(),
  status: z.string(),
  source: z.string(),
  web_url: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

// The pipelines of a project on one commit.
export const pipelinesSchema = z.array(pipelineSchema);
