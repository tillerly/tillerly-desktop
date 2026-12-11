import { CiError } from '../../../connectors/ci/ci.errors';

// GitHub's workflow runs could not be read.
export class GitHubActionsError extends CiError {
  readonly code = 'CI_REQUEST_FAILED';
}
