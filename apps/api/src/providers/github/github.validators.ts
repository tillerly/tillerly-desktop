import { z } from 'zod';

// What GitHub's API answers whatever is read, at the edge: its GraphQL answer and errors, and a REST
// refusal's message. Each port's own payloads are in its sub-folder's validators.

export const graphQlErrorSchema = z.object({
  type: z.string().optional(),
  message: z.string(),
  path: z.array(z.union([z.string(), z.number()])).optional(),
});

// Every answer of the GraphQL API: its data, null when the whole query failed, and its errors — a
// repository it does not show the token is an error of its alias, beside the data of the others.
export const graphQlAnswerSchema = <T extends z.ZodType>(data: T) =>
  z.object({ data: data.nullish(), errors: z.array(graphQlErrorSchema).optional() });

// Why GitHub answered a status that is not a success, when its body says it.
export const restErrorSchema = z.object({ message: z.string().optional() });

// Whether a repository is private, null when GitHub does not show it to the token.
export const audienceDataSchema = z.object({
  repository: z.object({ isPrivate: z.boolean().nullish() }).nullable(),
});

// What a user may do in a repository, as GitHub's REST API answers it: `admin`, `write`, `read` or
// `none`, a custom role told as the one it is built on.
export const collaboratorPermissionSchema = z.object({ permission: z.string() });
