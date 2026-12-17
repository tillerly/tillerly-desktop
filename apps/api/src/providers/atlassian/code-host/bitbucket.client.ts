import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { TRAILING_SLASHES } from '../../../common/common.constants';
import {
  BITBUCKET_ANY_STATE,
  BITBUCKET_CI_CONFIG_FILES,
  BITBUCKET_CONNECTOR_KEY,
  BITBUCKET_NAME,
  BITBUCKET_DEFAULT_API_URL,
  BITBUCKET_MAX_PAGES,
  BITBUCKET_PULL_REQUEST_PAGE,
  BITBUCKET_SITE_URL,
  BITBUCKET_HOSTS,
  BITBUCKET_REMOTE,
  BITBUCKET_SSH_REMOTE,
  BITBUCKET_UNAUTHORIZED,
} from './bitbucket.constants';
import { BitbucketError } from './bitbucket.errors';
import { BitbucketMapper } from './bitbucket.mapper';
import type { BitbucketPage, BitbucketPullRequestPayload } from './bitbucket.types';
import {
  anyAnswerSchema,
  branchRefSchema,
  commentSchema,
  commitSchema,
  currentUserSchema,
  pageSchema,
  pullRequestSchema,
  repositorySchema,
} from './bitbucket.validators';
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
import type {
  ClientConnection,
  VendorFailures,
} from '../../../connectors/vendors/vendors.interface';
import { VendorFailureSentencesUtils } from '../../../connectors/vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from '../../../connectors/vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from '../../../connectors/vendors/utils/vendor-absence.utils';
import { BitbucketFailureStrategy } from './bitbucket-failure.strategy';
import { VendorConnections } from '../../../connectors/vendors/vendor-connections.port';
import { BitbucketCursorUtils } from './utils/bitbucket-cursor.utils';
import { BitbucketQueryUtils } from './utils/bitbucket-query.utils';
import { BitbucketRefusalUtils } from './utils/bitbucket-refusal.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { VendorHttpUtils } from '../../../connectors/vendors/vendor-http.utils';

// The first CodeHost: read-only access to Bitbucket Cloud with the credential stored for the
// bitbucket connector. The resolvers reach Bitbucket only through the port, via the workflow MCP
// tools.
@Injectable()
export class BitbucketClient extends CodeHost {
  readonly connectorKey = BITBUCKET_CONNECTOR_KEY;
  readonly name = BITBUCKET_NAME;
  readonly ciConfigFiles = BITBUCKET_CI_CONFIG_FILES;

  constructor(
    private readonly connections: VendorConnections,
    private readonly mapper: BitbucketMapper,
    private readonly refusals: BitbucketRefusalUtils,
    private readonly http: VendorHttpUtils,
    private readonly queries: BitbucketQueryUtils,
    private readonly cursors: BitbucketCursorUtils,
    private readonly sentences: VendorFailureSentencesUtils,
    private readonly strategy: BitbucketFailureStrategy,
    private readonly heard: HeardCommentsUtils,
    private readonly absence: VendorAbsenceUtils,
  ) {
    super();
  }

  readonly hosts = BITBUCKET_HOSTS;
  readonly remote = BITBUCKET_REMOTE;

  sshCloneUrlOf(slug: string): string {
    return `${BITBUCKET_SSH_REMOTE}:${slug}.git`;
  }

  pullRequestUrl({ repo, id }: PullRequestRef): string {
    return `${BITBUCKET_SITE_URL}/${repo}/pull-requests/${id}`;
  }

  pullRequestCreateUrl(slug: string, sourceBranch: string): string {
    return `${BITBUCKET_SITE_URL}/${slug}/pull-requests/new?source=${sourceBranch}`;
  }

