import { CodeHostError } from '../../../connectors/code-hosts/code-hosts.errors';

// GitLab could not be read.
export class GitLabError extends CodeHostError {
  readonly code = 'GITLAB_REQUEST_FAILED';
}
