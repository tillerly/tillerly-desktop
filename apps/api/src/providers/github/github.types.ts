import type { z } from 'zod';
import type { graphQlErrorSchema } from './github.validators';

export type GitHubGraphQlError = z.infer<typeof graphQlErrorSchema>;
