import { Injectable } from '@nestjs/common';
import { GITLAB_LANDED_COMMITS } from '../gitlab.constants';
import type { GitLabThreadNote } from '../gitlab.interface';
import type {
  GitLabDiscussionPayload,
  GitLabMergeRequestPayload,
  GitLabNotePayload,
} from '../gitlab.types';

// What GitLab's merge requests and their discussions mean for the service: the commit a merge
// request landed as, and the notes a review reads.
@Injectable()
export class GitLabReviewUtils {
  // The commit a merge request landed as on its target branch, by its state (GITLAB_LANDED_COMMITS):
  // none until it is merged.
  landedCommitOf(mergeRequest: GitLabMergeRequestPayload): string | null {
    return GITLAB_LANDED_COMMITS[mergeRequest.state](mergeRequest);
  }

  // The notes of the discussions a review reads: never what GitLab wrote itself (a commit added, an
  // approval), never a note of a resolved thread; each with the note its thread starts with.
  reviewedNotesOf(discussions: readonly GitLabDiscussionPayload[]): GitLabThreadNote[] {
    return discussions.flatMap((discussion) =>
      discussion.notes
        .map((note, index) => this.threadNoteOf(note, index, discussion.notes[0]?.id ?? null))
        .filter(({ note }) => !note.system && !(note.resolvable && note.resolved)),
    );
  }

  // A note with the first of its thread: the first one answers none.
  private threadNoteOf(
    note: GitLabNotePayload,
    index: number,
    first: number | null,
  ): GitLabThreadNote {
    return { note, parentId: index === 0 ? null : first };
  }
}
