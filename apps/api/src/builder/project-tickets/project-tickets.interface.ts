import type {
  TrackerKind,
  TrackerTicket,
  TrackerSiteFailure,
} from '../../connectors/trackers/trackers.types';
import type { PullRequest } from '../../connectors/code-hosts/code-hosts.interface';
import type { TrackerSearchAnswer } from '../../connectors/trackers/trackers.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { ProjectRecord, RepositoryRule } from '../../projects/projects.interface';
import type { PlannedTicketRef } from '../../plans/plans.interface';
import type { TicketSessions } from '../../work/work.interface';
import type { BuilderTicketRef } from '../builder.interface';
import type { CodeHostRef } from '../../connectors/code-hosts/code-hosts.types';
import type {
  UnconfiguredProject,
  TicketSite,
  TicketSiteView,
  ProjectTicketView,
  TicketSourceQuery,
} from './project-tickets.types';

export interface ProjectTicketsRequest {
  includeDone: boolean;
  // Who is looking: the tickets are read with their credential, and the Builder tickets are of their
  // organization (D31).
  viewer: OwnerRef;
}

// Where one enabled project's tickets are read: the tracker and the site of its Tickets connector,
// the tracker's project its tickets are in, and the label that narrows them, when it has one.
export interface TicketSource {
  projectId: string;
  projectName: string;
  codeHost: CodeHostRef | null;
  tracker: TrackerKind;
  siteUrl: string;
  projectKey: string;
  label: string | null;
  ticketsKey: string | null;
}

// A project, and the site its Tickets connector is on.
export interface SitedProject {
  project: ProjectRecord;
  siteUrl: string | null;
  // Its Tickets name a project of its tracker's shape, or none (acceptsProjectKey).
  keyAccepted: boolean;
  // The code host of its repository (CodeHostsService.refOf).
  codeHost: CodeHostRef | null;
  // What its Tickets connector reads its tickets in, as its plug-in names it; null for none.
  ticketsKey: string | null;
}

// A project's repository rule on a site, with the code host of its repository: what a ticket read
// there names of each project it can start in.
export interface TicketSiteRule extends RepositoryRule {
  codeHost: CodeHostRef | null;
}

// The projects' sources, and the enabled projects without one.
export interface TicketSources {
  sources: TicketSource[];
  unconfigured: UnconfiguredProject[];
}

// The sources read in one search: the same tracker on the same site.
export interface TicketSourceGroup {
  tracker: TrackerKind;
  siteUrl: string;
  sources: TicketSource[];
}

// The answer of one site's search, with the site it is of.
export interface SitedSearchAnswer extends TrackerSearchAnswer, TicketSite {}

// A ticket of the list, with the site it was read on.
export interface SitedTicket {
  ticket: TrackerTicket;
  site: TicketSiteView;
}

// What the searches of the sites gave: the answers, the query of each, and the sites that failed.
export interface TicketSourceOutcomes {
  answers: SitedSearchAnswer[];
  queries: TicketSourceQuery[];
  failures: TrackerSiteFailure[];
}

// What the rows of the list are matched against: the projects read, the plans, the Builder tickets,
// the resolvers' tickets.
export interface ProjectTicketFacts {
  sources: TicketSource[];
  planTickets: PlannedTicketRef[];
  tracked: TicketSessions[];
  builderTickets: BuilderTicketRef[];
}

// What tells the projects whose filter read no ticket: the projects read, the answers of their
// sites, and the tickets with the projects that read them.
export interface ReadingNoneFacts {
  sources: TicketSource[];
  answers: SitedSearchAnswer[];
  tickets: Pick<ProjectTicketView, 'repositories'>[];
}

// The sources of the list, and what their sites answered.
export interface AnsweredSources {
  sources: TicketSource[];
  answers: SitedSearchAnswer[];
}

// A ticket that passed the checks of Start: its project, and the ticket as its tracker has it.
export interface AdmittedTicket {
  project: ProjectRecord;
  ticket: TrackerTicket;
}

// What Start reads of an existing branch chosen for a ticket (D136): whether its repository has it on
// the code host, the repository's base branch, an open pull request going to it, and the open ticket
// of the organization on it.
export interface StartBranchFacts {
  key: string;
  branch: string;
  projectName: string;
  onCodeHost: boolean;
  baseBranch: string | null;
  // An open pull request whose destination is the branch, a fork's too; null for none.
  destinationOf: PullRequest | null;
  // The key of the open ticket on the branch, or of the ticket an active Builder ticket started on it
  // and no resolver claimed yet; null for none.
  heldBy: string | null;
  // The branch of the key's own open ticket, which a claim keeps; null for none (D136).
  ownOpenBranch: string | null;
}
