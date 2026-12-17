import type {
  SiteRef,
  TicketTrackerShape,
  TrackerComment,
  TrackerCommentsHeard,
  TrackerEpicSearch,
  TrackerSearch,
  TrackerSearchAnswer,
  TrackerTicketDetail,
  TrackerTicketRef,
  TrackerRepositoryRef,
} from './trackers.interface';
import { REFUSED_STATUSES } from '../connectors.constants';
import type {
  TrackerKind,
  TrackerAccount,
  TrackerEpic,
  TrackerTicket,
  TicketUrlTemplate,
} from './trackers.types';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// What the service needs from a ticket tracker: the tickets of the projects read on one of its
// sites, their open epics, a ticket, what a plan imports of a ticket, the latest comments of a ticket
// and whose of them are heard, the account of the site's credential, the test of a site's credential,
// where a ticket is on its site, the segment of its branch and a key the prompts' examples show. Each
// is a subclass in a provider's folder, provided under TICKET_TRACKERS by its plug-in.
// Outside its adapter, nothing names the tracker. Each one throws a TrackerError of its own. Every
// read is with the credential of a member, its first argument: the ticket's owner, or who is
// looking (D31).
export abstract class TicketTracker implements TicketTrackerShape {
  abstract readonly kind: TrackerKind;

  // A key of its tickets, as the prompts show one in their examples ({{ticketKeyExample}}).
  abstract readonly keyExample: string;

  // What a project of its own looks like, the key a project's Tickets name its tickets in (a Jira
  // project key, a repository's owner/name): a key of another shape is refused when it is saved and
  // not read (TrackerProjectKeyRefused).
  abstract readonly projectKeyPattern: RegExp;

  // A project key of its own, as the refusal of another shape shows one.
  abstract readonly projectKeyExample: string;

  // The statuses of its answers that refuse the credential: a connection test that meets one marks
  // the credential refused. A tracker whose 403 says something else names its own.
  readonly refusedStatuses: readonly number[] = REFUSED_STATUSES;

  // The project its tickets are read in for a repository whose Tickets name none: a tracker whose
  // projects are repositories reads the repository's own (GitHub's issues); one whose projects are not,
  // none.
  defaultProjectKeyOf(_repository: TrackerRepositoryRef): string | null {
    return null;
  }

  // The tickets of the projects on the site, the most recently updated first, and the query sent; a
  // project whose own read failed is named (unread), the others still listed.
  abstract ticketsOf(owner: OwnerRef, search: TrackerSearch): Promise<TrackerSearchAnswer>;

  // The open epics of the projects on the site, the most recently updated first, at most
  // TRACKER_MAX_EPICS: what a plan's epic is chosen from. The adapter decides what an epic is on its
  // tracker.
  abstract epicsOf(owner: OwnerRef, search: TrackerEpicSearch): Promise<TrackerEpic[]>;

  abstract ticket(owner: OwnerRef, ref: TrackerTicketRef): Promise<TrackerTicket>;

  // The ticket with its description and its story points, wherever the site keeps them.
  abstract ticketDetail(owner: OwnerRef, ref: TrackerTicketRef): Promise<TrackerTicketDetail>;

  // The newest comments of a ticket, newest first: only who wrote them, their author's kind and their
  // date.
  abstract latestComments(owner: OwnerRef, ref: TrackerTicketRef): Promise<TrackerComment[]>;

  // Of some comments people wrote on a ticket, those Tillerly hears: everyone's on a tracker only who
  // was admitted to it comments on; on one whose projects anyone may see, as a code host's, only those
  // of who may write in the project (D212). An author it cannot be asked about is a failure, never a
  // comment heard or passed over.
  heardAmong(_owner: OwnerRef, { comments }: TrackerCommentsHeard): Promise<TrackerComment[]> {
    return Promise.resolve(Array.from(comments));
  }

  // The account of the site's credential: "me" in the filters of the dashboard.
  abstract myself(owner: OwnerRef, site: SiteRef): Promise<TrackerAccount>;

  // The test of one site's connector, with its own credential and its own site: what it could read.
  abstract checkAccess(owner: OwnerRef, connectorKey: string): Promise<string>;

  // The segment of a ticket's branch after its prefix (<prefix>/<segment>): a key git takes as
  // it is, or one the tracker's adapter makes of it.
  abstract branchSegmentOf(key: string): string;

  // The page of a ticket on a site, with TICKET_KEY_SLOT where its key goes, or the parts of its key
  // (TicketUrlTemplate): the dashboard links a key there (TicketsConnectionView, ProjectTicketView),
  // and never knows the tracker's path.
  abstract ticketUrlTemplate(siteUrl: string): TicketUrlTemplate;
}
