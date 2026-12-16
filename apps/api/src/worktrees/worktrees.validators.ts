import { z } from 'zod';
import { runnerAnswerSchema } from '../runners/runners.validators';
import { worktreeUnreadSchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';

// The member's project a worktree is of, by its clone's remote or its folder; none when no project of
// theirs has that repository (they chose another source since, or it is no project).
export const worktreeProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
});

// The deletion of a worktree asked of the Runner: whether its answer is awaited, and why it failed,
// once the Runner said so.
export const worktreeRemovalViewSchema = z.object({
  answer: runnerAnswerSchema,
  failure: z.string().nullable(),
});

// A worktree of the member's Runner, on Settings › Worktrees (D84): its ticket's folder, the
// Builder ticket of that key (none when no Builder ticket has it), the repository and the
// project it is of, its branch, when its last commit was made, its git state —
// none when it was not read, and why —, whether it is of a layout before the slots' folders, whether a
// session of the member keeps it from being deleted, and its deletion asked last, if one was.
export const worktreeViewSchema = z.object({
  id: z.string(),
  ticket: z.string(),
  builderTicketId: z.string().nullable(),
  repository: z.string(),
  project: worktreeProjectSchema.nullable(),
  branch: z.string().nullable(),
  changedAt: z.string().nullable(),
  uncommitted: z.boolean().nullable(),
  notPushed: z.number().nullable(),
  unread: worktreeUnreadSchema.nullable(),
  oldLayout: z.boolean(),
  path: z.string(),
  inUse: z.boolean(),
  removal: worktreeRemovalViewSchema.nullable(),
});

// Settings › Worktrees, the worktrees of the member's Runner as it last listed them: whether its answer
// to the listing asked last (Refresh) is awaited, when it last listed them, and why its last listing
// failed, if it did.
export const worktreesViewSchema = z.object({
  answer: runnerAnswerSchema,
  listedAt: z.string().nullable(),
  failure: z.string().nullable(),
  worktrees: z.array(worktreeViewSchema),
});
