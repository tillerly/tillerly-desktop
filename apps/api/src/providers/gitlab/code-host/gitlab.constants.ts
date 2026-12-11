import type { PullRequestState } from '../../../connectors/code-hosts/code-hosts.types';
import type { GitLabLandedCommit, GitLabMergeRequestState } from './gitlab.types';

// Where a project is cloned from over SSH: git@gitlab.com:<group>/<project>.git.
export const GITLAB_SSH_REMOTE = 'git@gitlab.com';

// The hosts of gitlab.com's git and of its API, which is where its package registries are too: a
// confined session never reaches them (D87). altssh.gitlab.com is git over SSH on port 443.
// registry.gitlab.com, the container registry, stays open, so that a session pulls images.
export const GITLAB_HOSTS: readonly string[] = ['gitlab.com', 'altssh.gitlab.com'];

// GitLab's states of a merge request in the domain's words: a draft is opened, so open; locked
// is a merge request being merged, still open.
export const GITLAB_PULL_REQUEST_STATES: Record<GitLabMergeRequestState, PullRequestState> = {
  opened: 'open',
  locked: 'open',
  merged: 'merged',
  closed: 'closed',
};

// The commit a merge request landed as on its target branch, by its state: its merge commit, else the
// commit it was squashed into, else — merged by fast-forward, GitLab writes neither — the head of its
// branch, which is on the target branch as it is; none until it is merged.
export const GITLAB_LANDED_COMMITS: Record<GitLabMergeRequestState, GitLabLandedCommit> = {
  opened: () => null,
  locked: () => null,
  closed: () => null,
  merged: (mr) => mr.merge_commit_sha ?? mr.squash_commit_sha ?? mr.sha ?? null,
};

// What separates a note's creation time from its id in its cursor (GitLabCursorUtils).
export const GITLAB_CURSOR_SEPARATOR = '|';

// The most GitLab answers in one page.
export const GITLAB_PAGE = 100;
// The pages read of a list that is read whole — a project's open merge requests, a merge request's
// discussions: what is beyond them is not read.
export const GITLAB_MAX_PAGES = 5;
// The merge requests of a branch read at once, newest first.
export const GITLAB_BRANCH_PAGE = 10;

// The date a branch whose tip names none is ordered by: before every date, so it comes last.
export const GITLAB_NEVER_COMMITTED = '';
