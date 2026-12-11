import type { ProjectFormValues } from './form';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// A project's ticket filter, as the overlap reads it: whose it is, the connector of its site, its
// project key and its label. From a saved project, or from its form being filled.
export interface TicketFilterRef {
  projectId: string;
  connectorId: string;
  projectKey: string;
  label: string;
}

// Keys are compared as the API's repository rule compares them: trimmed, ignoring case.
const sameKey = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const readsOn = (project: ProjectView, { projectId, connectorId, projectKey }: TicketFilterRef) =>
  project.enabled &&
  project.id !== projectId &&
  project.connectors.tickets?.connectorId === connectorId &&
  sameKey(project.connectors.tickets.projectKey ?? '', projectKey);

// The other enabled projects a filter without a label reads the tickets of: on the same site, in
// the same project key. The Builder lists each of those tickets under all of them and offers each
// first in Start (D132), so the project asks for a label. A filter with a label, or not filled yet,
// shares nothing.
export const sharedWithOf = (
  filter: TicketFilterRef,
  projects: readonly ProjectView[],
): string[] =>
  filter.label.trim() !== '' || filter.connectorId === '' || filter.projectKey.trim() === ''
    ? []
    : projects.filter((project) => readsOn(project, filter)).map((project) => project.name);

// The saved filter of a project; none without a Tickets connector.
export const savedFilterOf = ({ id, connectors: { tickets } }: ProjectView): TicketFilterRef => ({
  projectId: id,
  connectorId: tickets?.connectorId ?? '',
  projectKey: tickets?.projectKey ?? '',
  label: tickets?.label ?? '',
});

// The filter being typed, as the overlap with the other projects reads it.
export const filterRefOf = (
  projectId: string,
  { ticketsConnectorId, projectKey, label }: ProjectFormValues,
): TicketFilterRef => ({ projectId, connectorId: ticketsConnectorId, projectKey, label });
