import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { inTenant } from '@/lib/query/tenant-key';

// The query keys of Prompts, in the tenant shown: the library and the prompts under one root, the
// library of blocks under its own, so that a write of one never reads the other again.
//
// Every key of Prompts under one root in the tenant shown: a write reads the library and the
// prompts again.
export const promptsKeys = {
  get all() {
    return inTenant(['prompts']);
  },
  get library() {
    return inTenant(['prompts', 'library']);
  },
  prompt: (id: string) => inTenant(['prompts', 'prompt', id]),
  // A version never changes: its text is its number's, under its prompt.
  version: (id: string, number: number) => inTenant(['prompts', 'prompt', id, 'version', number]),
  // A revision of a Default prompt's part never changes: its text is its hash's.
  revision: (hash: string) => inTenant(['prompts', 'revision', hash]),
};

// The blocks of the Studio's library, under a root of their own: a write of the prompts —
// the draft's autosave, every two seconds of typing — changes no block, and must not read them again.
export const promptBlocksKeys = {
  get all() {
    return inTenant(['prompt-blocks']);
  },
  // An actor's blocks, or every actor's ('' for none), searched by `q`.
  list: (actor: ActorType | null, q: string) => inTenant(['prompt-blocks', actor ?? '', q]),
};
