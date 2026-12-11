import type { ConnectorMinimumTools } from './connectors.interface';
import type { ConnectorGroup, ConnectorGuidance } from './connectors.types';

// The connectors of the catalogue, every plug-in's in the order of the list (CatalogueConnector[]):
// ensured for every member at bootstrap, and what the dashboard says of each.
export const CONNECTOR_CATALOGUE = Symbol('CONNECTOR_CATALOGUE');

// The integrations of the plug-ins (Integration[]): the roles their connectors fill.
export const CONNECTOR_INTEGRATIONS = Symbol('CONNECTOR_INTEGRATIONS');

// What the dashboard says of a connector no plug-in brings: a custom MCP server, a tracker site a
// human added.
export const NO_GUIDANCE: ConnectorGuidance = {
  credentialHelp: null,
  harnessHelp: null,
  apiUrlExample: null,
  ticketsKey: null,
};

// The groups of Settings › Connectors, in the order the page lists them.
export const CONNECTOR_GROUPS: readonly ConnectorGroup[] = [
  'tickets',
  'code_host',
  'ci',
  'logs',
  'documentation',
  'other',
];

// The group of a connector no plug-in brings, by whether it is a site of a ticket tracker.
export const CUSTOM_CONNECTOR_GROUP: Readonly<Record<'tracker' | 'none', ConnectorGroup>> = {
  tracker: 'tickets',
  none: 'other',
};

// A connector whose last check no longer holds: its credential or its address changed.
export const UNCHECKED = { status: 'unknown', statusMessage: null, checkedAt: null } as const;

// A connector whose MCP server is not expected to answer with a number of tools.
export const NO_MINIMUM_TOOLS: ConnectorMinimumTools = { count: 0, missing: '' };

// How long the service waits for a vendor's API (VendorHttpUtils) or a remote MCP server's tools.
export const VENDOR_TIMEOUT_MS = 20_000;

// The statuses of a vendor's answer that refuse the credential: a connection test marks it refused.
export const REFUSED_STATUSES: readonly number[] = [401, 403];

// The slashes a URL typed on a card may end with, which no path is joined after (D166).
export const TRAILING_SLASHES = /\/+$/;
