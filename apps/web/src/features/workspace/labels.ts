import type { ConnectorRole } from '@tillerly/contracts/connectors/integrations/integrations.types';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import type { ProjectPlace } from './project-detail';
import type { BranchLine, CellMark, DocumentationCell, LogsCell, TicketsCell } from './project-row';
import type { GroupKey } from '@/lib/i18n/keys';

// What a cell of a project's row says, and how it reads (CellMark).
interface CellLabel<P extends 'row.tickets' | 'row.documentation' | 'row.logs'> {
  label: GroupKey<'workspace', P>;
  mark: CellMark;
}

// The words of Settings › Projects, by state: each cell of a project's row and how it reads, the
// source of the projects and the hint when there is none, the roles and their fields, the base
// branch's line, and the detail's state and place.
//
// What a project's Tickets cell says, and whether it needs the member — marked by the glyph that
// says so: an enabled project read by nobody — no Tickets connector, or Tickets naming no
// project — is what does, and one reading the tickets of others.
export const TICKETS_CELL: Record<TicketsCell, CellLabel<'row.tickets'>> = {
  set: { label: 'row.tickets.set', mark: 'set' },
  setWithLabel: { label: 'row.tickets.setWithLabel', mark: 'set' },
  readsAll: { label: 'row.tickets.readsAll', mark: 'needsYou' },
  noKey: { label: 'row.tickets.noKey', mark: 'needsYou' },
  missing: { label: 'row.tickets.missing', mark: 'needsYou' },
  none: { label: 'row.tickets.none', mark: 'unset' },
};

// What a project's Documentation cell says: the connector, then the pages it names.
export const DOCUMENTATION_CELL: Record<DocumentationCell, CellLabel<'row.documentation'>> = {
  none: { label: 'row.documentation.none', mark: 'unset' },
  connector: { label: 'row.documentation.connector', mark: 'set' },
  adrs: { label: 'row.documentation.adrs', mark: 'set' },
  domain: { label: 'row.documentation.domain', mark: 'set' },
  both: { label: 'row.documentation.both', mark: 'set' },
};

export const LOGS_CELL: Record<LogsCell, CellLabel<'row.logs'>> = {
  none: { label: 'row.logs.none', mark: 'unset' },
  set: { label: 'row.logs.set', mark: 'set' },
};

// Where all of the member's projects come from, as the choice says it.
export const PROJECTS_SOURCE_LABEL: Record<ProjectsSource, GroupKey<'workspace', 'source'>> = {
  folder: 'source.folder',
  code_host: 'source.code_host',
};

// What the empty table says, by where the member's projects come from.
export const NO_PROJECTS_HINT: Record<ProjectsSource, GroupKey<'workspace', 'projects.empty'>> = {
  folder: 'projects.empty.folder',
  code_host: 'projects.empty.codeHost',
};

// The name of each role, as a column says it.
export const ROLE_LABEL: Record<ConnectorRole, GroupKey<'workspace', 'roles'>> = {
  tickets: 'roles.tickets',
  documentation: 'roles.documentation',
  logs: 'roles.logs',
};

// The connector of each role, as the form names it in the group of its role.
export const CONNECTOR_FIELD_LABEL: Record<
  ConnectorRole,
  GroupKey<'workspace', 'configure.field'>
> = {
  tickets: 'configure.field.connector',
  documentation: 'configure.field.connector',
  logs: 'configure.field.logs',
};

// The line under a repository's name: its base branch and whether its member chose it.
export const BRANCH_LINE: Record<BranchLine, GroupKey<'workspace', 'row.branch'>> = {
  chosen: 'row.branch.chosen',
  detected: 'row.branch.detected',
  none: 'row.branch.none',
  notPresent: 'row.branch.notPresent',
};

// The project's state, at the head of the detail pane: whether the agents may work on it, then where
// it is.
export const ENABLED_STATE: Record<'true' | 'false', GroupKey<'workspace', 'detail.enabled'>> = {
  true: 'detail.enabled.on',
  false: 'detail.enabled.off',
};

export const PROJECT_PLACE: Record<ProjectPlace, GroupKey<'workspace', 'detail.place'>> = {
  folder: 'detail.place.folder',
  notInFolder: 'detail.place.notInFolder',
  codeHost: 'detail.place.codeHost',
};
