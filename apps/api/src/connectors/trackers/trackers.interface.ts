import type {
  TrackerKind,
  TrackerTicket,
  TicketUrlTemplate,
  TrackerEpic,
  TrackerAccount,
} from './trackers.types';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// What says where a site of a tracker is: its connector's URL.
export interface TrackerConnection {
  tracker: TrackerKind | null;
  builtIn: boolean;
  url: string | null;
}

// A ticket with what a plan holds of a ticket it imports.
export interface TrackerTicketDetail {
  ticket: TrackerTicket;
  description: string;
  storyPoints: number | null;
}

export interface TrackerComment {
  id: string;
  created: string;
  // Written by an integration (an automation, a bot), not by a person.
  fromIntegration: boolean;
  // Who wrote it, as its tracker is asked about them (TicketTracker.heardAmong); null for one it does
  // not name.
  author: string | null;
}

// Comments people wrote on a ticket, of which the tracker says whose are heard.
export interface TrackerCommentsHeard extends TrackerTicketRef {
  comments: readonly TrackerComment[];
}

// The tickets read, the most recently updated first; truncated when the tracker has more.
export interface TrackerSearchResult {
  tickets: TrackerTicket[];
  truncated: boolean;
}

// One project read on a site: its tickets are those of its project, with its label when it has one.
export interface TrackerSource {
  projectKey: string;
  label: string | null;
}

// The tickets of the projects read on one site of a tracker.
export interface TrackerSearch {
  siteUrl: string;
  sources: TrackerSource[];
  includeDone: boolean;
}

// What a search of a site found, with the query the tracker was sent, and the projects of the site
// whose own read failed: their tickets are missing, the others' listed.
export interface TrackerSearchAnswer extends TrackerSearchResult {
  query: string;
  unread: string[];
}

// The repository a project works on, as its code host names it: what a tracker whose projects are
// repositories reads its tickets in when the project names none (defaultProjectKeyOf).
export interface TrackerRepositoryRef {
  codeHost: string | null;
  codeHostRepo: string | null;
}

// The tracker's project a project's tickets are read in, on the tracker of its Tickets connector:
// null for none.
export interface TrackerProjectKeyRef {
  tracker: TrackerKind | null;
  projectKey: string | null;
}

// The tracker's project a project's Tickets name, and the repository it falls back to.
export interface TrackerProjectKeyInput extends TrackerProjectKeyRef {
  repository: TrackerRepositoryRef;
}

// A ticket on the site of its project's tracker.
export interface TrackerTicketRef {
  key: string;
  siteUrl: string;
}

// Where a project's tickets are read: the connector of its Tickets, whose tracker and site they are
// on. A project with none cannot be read.
// A project's Tickets connection, named: the refusal of a connector with no site names it.
interface NamedTrackerConnection extends TrackerConnection {
  connectorName: string;
}

export interface TrackerSite {
  tickets: NamedTrackerConnection | null;
  // The project, for the refusal.
  projectName: string;
}

// What the refusal of a project whose tickets cannot be read is chosen from.
export interface UnreadableTrackerFacts extends TrackerSite {
  siteUrl: string | null;
}

// The open epics of the projects of one site, narrowed by words of their title ('' for none).
export interface TrackerEpicSearch {
  siteUrl: string;
  projectKeys: string[];
  text: string;
}

export interface SiteRef {
  siteUrl: string;
}

// The surface of a TicketTracker adapter, for the contract: a contract never names a class.
export interface TicketTrackerShape {
  readonly kind: TrackerKind;
  ticketUrlTemplate(siteUrl: string): TicketUrlTemplate;
  ticketsOf(owner: OwnerRef, search: TrackerSearch): Promise<TrackerSearchAnswer>;
  epicsOf(owner: OwnerRef, search: TrackerEpicSearch): Promise<TrackerEpic[]>;
  ticket(owner: OwnerRef, ref: TrackerTicketRef): Promise<TrackerTicket>;
  ticketDetail(owner: OwnerRef, ref: TrackerTicketRef): Promise<TrackerTicketDetail>;
  latestComments(owner: OwnerRef, ref: TrackerTicketRef): Promise<TrackerComment[]>;
  heardAmong(owner: OwnerRef, asked: TrackerCommentsHeard): Promise<TrackerComment[]>;
  myself(owner: OwnerRef, site: SiteRef): Promise<TrackerAccount>;
}

// A site of a tracker, and the tracker.
export interface TrackerAt {
  tracker: TrackerKind | '';
  siteUrl: string;
}

// A project's tracker, and the site its tickets are read on.
export interface TrackerOfProject {
  tracker: TicketTrackerShape;
  siteUrl: string;
}
