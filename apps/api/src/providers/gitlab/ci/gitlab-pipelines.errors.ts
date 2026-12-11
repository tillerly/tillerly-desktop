import { CiError } from '../../../connectors/ci/ci.errors';

// GitLab's pipelines could not be read.
export class GitLabPipelinesError extends CiError {
  readonly code = 'CI_REQUEST_FAILED';
}
