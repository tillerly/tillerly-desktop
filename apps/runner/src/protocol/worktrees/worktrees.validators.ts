import { z } from 'zod';
import { idSchema } from '../common/common.validators';
import { runnerAskedAtSchema } from '../harnesses/harnesses.validators';
import { LISTED_NAME_MAX_CHARS, LISTED_PATH_MAX_CHARS } from '../projects/projects.constants';
import { listedRemoteUrlSchema } from '../projects/projects.validators';
import {
  MAX_LISTED_WORKTREES,
  MAX_SLOT_FOLDER,
  WORKTREE_BRANCH_MAX_CHARS,
  WORKTREE_FAILURE_MAX_CHARS,
  WORKTREE_ID,
  WORKTREE_ID_RULE,
  WORKTREE_LAYOUTS,
  WORKTREE_UNREAD,
} from './worktrees.constants';

export const worktreeIdSchema = z.string().regex(WORKTREE_ID, WORKTREE_ID_RULE);

export const worktreeLayoutSchema = z.enum(WORKTREE_LAYOUTS);

export const worktreeUnreadSchema = z.enum(WORKTREE_UNREAD);

const failureSchema = z.string().min(1).max(WORKTREE_FAILURE_MAX_CHARS);

// A worktree as the member's Runner lists it: its id, where it is — its path, the folder of
// its ticket and its slot's number when it is in one —, the clone it is of, that clone's folder and its
// remote (without credentials), its branch and when its last commit was made, and its git state:
// changes not committed, commits on no branch of the remote. Its state is none when it was not read,
// and `unread` says why: a session runs in its slot's folder, or git could not say.
export const listedWorktreeSchema = z.object({
  id: worktreeIdSchema,
  layout: worktreeLayoutSchema,
  path: z.string().min(1).max(LISTED_PATH_MAX_CHARS),
  folder: z.string().min(1).max(LISTED_NAME_MAX_CHARS),
  slot: z.number().int().min(1).max(MAX_SLOT_FOLDER).nullable(),
  clone: z.string().min(1).max(LISTED_PATH_MAX_CHARS),
  repository: z.string().min(1).max(LISTED_NAME_MAX_CHARS),
  remoteUrl: listedRemoteUrlSchema,
  branch: z.string().min(1).max(WORKTREE_BRANCH_MAX_CHARS).nullable().catch(null),
  changedAt: z.iso.datetime().nullable().catch(null),
  uncommitted: z.boolean().nullable(),
  notPushed: z.number().int().min(0).nullable(),
  unread: worktreeUnreadSchema.nullable(),
});

// The deletion a report answers: the worktree, the ask it followed, and why it failed, if it did.
export const reportedRemovalSchema = z.object({
  worktree: worktreeIdSchema,
  askedAt: z.iso.datetime().transform((value) => new Date(value)),
  failure: failureSchema.nullable(),
});

// POST /api/runner/worktrees: the Runner's worktrees as it listed them now — none when it could not
// list them, and the API keeps the last listing —, the last listing asked of it it answers and the
// tenant whose page asked it (D175: null for a listing nobody asked, at its hello or a session's
// end, and from an older Runner), why the listing failed, if it did, and the deletion it answers,
// when it sends it after one.
export const runnerWorktreesBodySchema = z.object({
  askedAt: runnerAskedAtSchema,
  tenantId: idSchema.nullable().default(null),
  worktrees: z.array(listedWorktreeSchema).max(MAX_LISTED_WORKTREES).nullable(),
  failure: failureSchema.nullable(),
  removal: reportedRemovalSchema.nullable(),
});