  // One page of the repositories the member is a member of, the most recently updated first; with a
  // query, those whose name holds it. The cursor is the page's number.
  async listRepositories(
    owner: OwnerRef,
    { query, cursor }: RepositoryQuery,
  ): Promise<RepositoryPage> {
    const page = this.cursors.pageOf(cursor);
    const answer = await this.get(
      owner,
      `repositories?role=member&sort=-updated_on&pagelen=${CODE_HOST_REPOSITORY_PAGE}&page=${page}${this.named(query)}`,
      pageSchema(repositorySchema),
    );
    return {
      repositories: answer.values.map((repository) => this.mapper.toRepository(repository)),
      nextCursor: this.cursors.nextOf(page, answer.next),
    };
  }

  // Each segment of the slug is encoded: the slug comes from the dashboard.
  async getRepository(owner: OwnerRef, slug: string): Promise<CodeHostRepository> {
    return this.mapper.toRepository(
      await this.get(owner, `repositories/${this.pathOf(slug)}`, repositorySchema),
    );
  }

  // One page of the repository's branches, the most recently committed first; with a query, those
  // whose name holds it. The cursor is the page's number.
  async listBranches(owner: OwnerRef, { repo, query, cursor }: BranchQuery): Promise<BranchPage> {
    const page = this.cursors.pageOf(cursor);
    const answer = await this.get(
      owner,
      `repositories/${this.pathOf(repo)}/refs/branches?sort=-target.date&pagelen=${CODE_HOST_BRANCH_PAGE}&page=${page}${this.named(query)}`,
      pageSchema(branchRefSchema),
    );
    return {
      branches: answer.values.map((branch) => this.mapper.toBranch(branch)),
      nextCursor: this.cursors.nextOf(page, answer.next),
    };
  }

  // One branch by its name, each of its segments encoded as a slug's: Bitbucket answers 404 for none.
  async branchExists(owner: OwnerRef, { repo, branch }: BranchRef): Promise<boolean> {
    return this.get(
      owner,
      `repositories/${this.pathOf(repo)}/refs/branches/${this.pathOf(branch)}`,
      branchRefSchema,
    ).then(
      () => true,
      (error: unknown) => this.absence.noneOrThrow(error),
    );
  }

  async listOpenPullRequests(owner: OwnerRef, repo: string): Promise<PullRequest[]> {
    const values = await this.paginate(
      owner,
      `repositories/${repo}/pullrequests?state=OPEN&pagelen=${BITBUCKET_PULL_REQUEST_PAGE}`,
      pullRequestSchema,
    );
    return this.ownOf(values);
  }

  // One repository after the other: Bitbucket reads one at a time. A repository it answers a failure
  // for is that repository's; a failure of the whole read — no credential, an expired one, the
  // API not reachable, the credential refused — is thrown at once.
  async listOpenPullRequestsOf(
    owner: OwnerRef,
    repos: readonly string[],
  ): Promise<RepositoryPullRequests[]> {
    const reads: RepositoryPullRequests[] = [];
    for (const repo of repos) {
      reads.push(
        await this.listOpenPullRequests(owner, repo).then(
          (pullRequests) => ({ repo, pullRequests, failure: null }),
          (failure: unknown) => ({ repo, pullRequests: [], failure: this.ownFailureOf(failure) }),
        ),
      );
    }
    return reads;
  }

