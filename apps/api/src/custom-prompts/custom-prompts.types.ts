import type { z } from 'zod';
import type {
  activateVersionBodySchema,
  createPromptBodySchema,
  promptPartSchema,
  promptSourceSchema,
  renamePromptBodySchema,
  saveDraftBodySchema,
  saveVersionBodySchema,
  promptLibraryViewSchema,
  promptViewSchema,
  promptRevisionViewSchema,
  draftSavedViewSchema,
  promptVersionViewSchema,
  actorPromptsViewSchema,
  promptDraftViewSchema,
  promptVersionSummarySchema,
  defaultPromptViewSchema,
  promptSummarySchema,
  activeVersionViewSchema,
} from './custom-prompts.validators';

// The core or the instructions of a Default prompt.
export type PromptPart = z.infer<typeof promptPartSchema>;

// What a new Custom prompt's draft starts from.
export type PromptSource = z.infer<typeof promptSourceSchema>;
export type PromptSourceKind = PromptSource['kind'];

export type CreatePromptBody = z.infer<typeof createPromptBodySchema>;
export type RenamePromptBody = z.infer<typeof renamePromptBodySchema>;
export type SaveDraftBody = z.infer<typeof saveDraftBodySchema>;
export type SaveVersionBody = z.infer<typeof saveVersionBodySchema>;
export type ActivateVersionBody = z.infer<typeof activateVersionBodySchema>;

// What an archive of a prompt came to: archived; refused, its prompt holding the active version
// (custom_prompts_archived_not_active); or none of the member's open prompts has the id.
export type ArchiveOutcome = 'archived' | 'active' | 'missing';

export type PromptLibraryView = z.infer<typeof promptLibraryViewSchema>;

export type PromptView = z.infer<typeof promptViewSchema>;

export type PromptRevisionView = z.infer<typeof promptRevisionViewSchema>;

export type DraftSavedView = z.infer<typeof draftSavedViewSchema>;

export type PromptVersionView = z.infer<typeof promptVersionViewSchema>;

export type ActorPromptsView = z.infer<typeof actorPromptsViewSchema>;

export type PromptDraftView = z.infer<typeof promptDraftViewSchema>;

export type PromptVersionSummary = z.infer<typeof promptVersionSummarySchema>;

export type DefaultPromptView = z.infer<typeof defaultPromptViewSchema>;

export type PromptSummary = z.infer<typeof promptSummarySchema>;

export type ActiveVersionView = z.infer<typeof activeVersionViewSchema>;
