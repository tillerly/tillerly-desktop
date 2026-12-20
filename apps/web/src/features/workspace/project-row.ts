import { i18n } from '@/lib/i18n/i18n';
import { BRANCH_LINE } from './labels';
import { savedFilterOf, sharedWithOf } from './shared-filter';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// What a project's row says in its Tickets, Documentation and Logs cells, and where the project is.
//
// How a cell reads: set; not set, in grey; or needing the member, the glyph that says so
// before its words.
export type CellMark = 'set' | 'unset' | 'needsYou';

export type TicketsCell = 'set' | 'setWithLabel' | 'readsAll' | 'noKey' | 'missing' | 'none';

export interface TicketsCellView {
  cell: TicketsCell;
  values: { name: string; projectKey: string; label: string };
}

const NO_TICKETS = { name: '', projectKey: '', label: '' };

type NamedTickets = NonNullable<ProjectView['connectors']['tickets']>;

// The cell of Tickets that name a project: reading the tickets of others — an enabled project without
// a label on a key other enabled projects read —, else set, with its label or without.
const namedTicketsCellOf = (
  project: ProjectView,
  projects: readonly ProjectView[],
  { label }: NamedTickets,
): TicketsCell => {
  if (project.enabled && sharedWithOf(savedFilterOf(project), projects).length > 0) {
    return 'readsAll';
  }
  return label === null ? 'set' : 'setWithLabel';
};

// An enabled project with no Tickets connector is read by nobody: its row asks for one; so is one
// whose Tickets name no project (its tracker reads none for its repository), whose row asks for one.
// An enabled project without a label, on the project key other enabled projects read too, reads
// their tickets: its row asks for a label.
export const ticketsCellOf = (
  project: ProjectView,
  projects: readonly ProjectView[],
): TicketsCellView => {
  const { tickets } = project.connectors;
  if (tickets === null) {
    return { cell: project.enabled ? 'missing' : 'none', values: NO_TICKETS };
  }
  if (tickets.projectKey === null) {
    return { cell: 'noKey', values: { name: tickets.name, projectKey: '', label: '' } };
  }
  return {
    cell: namedTicketsCellOf(project, projects, tickets),
    values: { name: tickets.name, projectKey: tickets.projectKey, label: tickets.label ?? '' },
  };
};

// What a project's Documentation cell says: the connector, and the pages it names.
export type DocumentationCell = 'none' | 'connector' | 'adrs' | 'domain' | 'both';

const PAGES_CELL: Record<
  'false-false' | 'true-false' | 'false-true' | 'true-true',
  DocumentationCell
> = {
  'false-false': 'connector',
  'true-false': 'adrs',
  'false-true': 'domain',
  'true-true': 'both',
};

export const documentationCellOf = ({
  connectors: { documentation },
}: ProjectView): { cell: DocumentationCell; name: string } =>
  documentation === null
    ? { cell: 'none', name: '' }
    : {
        cell: PAGES_CELL[
          `${documentation.adrLocation !== null}-${documentation.domainLocation !== null}`
        ],
        name: documentation.name,
      };

// The line under a repository's name: the base branch its work starts from and whether its
// member chose it (D120), none while nothing named one, or that it left the folder.
export type BranchLine = 'chosen' | 'detected' | 'none' | 'notPresent';

export const branchLineOf = ({
  present,
  chosenBaseBranch,
  detectedBaseBranch,
}: ProjectView): { line: BranchLine; name: string } => {
  if (!present) {
    return { line: 'notPresent', name: '' };
  }
  if (chosenBaseBranch !== null) {
    return { line: 'chosen', name: chosenBaseBranch };
  }
  if (detectedBaseBranch !== null) {
    return { line: 'detected', name: detectedBaseBranch };
  }
  return { line: 'none', name: '' };
};

// The line under a project's name: its repository on its code host — owner and name, which tell two
// repositories of one name apart — before its base branch; the base branch alone for a project on no
// code host.
export const rowLineOf = (project: ProjectView): string => {
  const branch = branchLineOf(project);
  const branchLine = i18n.t(`workspace:${BRANCH_LINE[branch.line]}`, { name: branch.name });
  if (project.codeHostRepo === null) {
    return branchLine;
  }
  return i18n.t('workspace:row.located', {
    repository: project.codeHostRepo,
    branch: branchLine,
  });
};

// What a project's Logs cell says: the connector its errors are read in, or none.
export type LogsCell = 'none' | 'set';

export const logsCellOf = ({
  connectors: { logs },
}: ProjectView): { cell: LogsCell; name: string } =>
  logs === null ? { cell: 'none', name: '' } : { cell: 'set', name: logs.name };

// A project gone from the folder cannot be enabled again; one still enabled can be turned off.
export const canSwitch = (project: ProjectView): boolean => project.present || project.enabled;

// What git told of the project, nothing typed: its folder, its base branch, its remote repository.
export const projectLocation = ({ path, baseBranch, codeHostRepo }: ProjectView): string[] =>
  [path, baseBranch, codeHostRepo].filter((part): part is string => part !== null);

// How many of the repositories the agents may work on: the page's header.
export const enabledCount = (projects: readonly ProjectView[]): number =>
  projects.filter((project) => project.enabled).length;
