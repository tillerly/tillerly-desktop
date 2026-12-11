import { CodeHostError } from '../../../connectors/code-hosts/code-hosts.errors';

// GitHub could not be read.
export class GitHubError extends CodeHostError {
  readonly code = 'GITHUB_REQUEST_FAILED';
}
