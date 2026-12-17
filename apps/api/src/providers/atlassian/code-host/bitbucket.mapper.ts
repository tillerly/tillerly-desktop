import { Injectable } from '@nestjs/common';
import { BITBUCKET_PULL_REQUEST_STATES, BITBUCKET_SITE_URL } from './bitbucket.constants';
import type {
  CodeHostBranch,
  CodeHostRepository,
  PullRequest,
  PullRequestComment,
} from '../../../connectors/code-hosts/code-hosts.interface';
import type {
  BitbucketBranchPayload,
  BitbucketCommentPayload,
  BitbucketPullRequestPayload,
  BitbucketRepositoryPayload,
  BitbucketUserPayload,
} from './bitbucket.types';
import { BitbucketCursorUtils } from './utils/bitbucket-cursor.utils';

// What Bitbucket answers, as the rest of the service reads it: in the domain's words.
@Injectable()
export class BitbucketMapper {
  constructor(private readonly cursors: BitbucketCursorUtils) {}

  toPullRequest(pr: BitbucketPullRequestPayload): PullRequest {
    return {
      id: pr.id,
      title: pr.title,
      state: BITBUCKET_PULL_REQUEST_STATES[pr.state],
      sourceBranch: pr.source?.branch?.name ?? null,
      destinationBranch: pr.destination?.branch?.name ?? null,
      author: pr.author?.display_name ?? null,
      authorIds: this.idsOf(pr.author),
      createdOn: pr.created_on ?? null,
      updatedOn: pr.updated_on ?? null,
      mergeCommit: pr.merge_commit?.hash ?? null,
      headCommit: pr.source?.commit?.hash ?? null,
    };
  }

  // Its HTTPS clone URL is Bitbucket's site and its full name, with no user: the one a clone given
  // by Bitbucket's page has, less who cloned it. Its name is its slug's, the folder `git clone` makes,
  // never the name Bitbucket shows ("Payments API" for payments-api).
  toRepository(repository: BitbucketRepositoryPayload): CodeHostRepository {
    return {
      slug: repository.full_name,
      name: repository.full_name.split('/').at(-1) ?? repository.full_name,
      remoteUrl: `${BITBUCKET_SITE_URL}/${repository.full_name}.git`,
      mainBranch: repository.mainbranch?.name ?? null,
      updatedOn: repository.updated_on ?? null,
    };
  }

  toBranch(branch: BitbucketBranchPayload): CodeHostBranch {
    return { name: branch.name, committedOn: branch.target?.date ?? null };
  }

  toComment(comment: BitbucketCommentPayload): PullRequestComment {
    return {
      id: comment.id,
      cursor: this.cursors.ofComment(comment),
      author: comment.user?.display_name ?? null,
      authorIds: this.idsOf(comment.user),
      createdOn: comment.created_on ?? null,
      content: comment.content?.raw ?? '',
      inline: comment.inline
        ? {
            path: comment.inline.path ?? null,
            from: comment.inline.from ?? null,
            to: comment.inline.to ?? null,
          }
        : null,
      parentId: comment.parent?.id ?? null,
    };
  }

  // A user's id, by which a workspace's members are asked; null for no user.
  userIdOf(user: BitbucketUserPayload): string | null {
    return this.idsOf(user)[0] ?? null;
  }

  // The uuid and the account id of a user: either can name the member.
  idsOf(user: BitbucketUserPayload): string[] {
    return [user?.uuid, user?.account_id].filter((value): value is string => Boolean(value));
  }
}
