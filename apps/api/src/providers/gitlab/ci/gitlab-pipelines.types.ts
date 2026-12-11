import type { z } from 'zod';
import type { pipelineSchema } from './gitlab-pipelines.validators';

export type GitLabPipeline = z.infer<typeof pipelineSchema>;
