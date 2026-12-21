import type { ConnectorView } from '../connectors.types';
import type { CodeHostChoiceState, PullRequestState } from './code-hosts.types';

// A pull request, as every code host tells it.
export interface PullRequest {
  id: number;
  title: string;
  // In the domain's words, which each adapter translates its own into.
  state: PullRequestState;
  sourceBranch: string | null;
  destinationBranch: string | null;
  author: string | null;
  authorIds: string[];
  createdOn: string | null;
  updatedOn: string | null;
  mergeCommit: string | null;
  // The commit at the head of the source branch, as the code host gives it (Bitbucket abbreviates it).
  headCommit: string | null;
}

export interface PullRequestComment {
  id: number;
  // Where the comments after it start, as its code host's adapter writes it: opaque to
  // the domain, which keeps it and gives it back, never reads it.
  cursor: string;
  author: string | null;
  // The ids the code host knows the author by, to tell the member's own replies apart.
  authorIds: string[];
  createdOn: string | null;
  content: string;
  inline: { path: string | null; from: number | null; to: number | null } | null;
  parentId: number | null;
}

// The comments read on a pull request: those Tillerly hears (D212), and the cursor of the newest one
// read, one it does not hear included, so that none is read again; null when there was none.
export interface CommentsRead {
  comments: PullRequestComment[];
  newest: string | null;
}

// The open pull requests of one repository, read with others of the same member at once: a
// repository the code host could not read has its own failure, and the others are still read.
export interface RepositoryPullRequests {
  repo: string;
  pullRequests: PullRequest[];
  failure: Error | null;
}

// A pull request of a repository, the repository named by its slug on the code host.
export interface PullRequestRef {
  repo: string;
  id: number;
}

// A repository of the code host that a member's credential reads, as a project is imported from it.
export interface CodeHostRepository {
  // owner/repository, what the code host puts in its paths.
  slug: string;
  // The last segment of its slug: the folder a clone of it is in, the name its project takes (the
  // name of its worktrees folder, its service in the logs).
  name: string;
  // Its HTTPS clone URL, with no user in it.
  remoteUrl: string;
  mainBranch: string | null;
  updatedOn: string | null;
}

// A search of the repositories a member's credential reads: by name, a page at a time; the cursor is
// a page's nextCursor, null for the first.
export interface RepositoryQuery {
  query: string;
  cursor: string | null;
}

// One page of repositories; nextCursor, opaque, reads the next one, null when there is none.
export interface RepositoryPage {
  repositories: CodeHostRepository[];
  nextCursor: string | null;
}

// A branch of a repository as the code host lists it: its name, and when its last commit was made.
export interface CodeHostBranch {
  name: string;
  committedOn: string | null;
}

// A search of the branches of a repository, named by its slug on the code host: by name, the most
// recently committed first, a page at a time; the cursor is a page's nextCursor, null for the first.
export interface BranchQuery {
  repo: string;
  query: string;
  cursor: string | null;
}

// The branches a search found, one page of CODE_HOST_BRANCH_PAGE; nextCursor, opaque, reads the
// next one, null when there is none.
export interface BranchPage {
  branches: CodeHostBranch[];
  nextCursor: string | null;
}

// A branch of a repository, the repository named by its slug on the code host.
export interface BranchRef {
  repo: string;
  branch: string;
}

export interface CodeHostLocation {
  codeHost: string | null;
  codeHostRepo: string | null;
}

// The items of one repository on its code host, as the loops read them (RepositoryGroupsUtils).
export interface RepositoryGroup<T> {
  codeHost: string;
  repo: string;
  items: T[];
}

// The repositories of one code host, each with its items: what a loop reads at once for a member.
export interface CodeHostGroup<T> {
  codeHost: string;
  repositories: RepositoryGroup<T>[];
}

// A repository read on its code host: the code host by its connector's key, the slug there.
export interface RepositoryOnHost {
  codeHost: string;
  repo: string;
}

// What a view knows of a ticket's pull request: its code host, its repository and its id, each
// possibly unknown.
export interface PullRequestLinkFacts {
  codeHost: string | null;
  repo: string | null;
  id: number | null;
}

export interface CommitRef {
  repo: string;
  hash: string;
}

// The comments after a cursor of the code host's, null for all of them.
export interface CommentsQuery extends PullRequestRef {
  after: string | null;
}

// A connector the member has a credential on, by its key, and how its last test went: the code hosts
// an import offers are those of them that are code hosts (CodeHostsService.importChoices).
export interface CredentialedConnector {
  key: string;
  state: CodeHostChoiceState;
}

// A row of how a connector's last test went (ProjectRulesUtils' CHOICE_STATES): the first that holds.
export interface ChoiceStateRow {
  holds: (connector: ConnectorView) => boolean;
  state: CodeHostChoiceState;
}
