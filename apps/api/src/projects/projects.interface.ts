import type { RunTrigger } from '../runs/runs.types';
import type { ActorType, ProjectActorType } from '../actors/actors.types';
import type { TrackerKind, TicketUrlTemplate } from '../connectors/trackers/trackers.types';
import type { ConnectorRole } from '../connectors/integrations/integrations.types';
import type { ActiveTriageStatus, UpdateProjectBody, ScanFinding } from './projects.types';
import type { TriageScheduleRecord } from '../triage-schedules/triage-schedules.interface';
import type { ScannedRepository } from '@tillerly/runner/protocol/projects/projects.interface';
import type { CodeHostLocation } from '../connectors/code-hosts/code-hosts.interface';

export interface ActiveTriageRecord {
  runId: string;
  trigger: RunTrigger;
  status: ActiveTriageStatus;
  since: Date;
}

// What a view of a project shows beyond its rows: the site its tickets are on.
export interface ProjectViewFacts {
  ticketsSite: string | null;
  ticketUrlTemplate: TicketUrlTemplate | null;
}

// The connector a project uses in one role, as stored.
export interface ProjectConnection {
  role: ConnectorRole;
  connectorId: string;
  connectorKey: string;
  connectorName: string;
  tracker: TrackerKind | null;
  builtIn: boolean;
  url: string | null;
}

// Its Tickets: the connection, and the filter its tickets are read with; no project, none read.
export interface TicketsConnection extends ProjectConnection {
  projectKey: string | null;
  label: string | null;
}

// Its Documentation: the connection, and the two pages it names, each null for none.
export interface DocumentationConnection extends ProjectConnection {
  adrLocation: string | null;
  domainLocation: string | null;
}

export interface ProjectConnections {
  tickets: TicketsConnection | null;
  documentation: DocumentationConnection | null;
  logs: ProjectConnection | null;
}

// The last listing of a member's folder, kept in the API's memory: when it was asked,
// which ask the last answer followed and when that answer arrived, by the API's clock. Gone with the
// API's process; the projects it saved are not.
export interface ScanState extends ScanFinding {
  askedAt: Date | null;
  answeredAskAt: Date | null;
  answeredAt: Date | null;
}

// A repository found in a folder, with the code host its remote names and its repository there: both
// null when it is on none.
export interface LocatedRepository extends ScannedRepository, CodeHostLocation {}

// The one clone of a code host repository the scan keeps as the member's project (D48).
export interface ClonedRepository extends ScannedRepository {
  codeHost: string;
  codeHostRepo: string;
}

// A repository the scan saves as a project.
export interface ScannedProject extends ClonedRepository {
  // The default branch of its remote, read from git; null when git names none.
  baseBranch: string | null;
}

// A project of the member with its clone in a folder: the ones a scan looks for.
export interface PlacedProject extends ProjectRecord {
  path: string;
}

// A repository of the code host the import saves as a project: it has no path.
export interface ImportedProject {
  name: string;
  remoteUrl: string;
  codeHost: string;
  codeHostRepo: string;
  baseBranch: string | null;
}

// What a scan of a folder counted.
export interface ScanCounts {
  root: string;
  found: number;
  saved: number;
  before: number;
  after: number;
  missing: number;
}

// A repository as stored, with the connectors it chose by role.
export interface ProjectRecord {
  id: string;
  // The member whose project it is (D48): the only one whose runs work on it.
  memberId: string;
  name: string;
  path: string | null;
  remoteUrl: string | null;
  // The code host its repository is on, by its connector's key, and its slug there: both null
  // for a repository on none.
  codeHost: string | null;
  codeHostRepo: string | null;
  // The branch its work starts from: chosenBaseBranch, else detectedBaseBranch (D120).
  baseBranch: string | null;
  detectedBaseBranch: string | null;
  chosenBaseBranch: string | null;
  enabled: boolean;
  present: boolean;
  connectors: ProjectConnections;
}

export interface ProjectConfigurationRecord {
  id: string;
  actorId: string;
  actorType: ActorType;
  followComments: boolean;
}

// A project with what its page shows: its configurations and what waits in it.
export interface ProjectListing extends ProjectRecord {
  configurations: ProjectConfigurationRecord[];
  // The schedule of the member asking; null when they never set one.
  triageSchedule: TriageScheduleRecord | null;
  // When the project's last triage ended, whoever ran it.
  lastTriageAt: Date | null;
  activeTriage: ActiveTriageRecord | null;
  openTickets: number;
  openHumanActions: number;
}

// A project's Tickets filter, as the repository rule reads it (D132): a ticket of its tracker's
// project can start in it, and the filter reads the ticket when, besides, it carries the label, if
// the filter has one.
export interface RepositoryRule {
  id: string;
  name: string;
  projectKey: string;
  label: string | null;
}

// A repository's name and the code host's "owner/repository", which its short name drops.
export interface RepositoryNameInput {
  name: string;
  codeHostRepo: string | null;
}

// What a write of a project's connectors stores in one role: a connector, or none. The filter is
// Tickets', the two pages Documentation's: null in every other role.
export interface ConnectionWrite {
  role: ConnectorRole;
  connectorId: string | null;
  projectKey: string | null;
  label: string | null;
  adrLocation: string | null;
  domainLocation: string | null;
}

// A connector a project is given, as the rules of a project read it: null when none has its id.
export interface ChosenConnection {
  role: ConnectorRole;
  connectorId: string;
  connector: { name: string; roles: ConnectorRole[] } | null;
}

// A connector named by a change, as the rules of a project read it.
export interface IntegratedConnectorRef {
  id: string;
  name: string;
  roles: ConnectorRole[];
}

// A change of a project, before its rules are read.
export interface ProjectChangeInput {
  project: ProjectListing;
  input: UpdateProjectBody;
  connections: ConnectionWrite[];
  connectors: IntegratedConnectorRef[];
}

// What the rules of a change of a project read: the project, the change, the connectors it names,
// and whether the project has logs and its triage is on once the change is made.
export interface ProjectChangeFacts {
  project: ProjectRecord;
  enabling: boolean;
  chosen: ChosenConnection[];
  hasLogs: boolean;
  triageOn: boolean;
}

export interface ProjectActor {
  id: string;
  type: ProjectActorType;
}

// What a ticket is matched with to find its projects.
export interface MatchableTicket {
  projectKey: string | null;
  labels: string[];
}

export interface RepositoryMatchInput<T extends RepositoryRule> {
  ticket: MatchableTicket;
  rules: T[];
}

// A project a ticket can start in, and whether the project's filter reads the ticket (D132).
export interface RepositoryMatch<T extends RepositoryRule> {
  rule: T;
  read: boolean;
}
