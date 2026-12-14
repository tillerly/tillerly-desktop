import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WriteEffect } from '@/lib/query/effects';
import { useWrite } from '@/lib/query/use-write';
import {
  activateVersion,
  archivePrompt,
  createBlock,
  createPrompt,
  deactivate,
  deleteBlock,
  duplicateBlock,
  getBlocks,
  getLibrary,
  getPrompt,
  getRevision,
  getVersion,
  renamePrompt,
  restoreVersion,
  saveDraft,
  saveVersion,
  updateBlock,
} from './api';
import { promptBlocksKeys, promptsKeys } from '@/lib/query/keys/prompts';

// The reads and writes of Prompts: the library, a prompt, its versions and revisions, the library
// of blocks — each read again after the writes that change it, never polled.
//
// Read when the page opens and after each write, never polled: only their member changes their
// prompts (07-PROMPTS.md, Live).
export const useLibrary = () => useQuery({ queryKey: promptsKeys.library, queryFn: getLibrary });

// One prompt with its versions: its detail, and what its row's menu activates and duplicates — read
// once that menu opens.
export const usePrompt = (id: string, enabled = true) =>
  useQuery({ queryKey: promptsKeys.prompt(id), queryFn: () => getPrompt(id), enabled });

// What a prompt was made from, when it was made from the Default instructions: never changes.
export const useRevision = (hash: string | null) =>
  useQuery({
    queryKey: promptsKeys.revision(hash ?? ''),
    queryFn: () => getRevision(hash ?? ''),
    enabled: hash !== null,
    staleTime: Infinity,
  });

// A version opened read-only (?version=n): never changes.
export const useVersion = (id: string, number: number | null) =>
  useQuery({
    queryKey: promptsKeys.version(id, number ?? 0),
    queryFn: () => getVersion(id, number ?? 0),
    enabled: number !== null,
    staleTime: Infinity,
  });

// A write changes the member's prompts, and nothing else the dashboard reads; a session's page reads
// its prompt again when it is opened.
const PROMPT_WRITE: readonly WriteEffect[] = ['prompts'];

export const useCreatePrompt = () => useWrite(createPrompt, PROMPT_WRITE);

export const useRenamePrompt = () => useWrite(renamePrompt, PROMPT_WRITE);

// An archived prompt's own read is ended: its detail is no longer shown.
export const useArchivePrompt = () =>
  useWrite(archivePrompt, PROMPT_WRITE, (id: string) => [promptsKeys.prompt(id)]);

export const useActivateVersion = () => useWrite(activateVersion, PROMPT_WRITE);

export const useBackToDefault = () => useWrite(deactivate, PROMPT_WRITE);

// The Studio's autosave: the library's "draft changed" and the prompt's draft are read again, so that
// the Studio opened again starts from what was saved. The Studio never reads its text back from them.
export const useSaveDraft = () => useWrite(saveDraft, PROMPT_WRITE);

export const useSaveVersion = () => useWrite(saveVersion, PROMPT_WRITE);

// The prompt is read again — its new version, and its draft, which the Studio then loads.
export const useRestoreVersion = () => useWrite(restoreVersion, PROMPT_WRITE);

// The Block Library: read when the Studio opens and at each search, never polled — a built-in
// block a super admin changes shows at the next read. The list searched before stays on screen
// while the next one is read, so that typing a search never empties the panel.
export const useBlocks = (actor: ActorType | null, q: string) =>
  useQuery({
    queryKey: promptBlocksKeys.list(actor, q),
    queryFn: () => getBlocks(actor, q),
    placeholderData: keepPreviousData,
  });

// An actor's blocks read on demand, through the same key as the panel's: the editor's slash menu
// (D170) asks for them each time it opens. What was read stays good until a block's write
// invalidates it — `fetchQuery` reads again then, where `ensureQueryData` would answer the list of
// before —, so the menu never offers a block deleted nor misses one just made.
export const useReadBlocks = (actor: ActorType) => {
  const client = useQueryClient();
  return () =>
    client.fetchQuery({
      queryKey: promptBlocksKeys.list(actor, ''),
      queryFn: () => getBlocks(actor, ''),
      staleTime: Infinity,
    });
};

// A block's write changes the library of blocks, and no prompt: an inserted block is a copy.
const BLOCK_WRITE: readonly WriteEffect[] = ['blocks'];

export const useCreateBlock = () => useWrite(createBlock, BLOCK_WRITE);

export const useDuplicateBlock = () => useWrite(duplicateBlock, BLOCK_WRITE);

export const useUpdateBlock = () => useWrite(updateBlock, BLOCK_WRITE);

export const useDeleteBlock = () => useWrite(deleteBlock, BLOCK_WRITE);
