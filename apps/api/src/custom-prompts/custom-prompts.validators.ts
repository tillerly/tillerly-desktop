import { z } from 'zod';
import { actorTypeSchema } from '../actors/actors.validators';
import {
  CUSTOM_PROMPT_MAX_LENGTH,
  CUSTOM_PROMPT_NAME_MAX_LENGTH,
  PROMPT_VERSION_DESCRIPTION_MAX_LENGTH,
} from './custom-prompts.constants';

// The two parts of an actor's Default prompt (apps/api/prompts/<actor>/): its Core instructions,
// always sent, and its Default instructions, what a member's Custom prompt replaces.
export const promptPartSchema = z.enum(['core', 'instructions']);

// The :actorType of /api/prompts/active/:actorType: any of the four actors.
export const promptActorParamSchema = actorTypeSchema;

// The :number of a version in a path: 1, 2, 3…
export const versionNumberParamSchema = z.coerce.number().int().min(1);

// The :hash of /api/prompt-revisions/:hash: a sha256 in hexadecimal (DefaultPromptsUtils.revisionOf).
export const revisionHashParamSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, 'a revision: 64 hexadecimal digits');

// A Custom prompt's name: never empty once trimmed.
export const promptNameSchema = z.string().trim().min(1).max(CUSTOM_PROMPT_NAME_MAX_LENGTH);

// What a new Custom prompt's draft starts from: nothing, the actor's Default instructions as the code
// has them now, or one of the member's versions of the same actor.
export const promptSourceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('blank') }),
  z.object({ kind: z.literal('default') }),
  z.object({ kind: z.literal('version'), versionId: z.string().min(1) }),
]);

// POST /api/prompts.
export const createPromptBodySchema = z.object({
  actorType: actorTypeSchema,
  name: promptNameSchema,
  from: promptSourceSchema,
});

// PATCH /api/prompts/:id.
export const renamePromptBodySchema = z.object({ name: promptNameSchema });

// PUT /api/prompts/:id/draft: the draft's whole text, as the editor holds it — never trimmed, empty
// allowed —, and when the editor last read it: a draft changed since is refused (DraftChanged).
export const saveDraftBodySchema = z.object({
  text: z.string().max(CUSTOM_PROMPT_MAX_LENGTH),
  expectedUpdatedAt: z.iso.datetime(),
});

// POST /api/prompts/:id/versions: the draft's text becomes the version; its description is optional.
export const saveVersionBodySchema = z.object({
  description: z.string().trim().min(1).max(PROMPT_VERSION_DESCRIPTION_MAX_LENGTH).optional(),
});

// PUT /api/prompts/active/:actorType.
export const activateVersionBodySchema = z.object({ versionId: z.string().min(1) });

// An actor's Default prompt as the code has it now: its Core instructions, Tillerly's, always sent;
// its Default instructions, what a Custom prompt replaces; and the revision of each (prompt_revisions).
export const defaultPromptViewSchema = z.object({
  core: z.string(),
  instructions: z.string(),
  coreRevision: z.string(),
  instructionsRevision: z.string(),
});

// One of the member's open Custom prompts, as the library lists it.
export const promptSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  // Its latest version's number; null before its first.
  latestVersion: z.number().nullable(),
  // When its draft last changed (ISO).
  draftUpdatedAt: z.string(),
  fromFirstVersion: z.boolean(),
});

// The version the member's sessions of an actor run.
export const activeVersionViewSchema = z.object({
  promptId: z.string(),
  versionId: z.string(),
  number: z.number(),
  name: z.string(),
});

// One actor's part of the library.
export const actorPromptsViewSchema = z.object({
  actorType: actorTypeSchema,
  default: defaultPromptViewSchema,
  // Oldest first.
  prompts: z.array(promptSummarySchema),
  // null: the Default prompt runs.
  active: activeVersionViewSchema.nullable(),
  // The placeholders this actor's sessions fill, for the editor to show.
  placeholders: z.array(z.string()).readonly(),
  // What the member's Policy adds after the prompt of this actor's sessions, exactly as a session is
  // told it (PolicyPromptUtils.noteOf, D153): the third part of the Effective prompt the Studio shows
  // '' when the Policy gives this actor neither a secret nor a command.
  policyNote: z.string(),
});

// GET /api/prompts: the triage's, the resolver's, the planner's and the publisher's, in that order.
export const promptLibraryViewSchema = z.object({
  actors: z.array(actorPromptsViewSchema),
});

// A Custom prompt's draft.
export const promptDraftViewSchema = z.object({
  text: z.string(),
  // ISO: what PUT /api/prompts/:id/draft expects back.
  updatedAt: z.string(),
});

// A version, as a prompt lists it.
export const promptVersionSummarySchema = z.object({
  id: z.string(),
  number: z.number(),
  description: z.string().nullable(),
  createdAt: z.string(),
});

// GET /api/prompts/:id, archived or not: an archived one is read-only, for the runs that used it.
export const promptViewSchema = z.object({
  id: z.string(),
  actorType: actorTypeSchema,
  name: z.string(),
  originRevision: z.string().nullable(),
  fromFirstVersion: z.boolean(),
  archived: z.boolean(),
  draft: promptDraftViewSchema,
  // Oldest first.
  versions: z.array(promptVersionSummarySchema),
});

// GET /api/prompt-revisions/:hash.
export const promptRevisionViewSchema = z.object({
  actorType: actorTypeSchema,
  part: promptPartSchema,
  text: z.string(),
  firstSeenAt: z.string(),
});

// PUT /api/prompts/:id/draft.
export const draftSavedViewSchema = z.object({
  updatedAt: z.string(),
});

// A version with its text: GET /api/prompts/:id/versions/:number, and what saving or restoring one
// answers.
export const promptVersionViewSchema = promptVersionSummarySchema.extend({
  text: z.string(),
});
