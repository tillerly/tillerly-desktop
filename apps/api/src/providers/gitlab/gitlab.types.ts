import type { z } from 'zod';
import type { graphQlErrorSchema } from './gitlab.validators';

// An error of GitLab's GraphQL API.
export type GitLabGraphQlError = z.infer<typeof graphQlErrorSchema>;
