import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import {
  ACCESS_QUERY,
  BRANCH_QUERY,
  BRANCHES_QUERY,
  BRANCH_PULL_REQUESTS_QUERY,
  COMMENTS_QUERY,
  COMMIT_QUERY,
  PULL_REQUEST_QUERY,
  REPOSITORIES_QUERY,
  REPOSITORY_QUERY,
  VIEWER_QUERY,
} from './github-queries.constants';
import {
  GITHUB_BRANCH_PAGE,
  GITHUB_COMMENT_PAGE,
  GITHUB_HOSTS,
  GITHUB_REPOSITORIES_PER_QUERY,
  GITHUB_SEARCH_PAGE,
  GITHUB_SEARCH_PAGES,
  GITHUB_SSH_REMOTE,
  GIT_BRANCH_REF_PREFIX,
} from './github.constants';
import { GitHubError } from './github.errors';
import { GitHubMapper } from './github.mapper';
import type { GitHubRepositoryPayload } from './github.types';
import {
  branchDataSchema,
  accessDataSchema,
  branchPullRequestsDataSchema,
  branchesDataSchema,
  commentsDataSchema,
  commitDataSchema,
  openPullRequestsDataSchema,
  pullRequestDataSchema,
  repositoriesDataSchema,
  repositoryDataSchema,
  viewerDataSchema,
} from './github.validators';
import { CodeHost } from '../../../connectors/code-hosts/code-host.port';
import {
  CODE_HOST_BRANCH_PAGE,
  CODE_HOST_REPOSITORY_PAGE,
} from '../../../connectors/code-hosts/code-hosts.constants';
import type {
  BranchPage,
  BranchQuery,
  BranchRef,
  CodeHostRepository,
  CommentsQuery,
  CommitRef,
  PullRequest,
  PullRequestComment,
  PullRequestRef,
  RepositoryPage,
  RepositoryPullRequests,
  RepositoryQuery,
} from '../../../connectors/code-hosts/code-hosts.interface';
import type { VendorError } from '../../../connectors/connectors.errors';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { raise } from '../../../common/assert';
import {
  GITHUB_CI_CONFIG_FILES,
  GITHUB_CONNECTOR_KEY,
  GITHUB_NAME,
  GITHUB_REMOTE,
  GITHUB_REFUSED_STATUSES,
  GITHUB_SITE_URL,
} from '../github.constants';
import type { GitHubErrorKind, GitHubQuery } from '../github.interface';
import type { GitHubGraphQlError } from '../github.types';
import { GitHubFailureUtils } from '../utils/github-failure.utils';
import { GitHubApiUtils } from '../utils/github-api.utils';
import { GitHubCursorUtils } from './utils/github-cursor.utils';
import { GitHubQueryUtils } from './utils/github-query.utils';

// The second CodeHost (D129): read-only access to github.com with the member's fine-grained
// token, through GitHub's GraphQL API — the lists of repositories and branches by their dates,
// the three kinds of a pull request's comments with their threads' resolution in one query, the
// open pull requests of every repository of a member in one query.
@Injectable()
export class GitHubClient extends CodeHost {
  readonly connectorKey = GITHUB_CONNECTOR_KEY;
  readonly name = GITHUB_NAME;
  readonly ciConfigFiles = GITHUB_CI_CONFIG_FILES;
  readonly hosts = GITHUB_HOSTS;
  readonly remote = GITHUB_REMOTE;
  readonly refusedStatuses = GITHUB_REFUSED_STATUSES;
  // Its failures are the code host's.
  private readonly errors: GitHubErrorKind = {
    of: (message, status) => new GitHubError(message, status),
  };

  constructor(
    private readonly graphql: GitHubApiUtils,
    private readonly mapper: GitHubMapper,
    private readonly queries: GitHubQueryUtils,
    private readonly cursors: GitHubCursorUtils,
    private readonly failures: GitHubFailureUtils,
  ) {
    super();
  }

  sshCloneUrlOf(slug: string): string {
    return `${GITHUB_SSH_REMOTE}:${slug}.git`;
  }

  pullRequestUrl({ repo, id }: PullRequestRef): string {
    return `${GITHUB_SITE_URL}/${repo}/pull/${id}`;
  }

  // GitHub's compare page, against the repository's default branch.
  pullRequestCreateUrl(slug: string, sourceBranch: string): string {
    return `${GITHUB_SITE_URL}/${slug}/compare/${sourceBranch}?expand=1`;
  }

