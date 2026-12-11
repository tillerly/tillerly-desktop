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
