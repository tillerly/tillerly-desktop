import { z } from 'zod';

// What Buildkite answers, read at the edge: only the fields the service uses.

export const buildkiteBuildSchema = z.object({
  id: z.string(),
  number: z.number(),
  state: z.string(),
  web_url: z.string(),
  commit: z.string(),
  started_at: z.string().nullish(),
  finished_at: z.string().nullish(),
  pipeline: z.object({
    slug: z.string(),
    name: z.string().optional(),
    // The git remote the pipeline builds.
    repository: z.string().nullish(),
  }),
});

export const buildkiteBuildsSchema = z.array(buildkiteBuildSchema);

// A job of a build, read when a Fix the build session asks for the failed jobs (D163): its id, by
// which its log is read, its type (only a `script` job has a log) and its state.
export const buildkiteJobSchema = z.object({
  id: z.string(),
  type: z.string(),
  state: z.string(),
  name: z.string().nullish(),
});

// A build with its jobs embedded, as the build endpoint answers (D163).
export const buildkiteBuildJobsSchema = z.object({
  jobs: z.array(buildkiteJobSchema),
});

// Whatever answers a check: only that it answered matters.
export const buildkiteAnyAnswerSchema = z.unknown();
