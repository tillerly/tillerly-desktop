import { Injectable } from '@nestjs/common';
import { GITLAB_PULL_REQUEST_STATES } from './gitlab.constants';
import { GITLAB_SITE_URL } from '../gitlab.constants';
import type {
  CodeHostBranch,
  CodeHostRepository,
  PullRequest,
  PullRequestComment,
} from '../../../connectors/code-hosts/code-hosts.interface';
import type { GitLabThreadNote } from './gitlab.interface';
import type {
  GitLabBranchPayload,
  GitLabCurrentUserPayload,
  GitLabMergeRequestPayload,
  GitLabNotePayload,
  GitLabProjectPayload,
  GitLabUserPayload,
} from './gitlab.types';
import { GitLabCursorUtils } from './utils/gitlab-cursor.utils';
import { GitLabReviewUtils } from './utils/gitlab-review.utils';

// What GitLab answers, as the rest of the service reads it: in the domain's words.
@Injectable()
export class GitLabMapper {
  constructor(
    private readonly cursors: GitLabCursorUtils,
    private readonly reviews: GitLabReviewUtils,
  ) {}

  toPullRequest(mr: GitLabMergeRequestPayload): PullRequest {
    return {
      id: mr.iid,
      title: mr.title,
      state: GITLAB_PULL_REQUEST_STATES[mr.state],
      sourceBranch: mr.source_branch,
      destinationBranch: mr.target_branch,
      author: this.nameOf(mr.author),
      authorIds: this.idsOf(mr.author),
      createdOn: mr.created_at,
      updatedOn: mr.updated_at,
      mergeCommit: this.reviews.landedCommitOf(mr),
      headCommit: mr.sha,
    };
  }

  // Its HTTPS clone URL is gitlab.com and its path, with no user; its name is the last segment of its
  // path, the folder `git clone` makes, never the name GitLab shows.
  toRepository(project: GitLabProjectPayload): CodeHostRepository {
    return {
      slug: project.path_with_namespace,
      name: project.path_with_namespace.split('/').at(-1) ?? project.path_with_namespace,
      remoteUrl: `${GITLAB_SITE_URL}/${project.path_with_namespace}.git`,
      mainBranch: project.default_branch,
      updatedOn: project.last_activity_at,
    };
  }

  toBranch(branch: GitLabBranchPayload): CodeHostBranch {
    return { name: branch.name, committedOn: branch.commit?.committed_date ?? null };
  }

  toComment({ note, parentId }: GitLabThreadNote): PullRequestComment {
    return {
      id: note.id,
      cursor: this.cursors.ofNote(note),
      author: this.nameOf(note.author),
      authorIds: this.idsOf(note.author),
      createdOn: note.created_at,
      content: note.body,
      inline: this.inlineOf(note.position),
      parentId,
    };
  }

  // The token's account, by its id and its username: either can name the member.
  toAccountIds(account: GitLabCurrentUserPayload): string[] {
    return [String(account.id), account.username];
  }

  // A user's id, by which a project's members are asked; null for no user.
  userIdOf(user: GitLabUserPayload): string | null {
    return user?.id ? String(user.id) : null;
  }

  // The id and the username of a user: either can name the member. No user, none.
  private idsOf(user: GitLabUserPayload): string[] {
    const ids = user === null ? [] : [user.id === null ? null : String(user.id), user.username];
    return ids.filter((id): id is string => Boolean(id));
  }

  // A user's name as GitLab shows it, or their username; null for no user.
  private nameOf(user: GitLabUserPayload): string | null {
    return user === null ? null : (user.name ?? user.username);
  }

  // Where a note on the diff is: its file after the change, or before it for a line removed, and its
  // line on each side; null for a note on the merge request itself.
  private inlineOf(position: GitLabNotePayload['position']): PullRequestComment['inline'] {
    return position === null
      ? null
      : {
          path: position.new_path ?? position.old_path,
          from: position.old_line,
          to: position.new_line,
        };
  }
}
