import { Injectable } from '@nestjs/common';
import { GITHUB_PULL_REQUEST_STATES } from './github.constants';
import { GITHUB_SITE_URL } from '../github.constants';
import type {
  CodeHostBranch,
  CodeHostRepository,
  PullRequest,
  PullRequestComment,
} from '../../../connectors/code-hosts/code-hosts.interface';
import type { GitHubActor, GitHubComment } from './github.interface';
import type {
  GitHubActorPayload,
  GitHubBranchPayload,
  GitHubConversationComment,
  GitHubPullRequestPayload,
  GitHubRepositoryPayload,
  GitHubReview,
  GitHubReviewThread,
  GitHubThreadComment,
} from './github.types';
import { GitHubCursorUtils } from './utils/github-cursor.utils';

// A deleted user, as GitHub names the author of their comments.
const GHOST: GitHubActor = { login: 'ghost' };

// What GitHub answers, as the rest of the service reads it: in the domain's words.
@Injectable()
export class GitHubMapper {
  constructor(private readonly cursors: GitHubCursorUtils) {}

  toPullRequest(pr: GitHubPullRequestPayload): PullRequest {
    return {
      id: pr.number,
      title: pr.title,
      state: GITHUB_PULL_REQUEST_STATES[pr.state],
      sourceBranch: pr.headRefName ?? null,
      destinationBranch: pr.baseRefName ?? null,
      author: pr.author?.login ?? null,
      authorIds: this.idsOf(pr.author),
      createdOn: pr.createdAt ?? null,
      updatedOn: pr.updatedAt ?? null,
      mergeCommit: pr.mergeCommit?.oid ?? null,
      headCommit: pr.headRefOid ?? null,
    };
  }

  // Its HTTPS clone URL is github.com and its slug, with no user; its name is the folder `git clone`
  // makes.
  toRepository(repository: GitHubRepositoryPayload): CodeHostRepository {
    return {
      slug: repository.nameWithOwner,
      name: repository.name,
      remoteUrl: `${GITHUB_SITE_URL}/${repository.nameWithOwner}.git`,
      mainBranch: repository.defaultBranchRef?.name ?? null,
      updatedOn: repository.updatedAt ?? null,
    };
  }

  toBranch(branch: GitHubBranchPayload): CodeHostBranch {
    return { name: branch.name, committedOn: branch.target?.committedDate ?? null };
  }

  // The comments of a pull request a review reads, of its three kinds: the conversation's and
  // the inline ones not hidden, those of a resolved thread dropped, and a review's text when it has
  // one. A comment GitHub gives no id is not read.
  commentsOf(
    conversation: readonly GitHubConversationComment[],
    reviews: readonly GitHubReview[],
    threads: readonly GitHubReviewThread[],
  ): GitHubComment[] {
    return [
      conversation
        .filter((comment) => !comment.isMinimized)
        .map((comment) => this.fromConversation(comment)),
      reviews
        .filter((review) => review.body.trim() !== '')
        .map((review) => this.fromReview(review)),
      threads
        .filter((thread) => !thread.isResolved)
        .flatMap((thread) => thread.comments.nodes)
        .filter((comment) => !comment.isMinimized)
        .map((comment) => this.fromThread(comment)),
    ]
      .flat()
      .filter((comment) => comment.id > 0);
  }

  toComment(comment: GitHubComment): PullRequestComment {
    return {
      id: comment.id,
      cursor: this.cursors.ofComment(comment),
      author: comment.author.login,
      authorIds: this.idsOf(comment.author),
      createdOn: comment.createdAt,
      content: comment.body,
      inline: comment.inline,
      parentId: comment.parentId,
    };
  }

  // Who wrote a comment, told apart from everyone else: GitHub gives an application the login of its
  // name, which a person may have registered as theirs.
  authorKeyOf(author: GitHubActor): string {
    return `${author.__typename ?? null}:${author.login}`;
  }

  // The id and the login of a user: either can name the member.
  idsOf(actor: GitHubActorPayload): string[] {
    return [actor?.databaseId ? String(actor.databaseId) : null, actor?.login ?? null].filter(
      (value): value is string => value !== null,
    );
  }

  // Each comment's time is its publication's, when GitHub says it: a review's comments are created
  // while the review is pending, and are read once it is submitted.
  private fromConversation(comment: GitHubConversationComment): GitHubComment {
    return {
      id: comment.databaseId ?? 0,
      body: comment.body,
      createdAt: comment.publishedAt ?? comment.createdAt,
      author: comment.author ?? GHOST,
      inline: null,
      parentId: null,
    };
  }

  private fromReview(review: GitHubReview): GitHubComment {
    return {
      id: review.databaseId ?? 0,
      body: review.body,
      createdAt: review.submittedAt ?? review.createdAt,
      author: review.author ?? GHOST,
      inline: null,
      parentId: null,
    };
  }

  private fromThread(comment: GitHubThreadComment): GitHubComment {
    return {
      id: comment.databaseId ?? 0,
      body: comment.body,
      createdAt: comment.publishedAt ?? comment.createdAt,
      author: comment.author ?? GHOST,
      inline: {
        path: comment.path ?? null,
        from: comment.startLine ?? comment.line ?? comment.originalLine ?? null,
        to: comment.line ?? comment.originalLine ?? null,
      },
      parentId: comment.replyTo?.databaseId ?? null,
    };
  }
}
