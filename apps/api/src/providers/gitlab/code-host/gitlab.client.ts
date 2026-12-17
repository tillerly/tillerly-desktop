import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import {
  GITLAB_HOSTS,
  GITLAB_MAX_PAGES,
  GITLAB_PAGE,
  GITLAB_NEVER_COMMITTED,
  GITLAB_SSH_REMOTE,
} from './gitlab.constants';
import { GitLabError } from './gitlab.errors';
import type { GitLabPagedRead } from './gitlab.interface';
import { GitLabMapper } from './gitlab.mapper';
import type { GitLabMergeRequestPayload } from './gitlab.types';
import {
  branchSchema,
  branchesSchema,
  commitSchema,
  currentUserSchema,
  discussionsSchema,
  mergeRequestSchema,
  mergeRequestsSchema,
  projectSchema,
  projectsSchema,
} from './gitlab.validators';
import { GitLabCursorUtils } from './utils/gitlab-cursor.utils';
import { GitLabReviewUtils } from './utils/gitlab-review.utils';
import { CodeHost } from '../../../connectors/code-hosts/code-host.port';
import {
  CODE_HOST_BRANCH_PAGE,
  CODE_HOST_REPOSITORY_PAGE,
} from '../../../connectors/code-hosts/code-hosts.constants';
import type {
  BranchPage,
  BranchQuery,
  BranchRef,
  CodeHostBranch,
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
import { HeardCommentsUtils } from '../../../connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../../connectors/vendors/utils/vendor-absence.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import {
  GITLAB_CI_CONFIG_FILES,
  GITLAB_CONNECTOR_KEY,
  GITLAB_FIRST_PAGE,
  GITLAB_NAME,
  GITLAB_REMOTE,
  GITLAB_REFUSED_STATUSES,
  GITLAB_SITE_URL,
} from '../gitlab.constants';
import type { GitLabErrorKind, GitLabPage } from '../gitlab.interface';
import { GitLabApiUtils } from '../utils/gitlab-api.utils';
import { GitLabAudienceUtils } from '../utils/gitlab-audience.utils';
import { GitLabReadsUtils } from '../utils/gitlab-reads.utils';

// The third CodeHost (D162): read-only access to gitlab.com with the member's fine-grained
// token, through GitLab's REST API. A project is named by its path with its groups, of
// any depth, and a pull request is its merge request.
@Injectable()
export class GitLabClient extends CodeHost {
  readonly connectorKey = GITLAB_CONNECTOR_KEY;
  readonly name = GITLAB_NAME;
  readonly ciConfigFiles = GITLAB_CI_CONFIG_FILES;
  readonly hosts = GITLAB_HOSTS;
  readonly remote = GITLAB_REMOTE;
  readonly refusedStatuses = GITLAB_REFUSED_STATUSES;
  // Its failures are the code host's.
  private readonly errors: GitLabErrorKind = {
    of: (message, status) => new GitLabError(message, status),
  };

  constructor(
    private readonly api: GitLabApiUtils,
    private readonly mapper: GitLabMapper,
    private readonly cursors: GitLabCursorUtils,
    private readonly reviews: GitLabReviewUtils,
    private readonly reads: GitLabReadsUtils,
    private readonly heard: HeardCommentsUtils,
    private readonly absence: VendorAbsenceUtils,
    private readonly audience: GitLabAudienceUtils,
  ) {
    super();
  }

  sshCloneUrlOf(slug: string): string {
    return `${GITLAB_SSH_REMOTE}:${slug}.git`;
  }

  pullRequestUrl({ repo, id }: PullRequestRef): string {
    return `${GITLAB_SITE_URL}/${repo}/-/merge_requests/${id}`;
  }

  // GitLab's page of a new merge request from a branch, against the project's default branch.
  pullRequestCreateUrl(slug: string, sourceBranch: string): string {
    return `${GITLAB_SITE_URL}/${slug}/-/merge_requests/new?merge_request%5Bsource_branch%5D=${sourceBranch}`;
  }

  // One page of the projects the member is a member of, the most recently active first; with a query,
  // those GitLab's search finds by it. The cursor is the page's number.
  async listRepositories(
    owner: OwnerRef,
    { query, cursor }: RepositoryQuery,
  ): Promise<RepositoryPage> {
    const page = await this.api.page(
      owner,
      `projects?membership=true&simple=true&order_by=last_activity_at&sort=desc&per_page=${CODE_HOST_REPOSITORY_PAGE}&page=${this.cursors.pageOf(cursor)}${this.searching(query)}`,
      projectsSchema,
      this.errors,
    );
    return {
      repositories: page.items.map((project) => this.mapper.toRepository(project)),
      nextCursor: this.cursors.cursorOf(page.next),
    };
  }

