// The GraphQL queries of GitHub's tracker: what an issue is read with, wherever it is read.

// An issue as the tracker reads it: its state, its assignee, its type, labels and milestone,
// its parent issue and whether it has sub-issues.
const ISSUE_FIELDS = `number
      title
      state
      updatedAt
      repository { nameWithOwner }
      issueType { name }
      assignees(first: 1) { nodes { login databaseId name } }
      labels(first: 50) { nodes { name } }
      milestone { number title state dueOn }
      parent { number title repository { nameWithOwner } }
      subIssuesSummary { total }`;

// A repository's open milestones: the one due the soonest is its active sprint.
const OPEN_MILESTONES = `milestones(states: OPEN, first: 100) { nodes { number dueOn } }`;

export const ISSUE_SEARCH_QUERY = `query($q: String!, $first: Int!, $after: String) {
  search(query: $q, type: ISSUE, first: $first, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes { ... on Issue {
      ${ISSUE_FIELDS}
    } }
  }
}`;

export const MILESTONES_QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) { ${OPEN_MILESTONES} }
}`;

export const ISSUE_QUERY = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      ${ISSUE_FIELDS}
      body
    }
    ${OPEN_MILESTONES}
  }
}`;

export const ISSUE_COMMENTS_QUERY = `query($owner: String!, $name: String!, $number: Int!, $last: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      comments(last: $last) { nodes { databaseId createdAt author { __typename login } } }
    }
  }
}`;

export const ISSUES_VIEWER_QUERY = `query { viewer { login databaseId name } }`;