  // Newest first, read on while there are more: a branch has few pull requests of its own, and any
  // number of forks may name one of theirs the same.
  async listPullRequestsOfBranch(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest[]> {
    const query = encodeURIComponent(`source.branch.name = ${this.queries.quoted(branch)}`);
    const values = await this.paginate(
      owner,
      `repositories/${repo}/pullrequests?${BITBUCKET_ANY_STATE}&sort=-created_on&pagelen=${BITBUCKET_PULL_REQUEST_PAGE}&q=${query}`,
      pullRequestSchema,
    );
    return this.ownOf(values);
  }

  // The pull requests of the repository's own branches (D212): never a fork's, nor one whose repository
  // Bitbucket does not name, its fork deleted.
  private ownOf(pullRequests: readonly BitbucketPullRequestPayload[]): PullRequest[] {
    return pullRequests
      .filter(
        ({ source, destination }) =>
          Boolean(source?.repository) &&
          source?.repository?.full_name === destination?.repository?.full_name,
      )
      .map((pr) => this.mapper.toPullRequest(pr));
  }

  async openPullRequestInto(
    owner: OwnerRef,
    { repo, branch }: BranchRef,
  ): Promise<PullRequest | null> {
    const query = encodeURIComponent(`destination.branch.name = ${this.queries.quoted(branch)}`);
    const { values } = await this.get(
      owner,
      `repositories/${repo}/pullrequests?state=OPEN&pagelen=1&q=${query}`,
      pageSchema(pullRequestSchema),
    );
    const into = values.at(0);
    return into ? this.mapper.toPullRequest(into) : null;
  }

  async getPullRequest(owner: OwnerRef, { repo, id }: PullRequestRef): Promise<PullRequest> {
    return this.mapper.toPullRequest(
      await this.get(owner, `repositories/${repo}/pullrequests/${id}`, pullRequestSchema),
    );
  }

  // The full hash of a commit of the repository, from an abbreviated one.
  async fullCommitHash(owner: OwnerRef, { repo, hash }: CommitRef): Promise<string> {
    return (
      await this.get(owner, `repositories/${repo}/commit/${encodeURIComponent(hash)}`, commitSchema)
    ).hash;
  }

  // The comments after the cursor's id that are neither deleted nor resolved. Bitbucket filters them
  // (they come oldest first): a long review is not read again at every check. Of them, those heard
  // (D212).
  async listComments(owner: OwnerRef, { repo, id, after }: CommentsQuery): Promise<CommentsRead> {
    const afterId = this.cursors.commentIdOf(after);
    const newer = afterId > 0 ? `&q=${encodeURIComponent(`id > ${afterId}`)}` : '';
    const values = await this.paginate(
      owner,
      `repositories/${repo}/pullrequests/${id}/comments?pagelen=100${newer}`,
      commentSchema,
    );
    const comments = values.filter(
      (comment) => !comment.deleted && !comment.resolution && comment.id > afterId,
    );
    const heard = await this.heard.of({
      comments,
      authorOf: ({ user }) => this.mapper.userIdOf(user),
      isPublic: () => this.isPublic(owner, repo),
      mayWrite: (userId) => this.isOfWorkspace(owner, repo, userId),
    });
    return {
      comments: heard.map((comment) => this.mapper.toComment(comment)),
      newest: this.cursors.newest(comments.map((comment) => this.cursors.ofComment(comment))),
    };
  }

  // Whether anyone sees the repository: one Bitbucket does not say private is taken so.
  private async isPublic(owner: OwnerRef, repo: string): Promise<boolean> {
    const repository = await this.get(owner, `repositories/${this.pathOf(repo)}`, repositorySchema);
    return repository.is_private !== true;
  }

  // Whether a user is a member of the repository's workspace: the nearest to who may write in it that
  // Bitbucket tells a member — it says who may write only to who administers the repository. It answers
  // 404 for who is no member.
  private isOfWorkspace(owner: OwnerRef, repo: string, userId: string): Promise<boolean> {
    return this.get(
      owner,
      `${this.membersPathOf(repo)}/${encodeURIComponent(userId)}`,
      anyAnswerSchema,
    ).then(
      () => true,
      (error: unknown) => this.absence.noneOrThrow(error),
    );
  }

  // The members of the workspace a repository is in, the first segment of its slug.
  private membersPathOf(repo: string): string {
    return `workspaces/${encodeURIComponent(repo.split('/').at(0) ?? repo)}/members`;
  }

  newestCursor(cursors: readonly (string | null)[]): string | null {
    return this.cursors.newest(cursors);
  }

  // The account of the stored token: the member, whose comments are replies, not reviews.
  async currentAccountIds(owner: OwnerRef): Promise<string[]> {
    return this.mapper.idsOf(await this.get(owner, 'user', currentUserSchema));
  }

  // Checks the credential on a repository when one is known, else on the account; of a public one, on
  // its workspace's members too, which say whose comments are heard.
  async checkAccess(owner: OwnerRef, repo: string | null): Promise<string> {
    await this.get(
      owner,
      repo ? `repositories/${repo}/pullrequests?pagelen=1` : 'user',
      anyAnswerSchema,
    );
    await this.checkMembers(owner, repo);
    return repo ? `Can read the pull requests of ${repo}` : 'The credential works';
  }

  private async checkMembers(owner: OwnerRef, repo: string | null): Promise<void> {
    if (repo === null || !(await this.isPublic(owner, repo))) return;
    await this.get(owner, `${this.membersPathOf(repo)}?pagelen=1`, anyAnswerSchema);
  }

  // A query on the name, for a search that has one.
  private named(query: string): string {
    return query ? `&q=${encodeURIComponent(`name ~ ${this.queries.quoted(query)}`)}` : '';
  }

  // A repository's slug as a path of Bitbucket's API, each segment encoded.
  private pathOf(slug: string): string {
    return slug.split('/').map(encodeURIComponent).join('/');
  }

  private async get<T extends z.ZodType>(
    owner: OwnerRef,
    pathOrUrl: string,
    schema: T,
  ): Promise<z.infer<T>> {
    const { baseUrl, headers } = await this.connection(owner);
    const url = pathOrUrl.startsWith('https://') ? pathOrUrl : `${baseUrl}/${pathOrUrl}`;
    return this.http.json({ url, headers, schema, failures: this.failuresOf(url) });
  }

  // What Bitbucket's failures say, in its words: a 403 says which scope the token lacks.
  private failuresOf(url: string): VendorFailures {
    const answered: Readonly<Record<number, (text: string) => string>> = {
      401: () => 'Bitbucket refused the credential (401): the email or the token is wrong',
      403: (text) => `Bitbucket refused the request (403): ${this.refusals.describe(text)}`,
    };
    return {
      unreachable: this.sentences.unreachableOf(this.strategy, null),
      answered: ({ status, text }) =>
        new BitbucketError(
          answered[status]?.(text) ?? `Bitbucket answered ${status} for ${url}`,
          status,
        ),
    };
  }

  private async paginate<T extends z.ZodType>(
    owner: OwnerRef,
    path: string,
    item: T,
  ): Promise<z.infer<T>[]> {
    let values: z.infer<T>[] = [];
    let next: string | undefined = path;
    for (let page = 0; next && page < BITBUCKET_MAX_PAGES; page += 1) {
      const result: BitbucketPage<z.infer<T>> = await this.get(owner, next, pageSchema(item));
      values = values.concat(result.values);
      next = result.next;
    }
    return values;
  }

  // The connector of the member whose credential reads (D31).
  private async connection(owner: OwnerRef): Promise<ClientConnection> {
    const { url, headers } = await this.connections.forUse(
      owner,
      BITBUCKET_CONNECTOR_KEY,
      this.sentences.connectionOf(this.strategy, null),
    );
    return { baseUrl: (url ?? BITBUCKET_DEFAULT_API_URL).replace(TRAILING_SLASHES, ''), headers };
  }

  // A failure of one repository's read — a 403 or a 404 on it, an answer that does not parse —, kept as
  // its own. A failure of the whole read is thrown, as the loops end their tick on it: Bitbucket not
  // reached, no usable credential (no status), the credential refused (401).
  private ownFailureOf(failure: unknown): Error {
    if (
      failure instanceof BitbucketError &&
      (failure.status === undefined || failure.status === BITBUCKET_UNAUTHORIZED)
    ) {
      throw failure;
    }
    return failure instanceof Error ? failure : new BitbucketError(String(failure));
  }
}
