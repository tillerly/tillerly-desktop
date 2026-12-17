// A comment of a pull request read for a review, whichever its kind: the conversation's, a
// review's text, an inline comment of a thread.
export interface GitHubComment {
  id: number;
  body: string;
  // When it was published: a review's comments, once the review was submitted.
  createdAt: string;
  author: GitHubActor;
  inline: GitHubInline | null;
  parentId: number | null;
}

// Who wrote a comment or opened a pull request.
export interface GitHubActor {
  // GitHub's type of it: `User`, or `Bot` for an application.
  __typename?: string | null;
  login: string;
  databaseId?: number | null;
}

// Where an inline comment is, in its file.
export interface GitHubInline {
  path: string | null;
  from: number | null;
  to: number | null;
}

// A comment's cursor read back: its creation time and its id.
export interface GitHubCommentPosition {
  createdAt: string;
  id: number;
}

// The pages of a list of a repository's pull requests, read on from a cursor: the query of one page,
// what it is asked with beside the page's cursor, and how many are read at most.
export interface GitHubPullRequestPages {
  repo: string;
  query: string;
  variables: Record<string, string | number | null>;
  after: string | null;
  most: number;
}
