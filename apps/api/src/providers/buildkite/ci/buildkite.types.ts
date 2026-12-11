import type { z } from 'zod';
import type { buildkiteBuildSchema, buildkiteJobSchema } from './buildkite.validators';

export type BuildkiteBuildPayload = z.infer<typeof buildkiteBuildSchema>;
export type BuildkiteJobPayload = z.infer<typeof buildkiteJobSchema>;
