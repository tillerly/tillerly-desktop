import type { VendorError } from '../../connectors/connectors.errors';

// The error a port's adapter throws when GitLab fails it: the code host's is a CodeHostError, the
// tracker's a TrackerError (GitLabFailureUtils and GitLabApiUtils say it in GitLab's words).
export interface GitLabErrorKind {
  of(message: string, status?: number): VendorError;
}

// A query of GitLab's GraphQL API and its variables.
export interface GitLabQuery {
  query: string;
  variables: Record<string, string | number | boolean | null>;
}

// One page of a list of GitLab's, and the number of the page after it; null when it is the last.
export interface GitLabPage<T> {
  items: T;
  next: number | null;
}