  async getRepository(owner: OwnerRef, slug: string): Promise<CodeHostRepository> {
    return this.mapper.toRepository(await this.get(owner, this.projectPath(slug), projectSchema));
  }

  // One page of the project's branches, the most recently committed first; with a query, those whose
  // name holds it. GitLab lists branches by name only: the first GITLAB_PAGE of them are read, put in
  // the order of their commits here, and the cursor is where a page starts among them.
  async listBranches(owner: OwnerRef, { repo, query, cursor }: BranchQuery): Promise<BranchPage> {
    const branches = await this.get(
      owner,
      `${this.projectPath(repo)}/repository/branches?per_page=${GITLAB_PAGE}${this.searching(query)}`,
      branchesSchema,
    );
    const start = this.cursors.offsetOf(cursor);
    const end = start + CODE_HOST_BRANCH_PAGE;
    return {
      branches: branches
        .map((branch) => this.mapper.toBranch(branch))
        .sort((one, other) => this.committedOf(other).localeCompare(this.committedOf(one)))
        .slice(start, end),
      nextCursor: this.cursors.nextOffsetOf(end, branches.length),
    };
  }

  // One branch by its name, encoded as one segment: GitLab answers 404 for none.
  async branchExists(owner: OwnerRef, { repo, branch }: BranchRef): Promise<boolean> {
    return this.get(
      owner,
      `${this.projectPath(repo)}/repository/branches/${encodeURIComponent(branch)}`,
      branchSchema,
    ).then(
      () => true,
      (error: unknown) => this.absence.noneOrThrow(error),
    );
  }

  async listOpenPullRequests(owner: OwnerRef, repo: string): Promise<PullRequest[]> {
    const mergeRequests = await this.paged(
      owner,
      `${this.projectPath(repo)}/merge_requests?state=opened`,
      mergeRequestsSchema,
    );
    return this.ownOf(mergeRequests);
  }

  // One project after the other. A project GitLab answers a failure for is that project's;
  // a failure of the whole read — no token, an expired one, the API not reachable, the token
  // refused, the rate limit reached — is thrown at once.
  async listOpenPullRequestsOf(
    owner: OwnerRef,
    repos: readonly string[],
  ): Promise<RepositoryPullRequests[]> {
    let reads: RepositoryPullRequests[] = [];
    for (const repo of repos) {
      reads = reads.concat(
        await this.listOpenPullRequests(owner, repo).then(
          (pullRequests) => ({ repo, pullRequests, failure: null }),
          (failure: unknown) => ({
            repo,
            pullRequests: [],
            failure: this.reads.ownOrThrow(failure, this.errors),
          }),
        ),
      );
    }
    return reads;
  }

