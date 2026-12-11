import type { GitLabNotePayload } from './gitlab.types';

// A note of a merge request read for a review, with the note its thread starts with: null for the
// first of a thread, and for a note alone.
export interface GitLabThreadNote {
  note: GitLabNotePayload;
  parentId: number | null;
}

// A page of a list read by its number: the path of GitLab's API, less its page.
export interface GitLabPagedRead {
  path: string;
  page: number;
}
