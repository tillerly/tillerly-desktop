import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import {
  ACCESS_QUERY,
  BRANCH_QUERY,
  BRANCHES_QUERY,
  BRANCH_PULL_REQUESTS_QUERY,
  COMMENTS_QUERY,
  COMMIT_QUERY,
  OPEN_PULL_REQUESTS_QUERY,
  PULL_REQUESTS_INTO_QUERY,
  PULL_REQUEST_QUERY,
  REPOSITORIES_QUERY,
  REPOSITORY_QUERY,
  VIEWER_QUERY,
} from './github-queries.constants';
import {
  GITHUB_BRANCH_PAGE,
  GITHUB_BRANCH_PAGES,
  GITHUB_COMMENT_PAGE,
  GITHUB_HOSTS,
  GITHUB_OPEN_PAGE,
  GITHUB_OPEN_PAGES,
  GITHUB_REPOSITORIES_PER_QUERY,
  GITHUB_SEARCH_PAGE,
  GITHUB_SEARCH_PAGES,
  GITHUB_SSH_REMOTE,
  GIT_BRANCH_REF_PREFIX,
} from './github.constants';
import { GitHubError } from './github.errors';
import { GitHubMapper } from './github.mapper';
import type { GitHubComment, GitHubPullRequestPages } from './github.interface';
import type {
  GitHubPullRequestPage,
  GitHubPullRequestPayload,
  GitHubRepositoryPayload,
} from './github.types';
import {
  branchDataSchema,
  accessDataSchema,
  branchesDataSchema,
  commentsDataSchema,
  commitDataSchema,
  openPullRequestsDataSchema,
  pullRequestDataSchema,
  pullRequestPageDataSchema,
  pullRequestsDataSchema,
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
  CommentsRead,
  CommitRef,
  PullRequest,
  PullRequestRef,
  RepositoryPage,
  RepositoryPullRequests,
  RepositoryQuery,
} from '../../../connectors/code-hosts/code-hosts.interface';
import type { VendorError } from '../../../connectors/connectors.errors';
import { HeardCommentsUtils } from '../../../connectors/vendors/utils/heard-comments.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { raise } from '../../../common/assert';
import {
  GITHUB_BOT_TYPE,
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
import { GitHubAudienceUtils } from '../utils/github-audience.utils';
import { GitHubCursorUtils } from './utils/github-cursor.utils';
import { GitHubQueryUtils } from './utils/github-query.utils';

// The second CodeHost (D129): read-only access to github.com with the member's fine-grained
// token, through GitHub's GraphQL API — the lists of repositories and branches by their dates,
// the three kinds of a pull request's comments with their threads' resolution in one query, the
// open pull requests of every repository of a member in one query —, and its REST API for what a user
// may do in a repository (GitHubAudienceUtils).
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
    private readonly heard: HeardCommentsUtils,
    private readonly audience: GitHubAudienceUtils,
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
    let reads: RepositoryPullRequests[] = [];
    for (const [index, repo] of repos.entries()) {
      const alias = this.queries.aliasOf(index);
      const own = errors.filter((error) => error.path?.[0] === alias);
      const read = data[alias];
      reads = reads.concat({
        repo,
        pullRequests: read ? await this.openOf(owner, repo, read.pullRequests) : [],
        failure: own.length > 0 || !read ? this.repositoryFailure(repo, own) : null,
      });
    }
    return reads;
  }

  // A repository's open pull requests from the first page of them, read on while there are more: forks'
  // fill a page as the repository's own do. A page more that fails is the whole read's failure.
  private async openOf(
    owner: OwnerRef,
    repo: string,
    first: GitHubPullRequestPage,
  ): Promise<PullRequest[]> {
    const own = this.ownOf(first.nodes);
    const after = this.nextOf(first);
    if (after === null) {
      return own;
    }
    return own.concat(
      await this.ownOfPages(owner, {
        repo,
        query: OPEN_PULL_REQUESTS_QUERY,
        variables: { first: GITHUB_OPEN_PAGE },
        after,
        most: GITHUB_OPEN_PAGES - 1,
      }),
    );
  }

  // Newest first, read on while there are more: a branch has few pull requests of its own, and any
  // number of forks may name one of theirs the same.
  async listPullRequestsOfBranch(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest[]> {
    return this.ownOfPages(owner, {
      repo,
      query: BRANCH_PULL_REQUESTS_QUERY,
      variables: { branch, first: GITHUB_BRANCH_PAGE },
      after: null,
      most: GITHUB_BRANCH_PAGES,
    });
  }

  // The repository's own pull requests among the pages of a list, until GitHub names no next one or
  // `most` were read.
  private async ownOfPages(
    owner: OwnerRef,
    { repo, query, variables, after, most }: GitHubPullRequestPages,
  ): Promise<PullRequest[]> {
    const asked = Object.entries(variables).concat(Object.entries(this.queries.partsOf(repo)));
    let own: PullRequest[] = [];
    let cursor = after;
    for (let page = 0; page < most; page += 1) {
      const { repository } = await this.read(
        owner,
        { query, variables: Object.fromEntries(asked.concat([['after', cursor]])) },
        pullRequestPageDataSchema,
      );
      const read = (repository ?? raise(this.failures.notShown(this.errors, repo))).pullRequests;
      own = own.concat(this.ownOf(read.nodes));
      cursor = this.nextOf(read);
      if (cursor === null) {
        break;
      }
    }
    return own;
  }

  // The cursor of the page after one; null when it is the last.
  private nextOf({ pageInfo }: GitHubPullRequestPage): string | null {
    return pageInfo.hasNextPage ? (pageInfo.endCursor ?? null) : null;
  }

  async openPullRequestInto(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest | null> {
    const parts = this.queries.partsOf(repo);
    const { repository } = await this.read(
      owner,
      {
        query: PULL_REQUESTS_INTO_QUERY,
        variables: { owner: parts.owner, name: parts.name, branch },
      },
      pullRequestsDataSchema,
    );
    const { pullRequests } = repository ?? raise(this.failures.notShown(this.errors, repo));
    const into = pullRequests.nodes.at(0);
    return into ? this.mapper.toPullRequest(into) : null;
  }

  // The pull requests of the repository's own branches (D212): never a fork's, nor one GitHub does not
  // say of.
  private ownOf(pullRequests: readonly GitHubPullRequestPayload[]): PullRequest[] {
    return pullRequests
      .filter((pr) => pr.isCrossRepository === false)
      .map((pr) => this.mapper.toPullRequest(pr));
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
  // read, and those after the cursor kept; of them, those heard (D212).
  async listComments(owner: OwnerRef, { repo, id, after }: CommentsQuery): Promise<CommentsRead> {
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
    const comments = this.mapper
      .commentsOf(
        pullRequest.comments.nodes,
        pullRequest.reviews.nodes,
        pullRequest.reviewThreads.nodes,
      )
      .filter((comment) => this.cursors.isAfter(comment, from))
      .sort((a, b) => this.cursors.compare(a, b));
    const heard = await this.heard.of({
      comments,
      authorOf: (comment) => this.mapper.authorKeyOf(comment.author),
      // Not said, it is taken for public.
      isPublic: () => Promise.resolve(repository?.isPrivate !== true),
      mayWrite: (_author, comment) => this.mayWrite(owner, repo, comment),
    });
    return {
      comments: heard.map((comment) => this.mapper.toComment(comment)),
      newest: this.cursors.newest(comments.map((comment) => this.cursors.ofComment(comment))),
    };
  }

  // Whether who wrote a comment may write in the repository: an application, which comments only
  // where who administers it installed it, or a user GitHub answers so for.
  private async mayWrite(
    owner: OwnerRef,
    repo: string,
    { author }: GitHubComment,
  ): Promise<boolean> {
    if (author.__typename === GITHUB_BOT_TYPE) {
      return true;
    }
    return this.audience.mayWrite(owner, this.queries.partsOf(repo), author.login, this.errors);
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

  // Checks the token on a repository when one is known, else on the account; on one anyone sees, that
  // it may ask what a user may do there too, which says whose comments are heard: of its own account.
  async checkAccess(owner: OwnerRef, repo: string | null): Promise<string> {
    if (repo === null) {
      await this.read(owner, { query: VIEWER_QUERY, variables: {} }, viewerDataSchema);
      return 'The credential works';
    }
    const parts = this.queries.partsOf(repo);
    const { repository, viewer } = await this.read(
      owner,
      { query: ACCESS_QUERY, variables: { owner: parts.owner, name: parts.name } },
      accessDataSchema,
    );
    const { isPrivate } = repository ?? raise(this.failures.notShown(this.errors, repo));
    if (isPrivate !== true) {
      await this.audience.permissionOf(owner, parts, viewer.login, this.errors);
    }
    return `Can read the pull requests of ${repo}`;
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
