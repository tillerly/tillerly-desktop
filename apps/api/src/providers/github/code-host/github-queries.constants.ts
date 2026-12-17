// The GraphQL documents the GitHub code host sends. Every value is a variable, never
// written into the document: a slug, a branch or a search comes from the dashboard or a resolver.

const ACTOR = '__typename login ... on User { databaseId } ... on Bot { databaseId }';

const PULL_REQUEST = `number title state isCrossRepository headRefName baseRefName headRefOid createdAt updatedAt
  author { ${ACTOR} } mergeCommit { oid }`;

const REPOSITORY = 'nameWithOwner name updatedAt defaultBranchRef { name }';

const PAGE_INFO = 'pageInfo { hasNextPage endCursor }';

export const VIEWER_QUERY = `query { viewer { login databaseId } }`;

export const REPOSITORIES_QUERY = `query($first: Int!, $after: String) {
  viewer {
    repositories(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC },
      affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER],
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]) {
      nodes { ${REPOSITORY} } ${PAGE_INFO}
    }
  }
}`;

export const REPOSITORY_QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) { ${REPOSITORY} }
}`;

// A branch's commit date orders the branches (D120): GitHub orders refs by their commit's date.
export const BRANCHES_QUERY = `query($owner: String!, $name: String!, $first: Int!, $after: String, $query: String) {
  repository(owner: $owner, name: $name) {
    refs(refPrefix: "refs/heads/", first: $first, after: $after, query: $query,
      orderBy: { field: TAG_COMMIT_DATE, direction: DESC }) {
      nodes { name target { ... on Commit { committedDate } } } ${PAGE_INFO}
    }
  }
}`;

// One branch by its full name: its ref, or none (D136).
export const BRANCH_QUERY = `query($owner: String!, $name: String!, $qualifiedName: String!) {
  repository(owner: $owner, name: $name) { ref(qualifiedName: $qualifiedName) { name } }
}`;

export const BRANCH_PULL_REQUESTS_QUERY = `query($owner: String!, $name: String!, $branch: String!, $first: Int!, $after: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(headRefName: $branch, first: $first, after: $after, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { ${PULL_REQUEST} } ${PAGE_INFO}
    }
  }
}`;

// One more page of a repository's open pull requests, after the first, which is read with the other
// repositories' (OPEN_PULL_REQUESTS_SELECTION), in the same order.
export const OPEN_PULL_REQUESTS_QUERY = `query($owner: String!, $name: String!, $first: Int!, $after: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: OPEN, first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      nodes { ${PULL_REQUEST} } ${PAGE_INFO}
    }
  }
}`;

// An open pull request that goes to a branch (D136): one says it.
export const PULL_REQUESTS_INTO_QUERY = `query($owner: String!, $name: String!, $branch: String!) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: OPEN, baseRefName: $branch, first: 1) { nodes { ${PULL_REQUEST} } }
  }
}`;

export const PULL_REQUEST_QUERY = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) { pullRequest(number: $number) { ${PULL_REQUEST} } }
}`;

export const COMMIT_QUERY = `query($owner: String!, $name: String!, $expression: String!) {
  repository(owner: $owner, name: $name) { object(expression: $expression) { oid } }
}`;

// What the test of the connection reads: the repository's pull requests, whether it is private, and
// the token's account, whose permission is asked when it is not.
export const ACCESS_QUERY = `query($owner: String!, $name: String!) {
  viewer { login databaseId }
  repository(owner: $owner, name: $name) { isPrivate pullRequests(first: 1) { totalCount } }
}`;

// The three kinds of comments of a pull request, in one query, with whether its repository is
// private (or internal), which says whose are heard (D212): the conversation's, the reviews'
// text, and the inline comments of each review thread, with whether the thread is resolved. A review's
// comments are created while it is pending and published when it is submitted: the time they are
// read by is the publication's.
export const COMMENTS_QUERY = `query($owner: String!, $name: String!, $number: Int!, $last: Int!) {
  repository(owner: $owner, name: $name) {
    isPrivate
    pullRequest(number: $number) {
      comments(last: $last) { nodes { databaseId body createdAt publishedAt isMinimized author { ${ACTOR} } } }
      reviews(last: $last) { nodes { databaseId body createdAt submittedAt author { ${ACTOR} } } }
      reviewThreads(last: $last) {
        nodes {
          isResolved
          comments(first: $last) {
            nodes {
              databaseId body createdAt publishedAt isMinimized author { ${ACTOR} }
              path line startLine originalLine replyTo { databaseId }
            }
          }
        }
      }
    }
  }
}`;

// The selection of the open pull requests of one repository, under its alias of the query that reads
// several at once (GitHubQueryUtils.openPullRequestsOf).
export const OPEN_PULL_REQUESTS_SELECTION = `pullRequests(states: OPEN, first: $first, orderBy: { field: UPDATED_AT, direction: DESC }) {
      nodes { ${PULL_REQUEST} } ${PAGE_INFO}
    }`;
