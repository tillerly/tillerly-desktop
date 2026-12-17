import type { VendorError } from '../../connectors/connectors.errors';
import type { GitHubGraphQlError } from './github.types';

// A GraphQL query and its variables, as GitHub's endpoint takes them.
export interface GitHubQuery {
  query: string;
  variables: Record<string, string | number | null>;
}

// A GraphQL answer read: its data, null when the whole query failed, and its errors.
export interface GraphQlRead<T> {
  data: T | null;
  errors: GitHubGraphQlError[];
}

// The error a port's adapter throws when GitHub fails it: the code host's is a CodeHostError, the
// tracker's a TrackerError (GitHubFailureUtils, GitHubApiUtils say it in GitHub's words).
export interface GitHubErrorKind {
  of(message: string, status?: number): VendorError;
}

// A repository, by its owner and its name.
export interface GitHubRepositoryRef {
  owner: string;
  name: string;
}
