import type { PromptRevisionRecord } from './custom-prompts.interface';
import type { PromptRevisionView } from './custom-prompts.types';

// Every text a part of a Default prompt has had, by its hash: written when the API starts, or when a
// Custom prompt is made from the default; never changed nor deleted, the same for every organization.
export abstract class PromptRevisionRepository {
  // The revisions not recorded yet, recorded in one statement (INSERT … ON CONFLICT (hash) DO
  // NOTHING): how many were new.
  abstract record(revisions: readonly PromptRevisionRecord[]): Promise<number>;

  // The text a revision names; null for a hash never recorded.
  abstract textOf(hash: string): Promise<string | null>;

  // The revision, as GET /api/prompt-revisions/:hash answers it; null for a hash never recorded.
  abstract find(hash: string): Promise<PromptRevisionView | null>;
}
