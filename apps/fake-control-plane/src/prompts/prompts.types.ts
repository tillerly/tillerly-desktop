import type { PromptView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// What a new Custom prompt is made of: the rest is no version yet, open.
export type NewPrompt = Omit<PromptView, 'archived' | 'fromFirstVersion' | 'versions'>;

// What differs of a prompt from one change to the next.
export type PromptParts = Pick<PromptView, 'name' | 'archived' | 'draft' | 'versions'>;

// What a new prompt's draft starts from: its text, and the revision of the Default instructions it was
// made from, if it was.
export type PromptStart = Pick<PromptView, 'originRevision'> & { text: string };
