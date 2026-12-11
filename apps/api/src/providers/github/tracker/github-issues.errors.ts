import { TrackerError } from '../../../connectors/trackers/trackers.errors';

// GitHub's issues could not be read.
export class GitHubIssuesError extends TrackerError {
  readonly code = 'TRACKER_REQUEST_FAILED';
}
