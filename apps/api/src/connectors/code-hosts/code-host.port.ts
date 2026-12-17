import type { RemoteShape } from '../../common/common.interface';
import { REFUSED_STATUSES } from '../connectors.constants';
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
} from './code-hosts.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// What the service needs from a code host: the repositories a member reads, one repository, its
// branches, the open pull requests of a repository, the pull requests of a branch, a pull request,
// its comments and the order of their cursors, the full hash of a commit, the accounts of the
// credential, the access check, the host and the path's shape of its git remotes, the SSH URL of a repository, the page
// of a pull request and the one that opens a new one, the hosts a confined session never reaches,
// and the files its own CI is configured in, if it has one. Each is a subclass in a provider's folder, provided under CODE_HOSTS by its plug-in, and
// speaks the domain's words: a pull request's state, opaque cursors for the comments and the
// pages. A project names its own, by its connector's key (projects.code_host).
// Outside its adapter, nothing names the code host. Each one throws a CodeHostError of its own. Every
// read is with the credential of a member, its first argument: the ticket's owner, the run's, or who
// is looking (D31).
export abstract class CodeHost {
  // The connector that holds the code host's credential and address.
  abstract readonly connectorKey: string;

  // The statuses of its answers that refuse the credential: a connection test marks it refused.
  readonly refusedStatuses: readonly number[] = REFUSED_STATUSES;

  // The hosts of its git and its API, as a sandbox names them (`*.` for every subdomain): a confined
  // session never reaches them, so that a push or a call from its commands cannot find the member's
  // git login there (D87). The Runner fetches and pushes for it (D86).
  abstract readonly hosts: readonly string[];

  // Its remotes (D164): the host a git remote of it names — its SSH endpoints read as it
  // — and the shape of a repository's path there. RepositoryUrlUtils reads every remote; the code
  // host only declares what is its own.
  abstract readonly remote: RemoteShape;

  // The SSH URL a repository is cloned from with the git login of a member's machine (D83).
  abstract sshCloneUrlOf(slug: string): string;

  // The page of a pull request on the code host's site, where the member reads it.
  abstract pullRequestUrl(ref: PullRequestRef): string;

  // Its name, as a resolver's prompt says where its repository is hosted ({{codeHostName}}).
  abstract readonly name: string;

  // The files its own CI is configured in, in a repository: where a resolver looks for the checks of
  // the code ({{ciConfigFiles}}). None for a code host with no CI of its own.
  readonly ciConfigFiles: readonly string[] = [];

  // The page that opens a pull request from a branch of a repository, which a resolver's human
  // action names ({{pullRequestCreateUrl}}). The branch is written as given: the prompt gives the
  // [BRANCH] the agent fills.
  abstract pullRequestCreateUrl(slug: string, sourceBranch: string): string;

  // The repositories the owner's credential reads as a member, whose name holds the query, the most
  // recently updated first, one page of CODE_HOST_REPOSITORY_PAGE from the query's cursor.
  abstract listRepositories(owner: OwnerRef, query: RepositoryQuery): Promise<RepositoryPage>;

  // One repository by its slug, read with the owner's credential: what an import saves.
  abstract getRepository(owner: OwnerRef, slug: string): Promise<CodeHostRepository>;

  // The branches of a repository whose name holds the query, the most recently committed first, one
  // page of CODE_HOST_BRANCH_PAGE from the query's cursor: what a project's base branch is chosen from
  // (D120).
  abstract listBranches(owner: OwnerRef, query: BranchQuery): Promise<BranchPage>;

  // Whether the repository has this branch, read by its name alone: what Start checks an existing
  // branch by (D136).
  abstract branchExists(owner: OwnerRef, ref: BranchRef): Promise<boolean>;

  // The lists of pull requests — the open ones of a repository or of several, those of a branch — hold
  // only those whose branch is the repository's own (D212): a branch's name is how a ticket finds its
  // pull request, and anyone may give it to a branch of a fork. One whose repository the code host does
  // not say is left out.
  abstract listOpenPullRequests(owner: OwnerRef, repositorySlug: string): Promise<PullRequest[]>;

  // The open pull requests of several repositories of one member, in their order: what the loops read
  // once per member and code host at each tick. A code host that reads them at once does so; a
  // repository it cannot read has its failure, and a failure of the whole read — no credential, a
  // refused one, a rate limit — is thrown.
  abstract listOpenPullRequestsOf(
    owner: OwnerRef,
    repositorySlugs: readonly string[],
  ): Promise<RepositoryPullRequests[]>;

  // The pull requests of a branch in any state, newest first: the ones merged or declined between
  // two reads of the open ones.
  abstract listPullRequestsOfBranch(owner: OwnerRef, ref: BranchRef): Promise<PullRequest[]>;

  // An open pull request that goes to a branch of the repository, a fork's as any other; null for none:
  // what Start refuses an existing branch by (D136).
  abstract openPullRequestInto(owner: OwnerRef, ref: BranchRef): Promise<PullRequest | null>;

  abstract getPullRequest(owner: OwnerRef, ref: PullRequestRef): Promise<PullRequest>;

  // The full hash of a commit of the repository, from an abbreviated one.
  abstract fullCommitHash(owner: OwnerRef, ref: CommitRef): Promise<string>;

  // The comments after the query's cursor that are neither deleted nor resolved, oldest first, of
  // those Tillerly hears (D212): everyone's in a private repository, where only who was invited
  // comments; in a public one only who may write in it, as far as the code host tells a member. An
  // author it cannot be asked about is a failure, never a comment heard or passed over.
  abstract listComments(owner: OwnerRef, query: CommentsQuery): Promise<CommentsRead>;

  // The newest of comments' cursors, as the adapter orders them; a cursor it cannot read — a value of
  // a resolver's that is no cursor, null — counts as none, and null when none is left.
  abstract newestCursor(cursors: readonly (string | null)[]): string | null;

  // The ids of the credential's account: the member, whose comments are replies, not reviews.
  abstract currentAccountIds(owner: OwnerRef): Promise<string[]>;

  // Checks the credential on a repository when one is known, else on the account; answers what it
  // could read.
  abstract checkAccess(owner: OwnerRef, repositorySlug: string | null): Promise<string>;
}
