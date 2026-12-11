import type { z } from 'zod';
import type {
  branchSchema,
  currentUserSchema,
  discussionSchema,
  gitLabMergeRequestStateSchema,
  mergeRequestSchema,
  noteSchema,
  projectSchema,
} from './gitlab.validators';

export type GitLabMergeRequestPayload = z.infer<typeof mergeRequestSchema>;

export type GitLabMergeRequestState = z.infer<typeof gitLabMergeRequestStateSchema>;

export type GitLabProjectPayload = z.infer<typeof projectSchema>;

export type GitLabBranchPayload = z.infer<typeof branchSchema>;

export type GitLabDiscussionPayload = z.infer<typeof discussionSchema>;

export type GitLabNotePayload = z.infer<typeof noteSchema>;

export type GitLabCurrentUserPayload = z.infer<typeof currentUserSchema>;

// The author of a merge request or a note.
export type GitLabUserPayload = GitLabMergeRequestPayload['author'];

// The commit a merge request landed as on its target branch, by its state.
export type GitLabLandedCommit = (mergeRequest: GitLabMergeRequestPayload) => string | null;
