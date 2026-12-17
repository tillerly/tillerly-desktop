import { z } from 'zod';

// What GitLab's API answers whatever is read, at the edge: why it answered a status that is not a
// success, when its body says it in one sentence. Each port's own payloads are in its sub-folder's
// validators.
export const restErrorSchema = z.object({
  message: z.string().optional(),
  error: z.string().optional(),
  error_description: z.string().optional(),
});

// A field GitLab may leave out or answer null: null either way, settled once here so that no reader
// of a payload asks again whether it is there.
export const orNull = <T extends z.ZodType>(schema: T) =>
  schema.nullish().transform((value) => value ?? null);

// A text GitLab may leave out or answer null: empty either way.
export const orEmpty = z
  .string()
  .nullish()
  .transform((text) => text ?? '');

// A flag GitLab may leave out or answer null: not set either way.
export const orFalse = z
  .boolean()
  .nullish()
  .transform((flag) => flag ?? false);

// A GraphQL error, as GitLab's GraphQL API answers one beside or instead of its data.
export const graphQlErrorSchema = z.object({ message: z.string() });

// A GraphQL answer: its data, null when the whole query failed or GitLab answered none, and its
// errors, none when it names none. Read only for the group's epics, which GitLab's REST API
// reads no more (its Epics API deprecated since 17.0).
export const graphQlAnswerSchema = <T extends z.ZodType>(data: T) =>
  z.object({
    data: data.nullish().transform((answered) => answered ?? null),
    errors: z.array(graphQlErrorSchema).default([]),
  });

// Who sees a project: `private`, `internal` or `public`.
export const visibilitySchema = z.object({ visibility: orNull(z.string()) });

// A member of a project, its groups' included: what they may do there, by GitLab's access levels.
export const memberSchema = z.object({ access_level: z.number() });

export const membersSchema = z.array(memberSchema);