  // One page of the repositories the token reads, the most recently updated first. GitHub's list
  // cannot be searched by name: with a query, pages are read until one holds enough repositories whose
  // name holds it, or GITHUB_SEARCH_PAGES were read. The cursor is GitHub's.
  async listRepositories(
    owner: OwnerRef,
    { query, cursor }: RepositoryQuery,
  ): Promise<RepositoryPage> {
    const needle = query.trim().toLowerCase();
    const pages = needle ? GITHUB_SEARCH_PAGES : 1;
    let found: GitHubRepositoryPayload[] = [];
    let after = cursor;
    for (let page = 0; page < pages; page += 1) {
      const { viewer } = await this.read(
        owner,
        {
          query: REPOSITORIES_QUERY,
          variables: { first: needle ? GITHUB_SEARCH_PAGE : CODE_HOST_REPOSITORY_PAGE, after },
        },
        repositoriesDataSchema,
      );
      const { nodes, pageInfo } = viewer.repositories;
      found = found.concat(
        nodes.filter((repository) => repository.name.toLowerCase().includes(needle)),
      );
      after = pageInfo.hasNextPage ? (pageInfo.endCursor ?? null) : null;
      if (after === null || found.length >= CODE_HOST_REPOSITORY_PAGE) {
        break;
      }
    }
    return {
      repositories: found.map((repository) => this.mapper.toRepository(repository)),
      nextCursor: after,
    };
  }

  async getRepository(owner: OwnerRef, slug: string): Promise<CodeHostRepository> {
    const { repository } = await this.read(
      owner,
      { query: REPOSITORY_QUERY, variables: this.queries.partsOf(slug) },
      repositoryDataSchema,
    );
    return this.mapper.toRepository(repository ?? raise(this.failures.notShown(this.errors, slug)));
  }

