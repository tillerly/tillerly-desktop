import type { UnconfiguredReason } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { CONNECTORS_PATH } from '@/lib/pages/paths/connectors';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import type { BuilderKey } from './labels';

// What the panel says of the enabled projects that list no ticket, and where that is fixed: a project
// without a Tickets connector, whose Tickets name no project or one of another shape than its
// tracker's, whose project its tracker could not read, or whose filter read none (D132), on
// Settings › Projects; a connector without a site URL on Connectors.
export const UNCONFIGURED_NOTICE: Record<
  UnconfiguredReason,
  { title: Extract<BuilderKey, `panel.unconfigured.${string}`>; action: BuilderKey; to: string }
> = {
  noTickets: {
    title: 'panel.unconfigured.noTickets',
    action: 'panel.toProjects',
    to: PROJECTS_PATH,
  },
  noSite: { title: 'panel.unconfigured.noSite', action: 'panel.toConnectors', to: CONNECTORS_PATH },
  noTicketsKey: {
    title: 'panel.unconfigured.noTicketsKey',
    action: 'panel.toProjects',
    to: PROJECTS_PATH,
  },
  badTicketsKey: {
    title: 'panel.unconfigured.badTicketsKey',
    action: 'panel.toProjects',
    to: PROJECTS_PATH,
  },
  notRead: {
    title: 'panel.unconfigured.notRead',
    action: 'panel.toProjects',
    to: PROJECTS_PATH,
  },
  readsNoTicket: {
    title: 'panel.unconfigured.readsNoTicket',
    action: 'panel.toProjects',
    to: PROJECTS_PATH,
  },
};
