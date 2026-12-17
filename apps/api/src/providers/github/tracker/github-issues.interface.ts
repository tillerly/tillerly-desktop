import type { GitHubIssuePayload } from './github-issues.types';

// An issue's key read back: owner/repo#12.
export interface GitHubIssueKey {
  owner: string;
  name: string;
  number: number;
}

// The issues one search read, and whether GitHub has more.
export interface GitHubIssueSearchRead {
  issues: GitHubIssuePayload[];
  truncated: boolean;
}

// The repository of a project's tickets, and the label that narrows them: one search of GitHub's.
export interface GitHubIssueSource {
  repository: string;
  label: string | null;
}
