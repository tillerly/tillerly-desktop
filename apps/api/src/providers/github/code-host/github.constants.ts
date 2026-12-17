import type { PullRequestState } from '../../../connectors/code-hosts/code-hosts.types';
import type { GitHubPullRequestState } from './github.types';

// Where a repository is cloned from over SSH: git@github.com:<owner>/<repository>.git.
export const GITHUB_SSH_REMOTE = 'git@github.com';

// The hosts that read or write code or the account with a credential: a confined session never
// reaches them (D87). The anonymous download hosts — codeload.github.com, *.githubusercontent.com,
// ghcr.io — stay open, so that public installs work. gist.github.com serves git with the same login
// (credential helpers answer it as github.com): a gist is code too. Named one by one, never
// *.github.com, which would close codeload.github.com.
export const GITHUB_HOSTS: readonly string[] = [
  'github.com',
  'gist.github.com',
  'api.github.com',
  'ssh.github.com',
  'uploads.github.com',
  'npm.pkg.github.com',
];

// GitHub's states of a pull request in the domain's words: a draft is open.
export const GITHUB_PULL_REQUEST_STATES: Record<GitHubPullRequestState, PullRequestState> = {
  OPEN: 'open',
  MERGED: 'merged',
  CLOSED: 'closed',
};

// What separates a comment's creation time from its id in its cursor (GitHubCursorUtils).
export const GITHUB_CURSOR_SEPARATOR = '|';
// A comment's cursor as GitHubCursorUtils writes it: GitHub's ISO time, then the id.
export const GITHUB_COMMENT_CURSOR = /^(\d{4}-\d{2}-\d{2}T[^|]+)\|(\d+)$/;

// The pull requests of a repository read at once, its open ones, which the loops read every tick, and
// the pages of them read at most: forks' fill a page as any other, and are left out (D212).
export const GITHUB_OPEN_PAGE = 100;
export const GITHUB_OPEN_PAGES = 5;
// The repositories of one query of open pull requests: a member's are read in queries of this many,
// within GitHub's limit of nodes per query.
export const GITHUB_REPOSITORIES_PER_QUERY = 20;
// The pull requests of a branch read at once, newest first, and the pages read at most: a fork's may
// take the same branch's name, so they are read on, and left out (D212).
export const GITHUB_BRANCH_PAGE = 50;
export const GITHUB_BRANCH_PAGES = 10;
// The comments of each kind read at once on a pull request, the newest: a review longer than this
// is read from its newest comments.
export const GITHUB_COMMENT_PAGE = 100;
// The repositories read at once when the import searches by name, which GitHub's list of a token's
// repositories cannot filter: the pages read for one search at most.
export const GITHUB_SEARCH_PAGE = 100;
export const GITHUB_SEARCH_PAGES = 10;

// The full name of a branch's ref, by which GitHub reads one branch (D136).
export const GIT_BRANCH_REF_PREFIX = 'refs/heads/';
