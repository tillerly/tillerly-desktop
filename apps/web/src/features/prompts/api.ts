import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  ActivateVersionBody,
  CreatePromptBody,
  RenamePromptBody,
  SaveDraftBody,
  SaveVersionBody,
  DraftSavedView,
  PromptLibraryView,
  PromptRevisionView,
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import type {
  CreatePromptBlockBody,
  DuplicatePromptBlockBody,
  UpdatePromptBlockBody,
  PromptBlockView,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { http, searchParams } from '@/lib/http/client';

// The requests of Prompts, through the dashboard's HTTP module: the library, a Custom prompt, its
// draft, versions and active one, a revision of a Default prompt, and the library of blocks.
//
// A prompt renamed: which, and its new name.
export interface RenamePromptInput {
  id: string;
  body: RenamePromptBody;
}

// A prompt's draft saved, if it is still as the Studio read it.
export interface SaveDraftInput {
  id: string;
  body: SaveDraftBody;
}

// A prompt's draft saved as its next version.
export interface SaveVersionInput {
  id: string;
  body: SaveVersionBody;
}

// An earlier version of a prompt, restored as its next.
export interface RestoreVersionInput {
  id: string;
  number: number;
}

// A version activated for an actor's sessions.
export interface ActivateVersionInput {
  actorType: ActorType;
  body: ActivateVersionBody;
}

const promptUrl = (id: string): string => `/prompts/${encodeURIComponent(id)}`;

const activeUrl = (actorType: ActorType): string => `/prompts/active/${actorType}`;

export const getLibrary = () => http.get<PromptLibraryView>('/prompts');

export const getPrompt = (id: string) => http.get<PromptView>(promptUrl(id));

// A text a Default prompt's part has had: what a Custom prompt was made from.
export const getRevision = (hash: string) =>
  http.get<PromptRevisionView>(`/prompt-revisions/${encodeURIComponent(hash)}`);

export const createPrompt = (body: CreatePromptBody) => http.post<PromptView>('/prompts', body);

export const renamePrompt = ({ id, body }: RenamePromptInput) =>
  http.patch<PromptView>(promptUrl(id), body);

// The Studio's autosave: refused 409 DRAFT_CHANGED when the draft changed since it was read.
export const saveDraft = ({ id, body }: SaveDraftInput) =>
  http.put<DraftSavedView>(`${promptUrl(id)}/draft`, body);

// The draft as it is on the server becomes the next version; refused 400 UNKNOWN_PLACEHOLDERS.
export const saveVersion = ({ id, body }: SaveVersionInput) =>
  http.post<PromptVersionView>(`${promptUrl(id)}/versions`, body);

// A version with its text, opened read-only.
export const getVersion = (id: string, number: number) =>
  http.get<PromptVersionView>(`${promptUrl(id)}/versions/${number}`);

// Its text becomes the prompt's next version and its draft; the versions after it stay
// (CustomPromptsService.restore). The draft's instant moves on: an editor that read it before is
// refused its next save, so the Studio reads the draft again.
export const restoreVersion = ({ id, number }: RestoreVersionInput) =>
  http.post<PromptVersionView>(`${promptUrl(id)}/versions/${number}/restore`);

// Archived: out of the library, its versions kept for the sessions that ran them.
export const archivePrompt = (id: string) => http.delete<void>(promptUrl(id));

export const activateVersion = ({ actorType, body }: ActivateVersionInput) =>
  http.put<void>(activeUrl(actorType), body);

// Back to the default.
export const deactivate = (actorType: ActorType) => http.delete<void>(activeUrl(actorType));

// A custom block of the member's changed: which, and the fields given.
export interface UpdateBlockInput {
  id: string;
  body: UpdatePromptBlockBody;
}

// A block copied as the member's own: which, and whether it is built in or theirs.
export interface DuplicateBlockInput {
  id: string;
  body: DuplicatePromptBlockBody;
}

const BLOCKS_URL = '/prompt-blocks';

const blockUrl = (id: string): string => `${BLOCKS_URL}/${encodeURIComponent(id)}`;

// The library of blocks: the built-in ones by position, then the member's by name; for an
// actor, or every one's (null); searched in their names and descriptions ('' for no search).
export const getBlocks = (actor: ActorType | null, q: string) =>
  http.get<PromptBlockView[]>(
    `${BLOCKS_URL}${searchParams({ actor: actor ?? undefined, q: q === '' ? undefined : q })}`,
  );

// Refused 400 UNKNOWN_PLACEHOLDERS, 400 BLOCK_RESTATES_THE_CORE, 409 PROMPT_BLOCK_NAME_TAKEN.
export const createBlock = (body: CreatePromptBlockBody) =>
  http.post<PromptBlockView>(BLOCKS_URL, body);

// A copy named after its source, "Testing (copy)"; refused 409 when that name is taken.
export const duplicateBlock = ({ id, body }: DuplicateBlockInput) =>
  http.post<PromptBlockView>(`${blockUrl(id)}/duplicate`, body);

// A custom block only: a built-in one is refused 403 BUILTIN_BLOCK_READ_ONLY.
export const updateBlock = ({ id, body }: UpdateBlockInput) =>
  http.patch<PromptBlockView>(blockUrl(id), body);

// The prompts that inserted it keep their text: a block is copied, never linked.
export const deleteBlock = (id: string) => http.delete<void>(blockUrl(id));
