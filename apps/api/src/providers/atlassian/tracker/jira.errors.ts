import { TrackerError } from '../../../connectors/trackers/trackers.errors';

// Jira could not be read. The code names the provider until the error codes are renamed.
export class JiraError extends TrackerError {
  readonly code = 'TRACKER_REQUEST_FAILED';
}