  // Newest first, read on while there are more: a branch has few merge requests of its own, and any
  // number of forks may name one of theirs the same.
  async listPullRequestsOfBranch(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest[]> {
    const mergeRequests = await this.paged(
      owner,
      `${this.projectPath(repo)}/merge_requests?state=all&order_by=created_at&sort=desc&source_branch=${encodeURIComponent(branch)}`,
      mergeRequestsSchema,
    );
    return this.ownOf(mergeRequests);
  }

  // The merge requests of the project's own branches (D212): never a fork's, nor one whose project
  // GitLab does not name, its fork deleted.
  private ownOf(mergeRequests: readonly GitLabMergeRequestPayload[]): PullRequest[] {
    return mergeRequests
      .filter(
        (mr) => mr.source_project_id !== null && mr.source_project_id === mr.target_project_id,
      )
      .map((mr) => this.mapper.toPullRequest(mr));
  }

  async openPullRequestInto(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest | null> {
    const going = await this.get(
      owner,
      `${this.projectPath(repo)}/merge_requests?state=opened&target_branch=${encodeURIComponent(branch)}&per_page=1`,
      mergeRequestsSchema,
    );
    const into = going.at(0);
    return into ? this.mapper.toPullRequest(into) : null;
  }

  async getPullRequest(owner: OwnerRef, { repo, id }: PullRequestRef): Promise<PullRequest> {
    return this.mapper.toPullRequest(
      await this.get(owner, `${this.projectPath(repo)}/merge_requests/${id}`, mergeRequestSchema),
    );
  }

  // The full hash of a commit of the project, from an abbreviated one.
  async fullCommitHash(owner: OwnerRef, { repo, hash }: CommitRef): Promise<string> {
    const commit = await this.get(
      owner,
      `${this.projectPath(repo)}/repository/commits/${encodeURIComponent(hash)}`,
      commitSchema,
    );
    return commit.id;
  }

  // The notes after the cursor's id that GitLab did not write itself and whose thread is not resolved,
  // oldest first. GitLab cannot filter a merge request's discussions: they are read whole, up to
  // GITLAB_MAX_PAGES pages, and those after the cursor kept; of them, those heard (D212).
  async listComments(owner: OwnerRef, { repo, id, after }: CommentsQuery): Promise<CommentsRead> {
    const afterId = this.cursors.noteIdOf(after);
    const discussions = await this.paged(
      owner,
      `${this.projectPath(repo)}/merge_requests/${id}/discussions?`,
      discussionsSchema,
    );
    const comments = this.reviews
      .reviewedNotesOf(discussions)
      .filter(({ note }) => note.id > afterId)
      .sort((a, b) => a.note.id - b.note.id);
    const heard = await this.heard.of({
      comments,
      authorOf: ({ note }) => this.mapper.userIdOf(note.author),
      isPublic: () => this.audience.isPublic(owner, repo, this.errors),
      mayWrite: (userId) => this.audience.mayWrite(owner, repo, userId, this.errors),
    });
    return {
      comments: heard.map((threadNote) => this.mapper.toComment(threadNote)),
      newest: this.cursors.newest(comments.map(({ note }) => this.cursors.ofNote(note))),
    };
  }

  newestCursor(cursors: readonly (string | null)[]): string | null {
    return this.cursors.newest(cursors);
  }

  // The token's account: the member, whose notes are replies, not reviews.
  async currentAccountIds(owner: OwnerRef): Promise<string[]> {
    return this.mapper.toAccountIds(await this.get(owner, 'user', currentUserSchema));
  }

  // Checks the token on a project's merge requests when one is known, else on the account; of a project
  // anyone sees, on its members too, which say whose notes are heard.
  async checkAccess(owner: OwnerRef, repo: string | null): Promise<string> {
    if (repo) {
      await this.get(
        owner,
        `${this.projectPath(repo)}/merge_requests?per_page=1`,
        mergeRequestsSchema,
      );
      await this.audience.assertMembersRead(owner, repo, this.errors);
      return `Can read the merge requests of ${repo}`;
    }
    await this.get(owner, 'user', currentUserSchema);
    return 'The credential works';
  }

  // GitLab's search of a list, for a query that has one.
  private searching(query: string): string {
    return query ? `&search=${encodeURIComponent(query)}` : '';
  }

  // A project's path in GitLab's API: its slug is its id there, encoded as one segment.
  private projectPath(slug: string): string {
    return `projects/${this.api.projectIdOf(slug)}`;
  }

  private get<T extends z.ZodType>(owner: OwnerRef, path: string, schema: T): Promise<z.infer<T>> {
    return this.api.get(owner, path, schema, this.errors);
  }

  // A list read whole, each page naming the one after it until GitLab names none, GITLAB_MAX_PAGES at
  // most. The path ends where its page is added: with its last parameter, or with `?`.
  private async paged<T>(owner: OwnerRef, path: string, schema: z.ZodType<T[]>): Promise<T[]> {
    let items: T[] = [];
    let next: number | null = GITLAB_FIRST_PAGE;
    for (let read = 0; next !== null && read < GITLAB_MAX_PAGES; read += 1) {
      const page: GitLabPage<T[]> = await this.api.page(
        owner,
        this.pageOf({ path, page: next }),
        schema,
        this.errors,
      );
      items = items.concat(page.items);
      next = page.next;
    }
    return items;
  }

  private pageOf({ path, page }: GitLabPagedRead): string {
    const joint = path.endsWith('?') ? '' : '&';
    return `${path}${joint}per_page=${GITLAB_PAGE}&page=${page}`;
  }

  // When a branch's tip was committed, as GitLab writes it; a branch with no date sorts last.
  private committedOf({ committedOn }: CodeHostBranch): string {
    return committedOn ?? GITLAB_NEVER_COMMITTED;
  }
}
