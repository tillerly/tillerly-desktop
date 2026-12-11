import { TrackerError } from '../../../connectors/trackers/trackers.errors';

// GitLab's issues could not be read.
export class GitLabIssuesError extends TrackerError {
  readonly code = 'TRACKER_REQUEST_FAILED';
}