  // One page of the repository's branches, the most recently committed first; with a query, those
  // whose name holds it. The cursor is GitHub's.
  async listBranches(owner: OwnerRef, { repo, query, cursor }: BranchQuery): Promise<BranchPage> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: BRANCHES_QUERY,
        variables: {
          owner: parts.owner,
          name: parts.name,
          first: CODE_HOST_BRANCH_PAGE,
          after: cursor,
          query: query || null,
        },
      },
      branchesDataSchema,
    );
    const refs = repository?.refs ?? raise(this.failures.notShown(this.errors, repo));
    return {
      branches: refs.nodes.map((branch) => this.mapper.toBranch(branch)),
      nextCursor: refs.pageInfo.hasNextPage ? (refs.pageInfo.endCursor ?? null) : null,
    };
  }

  // One branch by its full name: GitHub answers no ref for none.
  async branchExists(owner: OwnerRef, { repo, branch }: BranchRef): Promise<boolean> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: BRANCH_QUERY,
        variables: {
          owner: parts.owner,
          name: parts.name,
          qualifiedName: `${GIT_BRANCH_REF_PREFIX}${branch}`,
        },
      },
      branchDataSchema,
    );
    return (repository ?? raise(this.failures.notShown(this.errors, repo))).ref !== null;
  }

  async listOpenPullRequests(owner: OwnerRef, repo: string): Promise<PullRequest[]> {
    const [read] = await this.listOpenPullRequestsOf(owner, [repo]);
    if (!read || read.failure) {
      throw read?.failure ?? this.failures.notShown(this.errors, repo);
    }
    return read.pullRequests;
  }

  // The repositories in as few queries as GitHub's limits allow, one alias each: a
  // repository GitHub does not show the token fails alone; a rate limit, or a query refused as a whole,
  // fails them all.
  async listOpenPullRequestsOf(
    owner: OwnerRef,
    repos: readonly string[],
  ): Promise<RepositoryPullRequests[]> {
    let reads: RepositoryPullRequests[] = [];
    for (let start = 0; start < repos.length; start += GITHUB_REPOSITORIES_PER_QUERY) {
      reads = reads.concat(
        await this.openPullRequestsOf(
          owner,
          repos.slice(start, start + GITHUB_REPOSITORIES_PER_QUERY),
        ),
      );
    }
    return reads;
  }

  // One query of open pull requests, one alias per repository.
  private async openPullRequestsOf(
    owner: OwnerRef,
    repos: readonly string[],
  ): Promise<RepositoryPullRequests[]> {
    const { data, errors } = await this.graphql.query(
      owner,
      this.queries.openPullRequestsOf(repos),
      openPullRequestsDataSchema,
      this.errors,
    );
    const whole = errors.filter((error) => typeof error.path?.[0] !== 'string');
    if (!data || whole.length > 0 || this.failures.isRateLimitedBy(errors)) {
      throw this.failures.ofErrors(this.errors, errors);
    }
    return repos.map((repo, index) => {
      const alias = this.queries.aliasOf(index);
      const own = errors.filter((error) => error.path?.[0] === alias);
      const read = data[alias];
      return {
        repo,
        pullRequests: (read?.pullRequests.nodes ?? []).map((pr) => this.mapper.toPullRequest(pr)),
        failure: own.length > 0 || !read ? this.repositoryFailure(repo, own) : null,
      };
    });
  }

  // The newest few, newest first: a branch has few pull requests, and the newest is the one that
  // counts.
  async listPullRequestsOfBranch(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest[]> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: BRANCH_PULL_REQUESTS_QUERY,
        variables: { owner: parts.owner, name: parts.name, branch, first: GITHUB_BRANCH_PAGE },
      },
      branchPullRequestsDataSchema,
    );
    return (repository ?? raise(this.failures.notShown(this.errors, repo))).pullRequests.nodes.map(
      (pr) => this.mapper.toPullRequest(pr),
    );
  }

  async getPullRequest(owner: OwnerRef, { repo, id }: PullRequestRef): Promise<PullRequest> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: PULL_REQUEST_QUERY,
        variables: { owner: parts.owner, name: parts.name, number: id },
      },
      pullRequestDataSchema,
    );
    return this.mapper.toPullRequest(
      repository?.pullRequest ??
        raise(this.failures.notShown(this.errors, `pull request #${id} of ${repo}`)),
    );
  }

  // The full hash of a commit of the repository, from an abbreviated one.
  async fullCommitHash(owner: OwnerRef, { repo, hash }: CommitRef): Promise<string> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: COMMIT_QUERY,
        variables: { owner: parts.owner, name: parts.name, expression: hash },
      },
      commitDataSchema,
    );
    return (
      repository?.object ?? raise(this.failures.notShown(this.errors, `commit ${hash} of ${repo}`))
    ).oid;
  }

  // The comments of the three kinds after the cursor, neither hidden nor in a resolved thread, oldest
  // first. GitHub cannot filter them by date: the newest GITHUB_COMMENT_PAGE of each kind are
  // read, and those after the cursor kept.
  async listComments(
    owner: OwnerRef,
    { repo, id, after }: CommentsQuery,
  ): Promise<PullRequestComment[]> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: COMMENTS_QUERY,
        variables: { owner: parts.owner, name: parts.name, number: id, last: GITHUB_COMMENT_PAGE },
      },
      commentsDataSchema,
    );
    const pullRequest =
      repository?.pullRequest ??
      raise(this.failures.notShown(this.errors, `pull request #${id} of ${repo}`));
    const from = this.cursors.positionOf(after);
    return this.mapper
      .commentsOf(
        pullRequest.comments.nodes,
        pullRequest.reviews.nodes,
        pullRequest.reviewThreads.nodes,
      )
      .filter((comment) => this.cursors.isAfter(comment, from))
      .sort((a, b) => this.cursors.compare(a, b))
      .map((comment) => this.mapper.toComment(comment));
  }

  newestCursor(cursors: readonly (string | null)[]): string | null {
    return this.cursors.newest(cursors);
  }

  // The token's account: the member, whose comments are replies, not reviews.
  async currentAccountIds(owner: OwnerRef): Promise<string[]> {
    const { viewer } = await this.read(
      owner,
      { query: VIEWER_QUERY, variables: {} },
      viewerDataSchema,
    );
    return this.mapper.idsOf(viewer);
  }

  // Checks the token on a repository when one is known, else on the account.
  async checkAccess(owner: OwnerRef, repo: string | null): Promise<string> {
    if (repo) {
      const { repository } = await this.read(
        owner,
        { query: ACCESS_QUERY, variables: this.queries.partsOf(repo) },
        accessDataSchema,
      );
      return repository
        ? `Can read the pull requests of ${repo}`
        : raise(this.failures.notShown(this.errors, repo));
    }
    await this.read(owner, { query: VIEWER_QUERY, variables: {} }, viewerDataSchema);
    return 'The credential works';
  }

  // The data of a query that must be answered whole, refused as the code host's.
  private read<T extends z.ZodType>(
    owner: OwnerRef,
    query: GitHubQuery,
    schema: T,
  ): Promise<z.infer<T>> {
    return this.graphql.read(owner, query, schema, this.errors);
  }

  // A repository of a read of several that GitHub answered nothing for, or refused.
  private repositoryFailure(repo: string, errors: readonly GitHubGraphQlError[]): VendorError {
    return errors.length > 0
      ? this.failures.ofErrors(this.errors, errors)
      : this.failures.notShown(this.errors, repo);
  }
}
