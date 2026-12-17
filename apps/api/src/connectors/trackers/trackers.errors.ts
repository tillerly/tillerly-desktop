import { VendorError } from '../connectors.errors';
import { NotFoundError, RejectedError } from '../../common/domain-error';

// A ticket tracker could not be read. Each tracker's adapter has its own.
export abstract class TrackerError extends VendorError {}

// A tracker no plug-in brings an adapter for: what the registry of the trackers refuses.
export class TrackerAdapterMissing extends NotFoundError {
  readonly code = 'TRACKER_ADAPTER_MISSING';

  constructor(kind: string) {
    super(`No adapter reads the tracker ${kind}`);
  }
}

// A site of a tracker no plug-in brings an adapter for: what the creation of a connector refuses.
export class TrackerUnknown extends RejectedError {
  readonly code = 'TRACKER_UNKNOWN';

  constructor(kind: string) {
    super(
      `No adapter reads the tracker ${kind}: a site can be of a tracker the service reads only`,
    );
  }
}

// A project has no Tickets connector, or one of a tracker the service has no adapter for: its
// tickets cannot be read.
export class NoTicketTracker extends RejectedError {
  readonly code = 'NO_TICKET_TRACKER';

  constructor(projectName: string) {
    super(
      `${projectName} does not say where its tickets are: choose its Tickets connector on Settings › Projects`,
    );
  }
}

// A project's Tickets connector has no site URL yet: its tickets cannot be read until it is set.
export class TicketSiteNotSet extends RejectedError {
  readonly code = 'TICKET_SITE_NOT_SET';

  constructor(connectorName: string, projectName: string) {
    super(
      `${connectorName} has no site URL: set it on Settings › Connectors to read the tickets of ${projectName}`,
    );
  }
}

// A ticket's key is not one of the tracker that is to read it: a ticket left open under the key of the
// tracker its project was on before, or a key written by hand. Never a TrackerError: the tracker was not
// asked, so nothing says it cannot be read, and a loop passes over that ticket alone
// (VendorFailureUtils.endsTick).
export class TicketKeyRefused extends RejectedError {
  readonly code = 'TICKET_KEY_REFUSED';

  constructor(key: string, tracker: string, shape: string) {
    super(`${key} is not a ticket of ${tracker}: write it ${shape}`);
  }
}

// A project's Tickets name a project of another shape than its tracker's (a Jira key for GitHub's
// issues, which are read in a repository's owner/name): what the save of a project refuses.
export class TrackerProjectKeyRefused extends RejectedError {
  readonly code = 'TRACKER_PROJECT_KEY_REFUSED';

  constructor(projectKey: string, example: string) {
    super(
      `${projectKey} is not a project of the tracker of its Tickets connector: write one such as ${example}, or leave it empty`,
    );
  }
}
